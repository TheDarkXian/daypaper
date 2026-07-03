import { invoke } from '@tauri-apps/api/core';
import defaults from '../config/defaults/app.default.json';
import type { AppConfig, BlockRepository, ConfigRepository, DailyPage, DailyPageRepository, DateKey, PaperBlock, PlatformAdapter, RuntimeState, RuntimeStateRepository } from '../domain/models';
import { createRuntimeState, normalizeRuntimeState } from '../domain/runtimeState';

const desktop = () => '__TAURI_INTERNALS__' in window;
const key = (name: string) => `today-paper:${name}`;
const read = <T>(name: string, fallback: T): T => JSON.parse(localStorage.getItem(key(name)) ?? JSON.stringify(fallback));
const write = (name: string, value: unknown) => localStorage.setItem(key(name), JSON.stringify(value));

class DesktopPageRepository implements DailyPageRepository {
  getOrCreate(dateKey: DateKey, title: string) { return invoke<{ page: DailyPage; created: boolean }>('get_or_create_page', { dateKey, title }); }
  listDates() { return invoke<DateKey[]>('list_page_dates'); }
  touch(pageId: string) { return invoke<void>('touch_page', { pageId }); }
}
class WebPageRepository implements DailyPageRepository {
  async getOrCreate(dateKey: DateKey, title: string) {
    const pages = read<DailyPage[]>('pages', []); let page = pages.find(p => p.dateKey === dateKey);
    const created = !page;
    if (!page) { const now = Date.now(); page = { id: crypto.randomUUID(), dateKey, title, createdAt: now, updatedAt: now }; pages.push(page); write('pages', pages); }
    return { page, created };
  }
  async listDates() { return read<DailyPage[]>('pages', []).map(p => p.dateKey); }
  async touch(pageId: string) { const pages = read<DailyPage[]>('pages', []); const page = pages.find(p => p.id === pageId); if (page) { page.updatedAt = Date.now(); write('pages', pages); } }
}
class DesktopBlockRepository implements BlockRepository {
  list(pageId: string) { return invoke<PaperBlock[]>('list_blocks', { pageId }); }
  replace(pageId: string, blocks: PaperBlock[]) { return invoke<void>('replace_blocks', { pageId, blocks }); }
}
class WebBlockRepository implements BlockRepository {
  async list(pageId: string) { return read<PaperBlock[]>('blocks', []).filter(b => b.pageId === pageId).sort((a,b) => a.sortOrder-b.sortOrder); }
  async replace(pageId: string, blocks: PaperBlock[]) { const all = read<PaperBlock[]>('blocks', []).filter(b => b.pageId !== pageId); write('blocks', [...all, ...blocks]); }
}
class AppConfigRepository implements ConfigRepository {
  async load() {
    if (desktop()) return invoke<AppConfig>('load_config');
    return { ...(defaults as AppConfig), ...read<Partial<AppConfig>>('config', {}) };
  }
  async save(config: AppConfig) { if (desktop()) await invoke('save_config', { config }); else write('config', config); }
}
class AppRuntimeStateRepository implements RuntimeStateRepository {
  async load() {
    if (desktop()) return normalizeRuntimeState(await invoke<RuntimeState>('load_runtime_state'));
    return normalizeRuntimeState(read<RuntimeState>('runtime-state', createRuntimeState()));
  }
  async save(state: RuntimeState) {
    if (desktop()) await invoke('save_runtime_state', { runtimeState: state });
    else write('runtime-state', state);
  }
}
class AppPlatformAdapter implements PlatformAdapter {
  isDesktop() { return desktop(); }
  async getPlatformName() { return desktop() ? 'Windows' : 'Browser'; }
}
export const pageRepository: DailyPageRepository = desktop() ? new DesktopPageRepository() : new WebPageRepository();
export const blockRepository: BlockRepository = desktop() ? new DesktopBlockRepository() : new WebBlockRepository();
export const configRepository: ConfigRepository = new AppConfigRepository();
export const runtimeStateRepository: RuntimeStateRepository = new AppRuntimeStateRepository();
export const platformAdapter: PlatformAdapter = new AppPlatformAdapter();

