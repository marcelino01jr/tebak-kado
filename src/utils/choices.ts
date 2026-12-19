import type { Question } from '../types/adventure';

// The existing RPC returns only the question string to the partner.
// Four lines hold the prompt and A/B/C. The key stays in the private answer field.
export function splitQuestion(text: string) {
  const lines = text.split('\n');
  return lines.length === 4 ? { title: lines[0], options: lines.slice(1) } : { title: text, options: [] };
}

export function validRound(items: unknown): items is Question[] {
  return Array.isArray(items) && items.length === 3 && items.every(item => {
    if (typeof item?.question !== 'string' || item.question.length > 160) return false;
    const { title, options } = splitQuestion(item.question);
    return title.trim() && options.length === 3 && options.includes(item.answer)
      && options.every(v => v.trim() === v && v.length > 0 && v.length <= 80)
      && new Set(options.map(v => v.toLowerCase().replace(/\s+/g, ' '))).size === 3;
  });
}
