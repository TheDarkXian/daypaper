import { describe, expect, it } from 'vitest';
import { displayDate, parseDateKey, shiftDateKey, toLocalDateKey } from '../src/domain/date';
import { instantiateTemplate, resolveVariables, templates } from '../src/domain/templates';

describe('local date keys', () => {
  it('uses local calendar fields instead of UTC', () => {
    const date = new Date(2026, 6, 2, 0, 10);
    expect(toLocalDateKey(date)).toBe('2026-07-02');
  });
  it('moves safely across month and year boundaries', () => {
    expect(shiftDateKey('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDateKey('2026-02-28', 1)).toBe('2026-03-01');
    expect(parseDateKey('2026-07-02').getHours()).toBe(12);
  });
  it('formats a stable Chinese display date', () => {
    expect(displayDate('2026-07-02').title).toBe('7月2日');
  });
});

describe('template system', () => {
  it('resolves supported variables', () => {
    expect(resolveVariables('{{appName}} {{date}} {{year}} {{month}} {{day}} {{yesterday}} {{tomorrow}}', '2026-07-02')).toBe('今日纸 2026-07-02 2026 07 02 2026-07-01 2026-07-03');
  });
  it('creates ordered blocks with independent ids', () => {
    const result = instantiateTemplate(templates[1], 'page-1', '2026-07-02');
    expect(result).toHaveLength(2);
    expect(result.map(x => x.sortOrder)).toEqual([0, 1]);
    expect(new Set(result.map(x => x.id)).size).toBe(2);
    expect(result[0].content).toContain('今天发生了什么？');
    expect(result[0].content).toContain('想记住的一刻：');
    expect(result[1].type).toBe('todo');
  });
});

