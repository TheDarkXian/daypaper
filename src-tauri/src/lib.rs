use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{Manager, State};

const DB_SCHEMA_VERSION: i32 = 1;

struct AppState { db: Mutex<Connection>, config_path: PathBuf, runtime_state_path: PathBuf }

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct DailyPage { id: String, date_key: String, title: String, created_at: i64, updated_at: i64 }
#[derive(Serialize)] struct PageResult { page: DailyPage, created: bool }

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct PaperBlock { id: String, page_id: String, #[serde(rename = "type")] block_type: String, content: String, metadata: serde_json::Value, sort_order: i64, created_at: i64, updated_at: i64 }

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct AppConfig { schema_version: i32, app_name: String, autosave_delay_ms: i32, default_template_id: String, theme_mode: String }
impl Default for AppConfig {
  fn default() -> Self { Self { schema_version: 1, app_name: "今日纸".into(), autosave_delay_ms: 500, default_template_id: "daily".into(), theme_mode: "system".into() } }
}

fn initialize_database(path: &PathBuf) -> Result<Connection, String> {
  let conn = Connection::open(path).map_err(|e| e.to_string())?;
  conn.execute_batch("PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS schema_meta (version INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS daily_pages (id TEXT PRIMARY KEY, date_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS blocks (id TEXT PRIMARY KEY, page_id TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('text','todo')), content TEXT NOT NULL DEFAULT '', metadata TEXT NOT NULL DEFAULT '{}', sort_order INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, FOREIGN KEY(page_id) REFERENCES daily_pages(id) ON DELETE CASCADE);
    CREATE INDEX IF NOT EXISTS idx_blocks_page_order ON blocks(page_id, sort_order);") .map_err(|e| e.to_string())?;
  let count: i64 = conn.query_row("SELECT COUNT(*) FROM schema_meta", [], |r| r.get(0)).map_err(|e| e.to_string())?;
  if count == 0 { conn.execute("INSERT INTO schema_meta(version) VALUES (?1)", [DB_SCHEMA_VERSION]).map_err(|e| e.to_string())?; }
  Ok(conn)
}
fn now() -> i64 { chrono::Utc::now().timestamp_millis() }

#[tauri::command]
fn get_or_create_page(state: State<AppState>, date_key: String, title: String) -> Result<PageResult, String> {
  let conn = state.db.lock().map_err(|e| e.to_string())?;
  let existing = conn.query_row("SELECT id,date_key,title,created_at,updated_at FROM daily_pages WHERE date_key=?1", [&date_key], |r| Ok(DailyPage{id:r.get(0)?,date_key:r.get(1)?,title:r.get(2)?,created_at:r.get(3)?,updated_at:r.get(4)?}));
  match existing {
    Ok(page) => Ok(PageResult { page, created: false }),
    Err(rusqlite::Error::QueryReturnedNoRows) => { let stamp=now(); let page=DailyPage{id:uuid::Uuid::new_v4().to_string(),date_key,title,created_at:stamp,updated_at:stamp}; conn.execute("INSERT INTO daily_pages(id,date_key,title,created_at,updated_at) VALUES(?1,?2,?3,?4,?5)",params![page.id,page.date_key,page.title,page.created_at,page.updated_at]).map_err(|e|e.to_string())?; Ok(PageResult{page,created:true}) },
    Err(e) => Err(e.to_string())
  }
}
#[tauri::command]
fn list_page_dates(state: State<AppState>) -> Result<Vec<String>, String> { let conn=state.db.lock().map_err(|e|e.to_string())?; let mut stmt=conn.prepare("SELECT date_key FROM daily_pages ORDER BY date_key").map_err(|e|e.to_string())?; let rows=stmt.query_map([],|r|r.get(0)).map_err(|e|e.to_string())?; rows.collect::<Result<Vec<_>,_>>().map_err(|e|e.to_string()) }
#[tauri::command]
fn touch_page(state: State<AppState>, page_id: String) -> Result<(), String> { state.db.lock().map_err(|e|e.to_string())?.execute("UPDATE daily_pages SET updated_at=?1 WHERE id=?2",params![now(),page_id]).map_err(|e|e.to_string())?; Ok(()) }
#[tauri::command]
fn list_blocks(state: State<AppState>, page_id: String) -> Result<Vec<PaperBlock>, String> { let conn=state.db.lock().map_err(|e|e.to_string())?; let mut stmt=conn.prepare("SELECT id,page_id,type,content,metadata,sort_order,created_at,updated_at FROM blocks WHERE page_id=?1 ORDER BY sort_order").map_err(|e|e.to_string())?; let rows=stmt.query_map([page_id],|r| { let metadata:String=r.get(4)?; Ok(PaperBlock{id:r.get(0)?,page_id:r.get(1)?,block_type:r.get(2)?,content:r.get(3)?,metadata:serde_json::from_str(&metadata).unwrap_or_else(|_|serde_json::json!({})),sort_order:r.get(5)?,created_at:r.get(6)?,updated_at:r.get(7)?})}).map_err(|e|e.to_string())?; rows.collect::<Result<Vec<_>,_>>().map_err(|e|e.to_string()) }
#[tauri::command]
fn replace_blocks(state: State<AppState>, page_id: String, blocks: Vec<PaperBlock>) -> Result<(), String> { let mut conn=state.db.lock().map_err(|e|e.to_string())?; let tx=conn.transaction().map_err(|e|e.to_string())?; tx.execute("DELETE FROM blocks WHERE page_id=?1",[&page_id]).map_err(|e|e.to_string())?; { let mut stmt=tx.prepare("INSERT INTO blocks(id,page_id,type,content,metadata,sort_order,created_at,updated_at) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)").map_err(|e|e.to_string())?; for block in blocks { if block.page_id != page_id { return Err("内容块不属于当前纸张".into()); } stmt.execute(params![block.id,block.page_id,block.block_type,block.content,block.metadata.to_string(),block.sort_order,block.created_at,block.updated_at]).map_err(|e|e.to_string())?; }} tx.commit().map_err(|e|e.to_string()) }
#[tauri::command]
fn load_config(state: State<AppState>) -> Result<AppConfig, String> { if !state.config_path.exists(){return Ok(AppConfig::default())} let text=fs::read_to_string(&state.config_path).map_err(|e|e.to_string())?; let mut value:AppConfig=serde_json::from_str(&text).map_err(|e|e.to_string())?; if value.schema_version < 1 { value.schema_version=1; } Ok(value) }
#[tauri::command]
fn save_config(state: State<AppState>, config: AppConfig) -> Result<(), String> { let text=serde_json::to_string_pretty(&config).map_err(|e|e.to_string())?; fs::write(&state.config_path,text).map_err(|e|e.to_string()) }

#[tauri::command]
fn load_runtime_state(state: State<AppState>) -> Result<serde_json::Value, String> {
  if !state.runtime_state_path.exists() {
    return Ok(serde_json::json!({ "schemaVersion": 1, "todoCollapsed": false, "pageViewState": {} }));
  }
  let text = fs::read_to_string(&state.runtime_state_path).map_err(|e| e.to_string())?;
  serde_json::from_str(&text).map_err(|e| e.to_string())
}
#[tauri::command]
fn save_runtime_state(state: State<AppState>, runtime_state: serde_json::Value) -> Result<(), String> {
  let text = serde_json::to_string_pretty(&runtime_state).map_err(|e| e.to_string())?;
  fs::write(&state.runtime_state_path, text).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default().setup(|app| { let dir=app.path().app_data_dir()?; fs::create_dir_all(&dir)?; let state=AppState{db:Mutex::new(initialize_database(&dir.join("daily-paper.sqlite")).map_err(std::io::Error::other)?),config_path:dir.join("app.config.json"),runtime_state_path:dir.join("runtime.state.json")}; app.manage(state); Ok(()) }).invoke_handler(tauri::generate_handler![get_or_create_page,list_page_dates,touch_page,list_blocks,replace_blocks,load_config,save_config,load_runtime_state,save_runtime_state]).run(tauri::generate_context!()).expect("failed to run 今日纸");
}

#[cfg(test)] mod tests { use super::*; #[test] fn database_enforces_unique_dates_and_persists() { let dir=tempfile::tempdir().unwrap(); let path=dir.path().join("test.sqlite"); { let conn=initialize_database(&path).unwrap(); conn.execute("INSERT INTO daily_pages VALUES('1','2026-07-02','7月2日',1,1)",[]).unwrap(); assert!(conn.execute("INSERT INTO daily_pages VALUES('2','2026-07-02','重复',1,1)",[]).is_err()); } let conn=initialize_database(&path).unwrap(); let count:i64=conn.query_row("SELECT COUNT(*) FROM daily_pages",[],|r|r.get(0)).unwrap(); assert_eq!(count,1); } }

