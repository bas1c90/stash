// Stash – Datenhaltung: lokal im Browser (localStorage) + Abgleich mit Supabase.
// Alles wird zuerst lokal gespeichert, damit die App auch offline funktioniert.
// Änderungen landen in einer "Outbox" und werden hochgeladen, sobald Internet da ist.

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const K = {
  items: 'stash.items',
  outbox: 'stash.outbox',
  code: 'stash.code',
  lastSync: 'stash.lastSync',
  history: 'stash.history',
};

const read = (k, fallback) => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((fn) => fn());

let items = read(K.items, {});          // id -> item
let outbox = new Set(read(K.outbox, [])); // ids, die noch hochgeladen werden müssen
let history = read(K.history, {});      // normName -> { name, category, unit, uses }

export const syncState = { status: 'idle', lastSync: read(K.lastSync, null), error: null };

// ---------- gemeinsamer Code ----------
function randomCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}

export function getCode() {
  let c = localStorage.getItem(K.code);
  if (!c) { c = randomCode(); localStorage.setItem(K.code, c); }
  return c;
}

export function setCode(code) {
  const c = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length < 12) return false;
  if (c === getCode()) return true;
  localStorage.setItem(K.code, c);
  // Lokale Daten des alten Codes verwerfen – die Liste des neuen Codes wird geladen.
  items = {}; outbox = new Set();
  persist(); emit();
  return true;
}

export function formatCode(c) {
  return c.match(/.{1,4}/g).join('-');
}

// ---------- Artikel ----------
export function allItems() {
  return Object.values(items).filter((i) => !i.deleted);
}

export function getItem(id) { return items[id]; }

function persist() {
  write(K.items, items);
  write(K.outbox, [...outbox]);
  write(K.history, history);
}

function remember(it) {
  const key = it.name.toLowerCase();
  const h = history[key] || { uses: 0 };
  history[key] = { name: it.name, category: it.category, unit: it.unit, uses: h.uses + 1, last: Date.now() };
}

export function getHistory() { return Object.values(history); }

export function saveItem(patch) {
  const id = patch.id || crypto.randomUUID();
  const prev = items[id] || {};
  const it = {
    note: '', qty: 1, level: 3, unit: 'stk', category: 'vorrat', deleted: false,
    ...prev, ...patch, id, updated_at: new Date().toISOString(),
  };
  items[id] = it;
  outbox.add(id);
  if (!it.deleted) remember(it);
  persist(); emit();
  scheduleSync();
  return it;
}

export function deleteItem(id) {
  if (!items[id]) return;
  return saveItem({ id, deleted: true });
}

export function restoreItem(id) {
  if (!items[id]) return;
  return saveItem({ id, deleted: false });
}

export function isMissing(it) {
  return it.unit === 'level' ? it.level <= 1 : Number(it.qty) <= 0;
}

// ---------- Abgleich mit Supabase ----------
async function rpc(fn, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${fn}: HTTP ${res.status}`);
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

let syncTimer = null;
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 600);
}

let running = null;
export function sync() {
  if (running) return running;
  running = (async () => {
    syncState.status = 'syncing'; emit();
    try {
      const code = getCode();
      if (outbox.size) {
        const sending = [...outbox].map((id) => items[id]).filter(Boolean);
        await rpc('stash_upsert', { p_code: code, p_items: sending });
        // nur die entfernen, die sich währenddessen nicht nochmal geändert haben
        sending.forEach((s) => { if (items[s.id]?.updated_at === s.updated_at) outbox.delete(s.id); });
      }
      const remote = await rpc('stash_list', { p_code: code });
      const next = {};
      for (const r of remote || []) next[r.id] = { ...r, qty: Number(r.qty) };
      for (const id of outbox) if (items[id]) next[id] = items[id]; // noch nicht hochgeladene behalten
      items = next;
      syncState.lastSync = new Date().toISOString();
      write(K.lastSync, syncState.lastSync);
      syncState.status = 'ok'; syncState.error = null;
      persist();
    } catch (e) {
      syncState.status = navigator.onLine === false ? 'offline' : 'error';
      syncState.error = String(e.message || e);
    } finally {
      running = null;
      emit();
    }
  })();
  return running;
}

window.addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });

export function exportData() {
  return JSON.stringify({ exported: new Date().toISOString(), items: allItems() }, null, 2);
}
