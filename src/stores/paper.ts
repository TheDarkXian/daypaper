import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { blockRepository, configRepository, pageRepository } from '../infrastructure/repositories';
import { displayDate, shiftDateKey, toLocalDateKey } from '../domain/date';
import { instantiateTemplate, templates } from '../domain/templates';
import type { AppConfig, DateKey, PaperBlock, TemplateDefinition, TemplateInsertMode } from '../domain/models';

export type SaveState = 'saved' | 'saving' | 'dirty' | 'error';
export const usePaperStore = defineStore('paper', () => {
  const currentDate = ref<DateKey>(toLocalDateKey());
  const pageId = ref(''); const blocks = ref<PaperBlock[]>([]); const config = ref<AppConfig>();
  const availableDates = ref<DateKey[]>([]);
  const loading = ref(true); const saveState = ref<SaveState>('saved'); const error = ref('');
  let timer: ReturnType<typeof setTimeout> | undefined; let loadToken = 0;
  const dateInfo = computed(() => displayDate(currentDate.value));
  const isToday = computed(() => currentDate.value === toLocalDateKey());
  const textContent = computed({
    get: () => blocks.value.filter(b => b.type === 'text').map(b => b.content).filter(Boolean).join('\n\n'),
    set: (content: string) => {
      const primary = blocks.value.find(b => b.type === 'text') ?? createBlock('text');
      primary.content = content;
      blocks.value = [primary, ...blocks.value.filter(b => b.type === 'todo')];
    }
  });
  const todos = computed(() => blocks.value.filter(b => b.type === 'todo'));

  async function initialize() { config.value = await configRepository.load(); availableDates.value = await pageRepository.listDates(); await openDate(toLocalDateKey()); }
  async function openDate(dateKey: DateKey) {
    const token = ++loadToken; await flushSave(); loading.value = true; error.value = '';
    try {
      const info = displayDate(dateKey); const result = await pageRepository.getOrCreate(dateKey, info.title);
      let loaded = await blockRepository.list(result.page.id);
      if (result.created && loaded.length === 0) {
        const template = templates.find(t => t.id === config.value?.defaultTemplateId) ?? templates[0];
        loaded = instantiateTemplate(template, result.page.id, dateKey); await blockRepository.replace(result.page.id, loaded);
      }
      if (token !== loadToken) return;
      currentDate.value = dateKey; pageId.value = result.page.id; blocks.value = mergeTextBlocks(loaded); saveState.value = 'saved';
      if (!availableDates.value.includes(dateKey)) availableDates.value = [...availableDates.value, dateKey].sort();
    } catch (cause) { error.value = `无法打开纸张：${String(cause)}`; saveState.value = 'error'; }
    finally { if (token === loadToken) loading.value = false; }
  }
  function markDirty() { saveState.value = 'dirty'; error.value = ''; if (timer) clearTimeout(timer); timer = setTimeout(() => void save(), config.value?.autosaveDelayMs ?? 500); }
  async function save() {
    if (!pageId.value || saveState.value === 'saving') return;
    if (timer) clearTimeout(timer); timer = undefined; saveState.value = 'saving';
    try { normalize(); await blockRepository.replace(pageId.value, blocks.value); await pageRepository.touch(pageId.value); saveState.value = 'saved'; }
    catch (cause) { error.value = `保存失败，内容仍保留在当前窗口。${String(cause)}`; saveState.value = 'error'; }
  }
  async function flushSave() { if (timer || saveState.value === 'dirty' || saveState.value === 'error') await save(); }
  function createBlock(type: 'text' | 'todo', content = ''): PaperBlock {
    const now = Date.now(); return { id: crypto.randomUUID(), pageId: pageId.value, type, content, metadata: type === 'todo' ? { checked: false } : {}, sortOrder: blocks.value.length, createdAt: now, updatedAt: now } as PaperBlock;
  }
  function mergeTextBlocks(source: PaperBlock[]) {
    const texts = source.filter(b => b.type === 'text'); const primary = texts[0] ?? createBlock('text');
    primary.content = texts.map(b => b.content).filter(Boolean).join('\n\n');
    return [primary, ...source.filter(b => b.type === 'todo')];
  }
  function normalize() { blocks.value = mergeTextBlocks(blocks.value); blocks.value.forEach((b, i) => { b.sortOrder = i; b.updatedAt = Date.now(); }); }
  function add(type: 'text' | 'todo') { if (type === 'text') textContent.value += textContent.value ? '\n' : ''; else blocks.value.push(createBlock('todo')); markDirty(); }
  function remove(id: string) { blocks.value = blocks.value.filter(b => b.id !== id); markDirty(); }
  function move(id: string, delta: number) { const todosOnly = todos.value; const from = todosOnly.findIndex(b => b.id === id); const to = from + delta; if (from < 0 || to < 0 || to >= todosOnly.length) return; [todosOnly[from], todosOnly[to]] = [todosOnly[to], todosOnly[from]]; blocks.value = [blocks.value.find(b => b.type === 'text') ?? createBlock('text'), ...todosOnly]; markDirty(); }
  function insertTemplate(template: TemplateDefinition, mode: TemplateInsertMode = 'append') {
    const inserted = instantiateTemplate(template, pageId.value, currentDate.value);
    const text = inserted.find(b => b.type === 'text')?.content ?? '';
    const templateTodos = inserted.filter(b => b.type === 'todo');
    if (mode === 'replace') {
      textContent.value = text;
      blocks.value = [blocks.value.find(b => b.type === 'text') ?? createBlock('text'), ...templateTodos];
    } else {
      if (text) textContent.value = [textContent.value, text].filter(Boolean).join('\n\n');
      blocks.value.push(...templateTodos);
    }
    markDirty();
  }
  async function setThemeMode(mode: AppConfig['themeMode']) { if (!config.value) return; config.value = { ...config.value, themeMode: mode }; await configRepository.save(config.value); }
  const next = () => openDate(shiftDateKey(currentDate.value, 1)); const previous = () => openDate(shiftDateKey(currentDate.value, -1)); const today = () => openDate(toLocalDateKey());
  return { currentDate, pageId, blocks, textContent, todos, availableDates, config, loading, saveState, error, dateInfo, isToday, initialize, openDate, markDirty, save, add, remove, move, insertTemplate, setThemeMode, next, previous, today };
});

