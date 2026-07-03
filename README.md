# 今日纸（Today Paper）

> 打开即记录，每天一张纸。

今日纸是一款面向 Windows 的本地优先每日记录应用。应用启动后会自动进入当天页面，无需新建文件、填写标题或选择分类，可以直接记录正文和待办。

当前版本：**v0.1.3**

## 功能

- **每日纸张**：根据本地时区自动创建并打开今天的页面。
- **连续正文**：使用一个自然延伸的文本编辑区，不把普通文字拆成卡片。
- **待办事项**：待办区位于正文之前，显示完成统计并支持全局折叠。
- **编辑现场恢复**：按日期记忆滚动位置和光标位置，重新打开后回到上次停留处。
- **自动保存**：编辑后 500ms 自动写入 SQLite，并显示保存状态。
- **日期导航**：支持前后日期、日期选择器、回到今天和月历跳转。
- **模板**：内置日常、工作、项目开发和复盘模板，支持追加或替换内容。
- **模板变量**：支持日期、年、月、日、星期、昨天、明天和应用名称。
- **主题**：支持跟随系统、浅色和深色模式。
- **本地优先**：无需账号，不连接云端，不收集或上传用户内容。

## 使用方式

1. 启动应用后直接在正文区域输入内容。
2. 点击“待办”添加待办事项；点击待办标题栏可以折叠或展开。
3. 点击“模板”，选择追加到当前内容或替换当前内容。
4. 使用顶部日期导航或左侧日历切换每日纸张。
5. 应用会自动保存内容、待办状态、滚动位置、光标位置和待办折叠状态。

## 数据存储

正式桌面版的数据保存在 Windows 用户应用数据目录下的 `com.daypaper.today` 文件夹：

| 文件 | 用途 |
| --- | --- |
| `daily-paper.sqlite` | 每日纸张、正文和待办 |
| `app.config.json` | 主题、默认模板和编辑器设置 |
| `runtime.state.json` | 滚动位置、光标位置和全局折叠状态 |

删除应用前如需保留数据，请先备份该目录。当前版本尚未提供内置备份与恢复界面。

## 技术栈

- Vue 3
- TypeScript
- Vite
- Pinia
- Tauri v2
- Rust
- SQLite / rusqlite
- Vitest

前端通过仓储接口访问数据；桌面端由 Tauri commands 和 SQLite 实现持久化。浏览器开发模式使用 localStorage 作为调试后备，不影响正式桌面数据。

## 项目结构

```text
src/
  config/defaults/       内置应用、主题和模板配置
  domain/                日期、模板、运行时状态和领域类型
  infrastructure/        桌面端及浏览器端仓储实现
  stores/                页面和编辑状态
  ui/                    Vue 页面、组件和样式
src-tauri/
  src/                   Tauri commands、SQLite 与文件持久化
  capabilities/          桌面安全权限
tests/                   领域和运行时状态测试
```

## 开发环境

需要：

- Node.js 20.19 或更高版本
- Rust stable
- Microsoft Edge WebView2 Runtime
- Windows 10/11

安装依赖并启动桌面开发版：

```powershell
npm install
npm run tauri dev
```

只启动浏览器调试界面：

```powershell
npm run dev
```

## 测试与构建

```powershell
# 版本一致性、前端测试、类型检查和生产构建
npm run verify

# Rust 与 SQLite 测试
cargo test --manifest-path src-tauri/Cargo.toml

# 生成 Windows NSIS 安装包
npm run tauri:build
```

安装包输出到：

```text
src-tauri/target/release/bundle/nsis/
```

## 版本管理

发布前必须同步更新以下三处版本：

- `package.json`
- `src-tauri/tauri.conf.json`
- `src-tauri/Cargo.toml`

`npm run version:check` 会检查三处版本是否一致，`npm run verify` 已自动包含该检查。应用设置页的“关于”区域会显示实际安装包版本。

版本采用语义化格式：

- Patch：问题修复和小幅体验改进
- Minor：向后兼容的新功能
- Major：存在不兼容的数据或产品结构变化

## 当前边界

当前版本暂不包含：

- 云同步与账号系统
- 图片、音频和附件
- 全文搜索与标签
- Markdown 导出
- 配置导入导出
- 完整备份与加密恢复
- Android 版本

这些能力会在核心记录体验稳定后逐步加入。

