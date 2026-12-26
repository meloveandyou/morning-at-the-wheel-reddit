import type { SaveKey, SaveResponse } from '../shared/api';
import { SAVE_KEYS } from '../shared/api';
import { startWheel } from './wheel.js';

type Store = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const isSaveKey = (k: string): k is SaveKey => (SAVE_KEYS as readonly string[]).includes(k);

/* The game saves as it goes. Here those saves go to the player's Reddit account instead of the browser,
   a moment after the last change so a burst of changes is one request. */
async function makeStore(): Promise<Store> {
  const mem = new Map<string, string>();
  let loggedIn = false;
  try {
    const res = await fetch('/api/save');
    if (res.ok) {
      const save = (await res.json()) as SaveResponse;
      loggedIn = !!save.username;
      for (const [k, v] of Object.entries(save.data)) if (typeof v === 'string') mem.set(k, v);
    }
  } catch (err) {
    console.error('Could not load the save', err);
  }
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const send = (key: SaveKey) => {
    const value = mem.get(key);
    if (value === undefined) return;
    fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value }),
      keepalive: true,
    }).catch((err) => console.error('Could not save', err));
  };
  const flush = () => {
    for (const [key, t] of timers) {
      clearTimeout(t);
      if (isSaveKey(key)) send(key);
    }
    timers.clear();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });
  window.addEventListener('pagehide', flush);
  return {
    getItem: (key) => mem.get(key) ?? null,
    setItem: (key, value) => {
      mem.set(key, String(value));
      if (!loggedIn || !isSaveKey(key)) return;
      const old = timers.get(key);
      if (old) clearTimeout(old);
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          send(key);
        }, 600)
      );
    },
  };
}

void makeStore().then((store) => startWheel(store));
