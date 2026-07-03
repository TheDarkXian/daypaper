export type DateKey = string;
export type BlockType = 'text' | 'todo';

export interface DailyPage {
  id: string;
  dateKey: DateKey;
  title: string;
  createdAt: number;
  updatedAt: number;
}

interface BaseBlock {
  id: string;
  pageId: string;
  content: string;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}
export interface TextBlock extends BaseBlock { type: 'text'; metadata: Record<string, never>; }
export interface TodoBlock extends BaseBlock { type: 'todo'; metadata: { checked: boolean }; }
export type PaperBlock = TextBlock | TodoBlock;

export interface TemplateTodo { content: string; checked?: boolean; }
export interface TemplateDefinition { id: string; name: string; description: string; content: string; todos: TemplateTodo[]; }
export type TemplateInsertMode = 'append' | 'replace';
export type ThemeMode = 'system' | 'light' | 'dark';
export interface ThemeTokens {
  background: string; surface: string; paper: string; text: string; textMuted: string;
  border: string; primary: string; danger: string; shadow: string;
}
export interface AppConfig {
  schemaVersion: number;
  appName: string;
  autosaveDelayMs: number;
  defaultTemplateId: string;
  themeMode: ThemeMode;
}

export interface DailyPageRepository {
  getOrCreate(dateKey: DateKey, title: string): Promise<{ page: DailyPage; created: boolean }>;
  listDates(): Promise<DateKey[]>;
  touch(pageId: string): Promise<void>;
}
export interface BlockRepository {
  list(pageId: string): Promise<PaperBlock[]>;
  replace(pageId: string, blocks: PaperBlock[]): Promise<void>;
}
export interface ConfigRepository {
  load(): Promise<AppConfig>;
  save(config: AppConfig): Promise<void>;
}
export interface PageViewState {
  scrollTop: number;
  selectionStart: number;
  selectionEnd: number;
  updatedAt: number;
}
export interface RuntimeState {
  schemaVersion: number;
  todoCollapsed: boolean;
  pageViewState: Record<DateKey, PageViewState>;
}
export interface RuntimeStateRepository {
  load(): Promise<RuntimeState>;
  save(state: RuntimeState): Promise<void>;
}
export interface PlatformAdapter {
  isDesktop(): boolean;
  getPlatformName(): Promise<string>;
}


