<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { getVersion } from '@tauri-apps/api/app';
import { CalendarDays, CheckSquare, ChevronDown, ChevronLeft, ChevronRight, FileText, Moon, RotateCcw, Settings2, Sun } from 'lucide-vue-next';
import themes from '../config/defaults/themes.default.json';
import { shiftDateKey, toLocalDateKey } from '../domain/date';
import { createRuntimeState, normalizePageViewState, normalizeRuntimeState } from '../domain/runtimeState';
import type { TemplateDefinition, TemplateInsertMode } from '../domain/models';
import { runtimeStateRepository } from '../infrastructure/repositories';
import { usePaperStore } from '../stores/paper';
import MonthCalendar from './components/MonthCalendar.vue';
import TemplateMenu from './components/TemplateMenu.vue';
import TodoItem from './components/TodoItem.vue';

const store = usePaperStore();
const settingsOpen = ref(false); const calendarOpen = ref(false); const clock = ref(''); const appVersion = ref(__APP_VERSION__);
const contentWrap = ref<HTMLElement>(); const editor = ref<HTMLTextAreaElement>();
const runtimeState = ref(createRuntimeState()); const todoCollapsed = ref(false);
let clockTimer = 0; let viewSaveTimer: ReturnType<typeof setTimeout> | undefined; let lastKnownToday = toLocalDateKey(); let runtimeSaveQueue = Promise.resolve();
const effectiveMode = computed(() => store.config?.themeMode === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : (store.config?.themeMode ?? 'light'));
const completedTodos = computed(() => store.todos.filter(todo => todo.metadata.checked).length);

function applyTheme() { const values = themes[effectiveMode.value]; Object.entries(values).forEach(([k,v]) => document.documentElement.style.setProperty(`--${k}`, v)); document.documentElement.dataset.theme = effectiveMode.value; }
function updateClock() { clock.value = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); const today = toLocalDateKey(); if (store.currentDate === lastKnownToday && today !== lastKnownToday) void switchDate(today); lastKnownToday = today; }
function resizeEditor() { if (!editor.value) return; editor.value.style.height = 'auto'; editor.value.style.height = `${Math.max(260, editor.value.scrollHeight)}px`; }
function focusEditor() { editor.value?.focus(); }
function captureViewState() {
  if (!contentWrap.value || !editor.value) return;
  runtimeState.value.pageViewState[store.currentDate] = normalizePageViewState({ scrollTop: contentWrap.value.scrollTop, selectionStart: editor.value.selectionStart, selectionEnd: editor.value.selectionEnd, updatedAt: Date.now() }, store.textContent.length);
}
function persistRuntimeState() {
  runtimeState.value.todoCollapsed = todoCollapsed.value;
  const snapshot = JSON.parse(JSON.stringify(runtimeState.value));
  runtimeSaveQueue = runtimeSaveQueue.then(() => runtimeStateRepository.save(snapshot)).catch(() => undefined);
  return runtimeSaveQueue;
}
function scheduleViewSave() { if (viewSaveTimer) return; viewSaveTimer = setTimeout(() => { viewSaveTimer = undefined; captureViewState(); void persistRuntimeState(); }, 200); }
function captureSelection() { captureViewState(); scheduleViewSave(); }
async function restoreViewState() {
  await nextTick(); resizeEditor();
  const state = normalizePageViewState(runtimeState.value.pageViewState[store.currentDate], store.textContent.length);
  if (editor.value) editor.value.setSelectionRange(state.selectionStart, state.selectionEnd);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (contentWrap.value) contentWrap.value.scrollTop = state.scrollTop; }));
}
async function switchDate(date: string) { captureViewState(); await persistRuntimeState(); await store.openDate(date); await restoreViewState(); }
function onDateInput(event: Event) { void switchDate((event.target as HTMLInputElement).value); }
async function selectCalendarDate(date: string) { calendarOpen.value = false; await switchDate(date); }
function toggleTodos() { todoCollapsed.value = !todoCollapsed.value; void persistRuntimeState(); }
function expandTodos() { if (todoCollapsed.value) { todoCollapsed.value = false; void persistRuntimeState(); } }
function addTodo() { expandTodos(); store.add('todo'); }
function applyTemplate(template: TemplateDefinition, mode: TemplateInsertMode) { if (template.todos.length) expandTodos(); store.insertTemplate(template, mode); }
function onVisibilityChange() { if (document.visibilityState === 'hidden') { captureViewState(); void persistRuntimeState(); } }

