import type { PageViewState, RuntimeState } from './models';

export function createRuntimeState(): RuntimeState {
  return { schemaVersion: 1, todoCollapsed: false, pageViewState: {} };
}

export function normalizePageViewState(value: Partial<PageViewState> | undefined, textLength: number): PageViewState {
  const max = Math.max(0, textLength);
  const start = Math.min(Math.max(0, Number(value?.selectionStart) || 0), max);
  const end = Math.min(Math.max(start, Number(value?.selectionEnd) || start), max);
  return {
    scrollTop: Math.max(0, Number(value?.scrollTop) || 0),
    selectionStart: start,
    selectionEnd: end,
    updatedAt: Number(value?.updatedAt) || Date.now()
  };
}

export function normalizeRuntimeState(value: Partial<RuntimeState> | null | undefined): RuntimeState {
  return {
    schemaVersion: 1,
    todoCollapsed: Boolean(value?.todoCollapsed),
    pageViewState: value?.pageViewState && typeof value.pageViewState === 'object' ? value.pageViewState : {}
  };
}
