import { describe, expect, it, vi } from 'vitest';
import { createRuntimeState, normalizePageViewState, normalizeRuntimeState } from '../src/domain/runtimeState';

describe('editing session restoration', () => {
  it('creates a stable default state', () => {
    expect(createRuntimeState()).toEqual({ schemaVersion: 1, todoCollapsed: false, pageViewState: {} });
  });

  it('keeps todo collapse global while preserving per-date positions', () => {
    const state = normalizeRuntimeState({
      schemaVersion: 1,
      todoCollapsed: true,
      pageViewState: { '2026-07-03': { scrollTop: 800, selectionStart: 20, selectionEnd: 20, updatedAt: 1 } }
    });
    expect(state.todoCollapsed).toBe(true);
    expect(state.pageViewState['2026-07-03'].scrollTop).toBe(800);
  });

  it('clamps stale cursor positions after content changes', () => {
    vi.spyOn(Date, 'now').mockReturnValue(100);
    expect(normalizePageViewState({ scrollTop: -20, selectionStart: 999, selectionEnd: 1200 }, 12)).toEqual({
      scrollTop: 0, selectionStart: 12, selectionEnd: 12, updatedAt: 100
    });
  });
});
