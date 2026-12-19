import { useState } from 'react';

export function readDraft<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem('natal-v1-' + key);
    return raw ? JSON.parse(raw) ?? fallback : fallback;
  } catch { return fallback; }
}

export function saveDraft(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem('natal-v1-' + key);
    else sessionStorage.setItem('natal-v1-' + key, JSON.stringify(value));
    return true;
  } catch { return false; }
}

// Write on an edit so a refresh immediately following the input keeps the change.
export function useDraft<T extends object>(key: string, initial: T) {
  const [data, setData] = useState(() => readDraft(key, initial));
  const [ok, setOk] = useState(true);
  function patch(changes: Partial<T>) {
    const next = { ...data, ...changes };
    setData(next);
    setOk(saveDraft(key, next));
  }
  return [data, patch, ok ? 'Draf otomatis disimpan di tab ini' : 'Draf gagal disimpan. Jangan muat ulang dulu.'] as const;
}
