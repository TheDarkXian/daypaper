import defaults from '../config/defaults/templates.default.json';
import type { DateKey, PaperBlock, TemplateDefinition } from './models';
import { displayDate, parseDateKey, shiftDateKey } from './date';

export const templates = defaults.templates as TemplateDefinition[];
export function resolveVariables(value: string, dateKey: DateKey): string {
  const date = parseDateKey(dateKey);
  return value.replaceAll('{{date}}', dateKey)
    .replaceAll('{{year}}', String(date.getFullYear()))
    .replaceAll('{{month}}', String(date.getMonth() + 1).padStart(2, '0'))
    .replaceAll('{{day}}', String(date.getDate()).padStart(2, '0'))
    .replaceAll('{{weekday}}', displayDate(dateKey).weekday)
    .replaceAll('{{yesterday}}', shiftDateKey(dateKey, -1))
    .replaceAll('{{tomorrow}}', shiftDateKey(dateKey, 1))
    .replaceAll('{{appName}}', '今日纸');
}
export function instantiateTemplate(template: TemplateDefinition, pageId: string, dateKey: DateKey): PaperBlock[] {
  const now = Date.now();
  const text: PaperBlock = { id: crypto.randomUUID(), pageId, type: 'text', content: resolveVariables(template.content, dateKey), metadata: {}, sortOrder: 0, createdAt: now, updatedAt: now };
  const todos = template.todos.map((item, index) => ({ id: crypto.randomUUID(), pageId, type: 'todo', content: resolveVariables(item.content, dateKey), metadata: { checked: item.checked ?? false }, sortOrder: index + 1, createdAt: now, updatedAt: now } as PaperBlock));
  return [text, ...todos];
}