watch(effectiveMode, applyTheme);
onMounted(async () => {
  runtimeState.value = normalizeRuntimeState(await runtimeStateRepository.load().catch(() => createRuntimeState())); todoCollapsed.value = runtimeState.value.todoCollapsed;
  await store.initialize(); if ('__TAURI_INTERNALS__' in window) appVersion.value = await getVersion(); applyTheme(); updateClock(); await restoreViewState();
  clockTimer = window.setInterval(updateClock, 30000); window.addEventListener('focus', updateClock); document.addEventListener('visibilitychange', onVisibilityChange);
});
onBeforeUnmount(() => { clearInterval(clockTimer); if (viewSaveTimer) clearTimeout(viewSaveTimer); window.removeEventListener('focus', updateClock); document.removeEventListener('visibilitychange', onVisibilityChange); captureViewState(); void persistRuntimeState(); void store.save(); });
</script>

<template>
  <main class="app-shell">
    <aside class="rail"><div class="brand-mark">今</div><nav aria-label="主导航"><button class="rail-button active" title="今日纸"><FileText /></button><button class="rail-button" title="日历" @click="calendarOpen = true"><CalendarDays /></button></nav></aside>
    <section class="workspace">
      <header class="topbar"><div class="brand"><strong>今日纸</strong><span>DAY PAPER</span></div><span class="clock">{{ clock }}</span></header>
      <section ref="contentWrap" class="content-wrap" @scroll.passive="scheduleViewSave">
        <div class="date-nav"><button class="icon-button" title="前一天" @click="switchDate(shiftDateKey(store.currentDate, -1))"><ChevronLeft /></button><label class="date-display"><span>{{ store.dateInfo.full }} · {{ store.dateInfo.weekday }}</span><input type="date" :value="store.currentDate" aria-label="选择日期" @change="onDateInput" /></label><button class="icon-button" title="后一天" @click="switchDate(shiftDateKey(store.currentDate, 1))"><ChevronRight /></button><button v-if="!store.isToday" class="today-button" @click="switchDate(toLocalDateKey())">回到今天</button></div>
        <article class="paper">
          <header class="paper-header"><div><span class="eyebrow">{{ store.isToday ? 'TODAY' : 'DAILY PAGE' }}</span><h1>{{ store.dateInfo.title }}</h1><p>{{ store.dateInfo.weekday }}，给今天留一点痕迹。</p></div><div class="save-indicator" :class="store.saveState"><i></i>{{ { saved:'已保存', saving:'保存中…', dirty:'等待保存', error:'保存失败' }[store.saveState] }}</div></header>
          <div class="paper-tools"><button class="tool-button primary" @click="focusEditor"><FileText :size="18" />文本</button><button class="tool-button" @click="addTodo"><CheckSquare :size="18" />待办</button><TemplateMenu @select="applyTemplate" /></div>
          <div v-if="store.error" class="error-banner">{{ store.error }}<button @click="store.save"><RotateCcw :size="15" />重试</button></div>
          <div v-if="store.loading" class="loading">正在铺开今天的纸…</div>
          <div v-else class="continuous-editor">
            <section class="todo-section" aria-label="待办事项">
              <button class="todo-section-header" :aria-expanded="!todoCollapsed" @click="toggleTodos"><span><CheckSquare :size="17" />待办事项</span><small>{{ completedTodos }}/{{ store.todos.length }}</small><ChevronDown :size="18" :class="{ collapsed: todoCollapsed }" /></button>
              <div v-if="!todoCollapsed" class="todo-list"><TodoItem v-for="todo in store.todos" :key="todo.id" :block="todo" @change="store.markDirty" @remove="store.remove(todo.id)" /><p v-if="!store.todos.length" class="todo-empty">今天还没有待办事项。</p></div>
            </section>
            <textarea ref="editor" v-model="store.textContent" class="main-editor" placeholder="写点什么…" @input="store.markDirty(); resizeEditor(); captureSelection()" @select="captureSelection" @keyup="captureSelection" @blur="captureSelection" />
          </div>
        </article>
      </section>
    </section>
    <button class="settings-fab" title="偏好设置" @click="settingsOpen = !settingsOpen"><Settings2 /></button>
    <MonthCalendar v-if="calendarOpen" :current="store.currentDate" :recorded="store.availableDates" @close="calendarOpen=false" @select="selectCalendarDate" />
    <Transition name="slide"><aside v-if="settingsOpen" class="settings-panel"><header><div><small>PREFERENCES</small><h2>偏好设置</h2></div><button class="icon-button" @click="settingsOpen=false">×</button></header><section><h3>外观</h3><div class="segmented"><button v-for="mode in ['system','light','dark']" :key="mode" :class="{active: store.config?.themeMode===mode}" @click="store.setThemeMode(mode as 'system'|'light'|'dark')"><Sun v-if="mode==='light'" :size="16"/><Moon v-else-if="mode==='dark'" :size="16"/><Settings2 v-else :size="16"/>{{ {system:'跟随系统',light:'浅色',dark:'深色'}[mode] }}</button></div></section><section><h3>关于</h3><p>今日纸 v{{ appVersion }}<br>所有内容只保存在这台设备上。</p></section></aside></Transition>
  </main>
</template>
