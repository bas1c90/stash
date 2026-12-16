// Stash – Oberfläche
import { CATEGORIES, UNITS, LEVELS, defaultUnit, guessCategory, parseInput, sameItem, formatQty, parseNumber } from './parser.js';
import * as store from './store.js';

const VERSION = '1.1.0';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const catById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const unitById = Object.fromEntries(UNITS.map((u) => [u.id, u]));

const CAT_EMOJI = { kuehl: '🥛', tiefkuehl: '❄️', vorrat: '🥫', getraenke: '🥤', bad: '🧴', haushalt: '🧽' };
const catDot = (id) => `<span class="ci" style="--c:${catById[id]?.color || '#8E8E93'}" aria-hidden="true">${CAT_EMOJI[id] || '📦'}</span>`;

// ---------- Hilfsfunktionen ----------
const fmtNum = (n) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
function fmtQty(it) {
  const u = unitById[it.unit] || unitById.stk;
  return u.short ? `${formatQty(it.qty)} ${u.short}` : formatQty(it.qty);
}
function bars(level) {
  const colors = ['var(--bad)', 'var(--warn)', 'var(--ok)', 'var(--ok)'];
  return `<span class="bars" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<i style="${k < level ? `background:${colors[level]}` : ''}"></i>`).join('')}</span>`;
}
function relTime(iso) {
  if (!iso) return 'noch nie';
  const d = new Date(iso), now = new Date();
  const mins = Math.round((now - d) / 60000);
  if (mins < 1) return 'gerade eben';
  if (mins < 60) return `vor ${mins} Min.`;
  const sameDay = d.toDateString() === now.toDateString();
  const t = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `heute, ${t}`;
  return `${d.toLocaleDateString('de-DE', { weekday: 'short' })} ${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}, ${t}`;
}
function haptic() { try { navigator.vibrate?.(8); } catch {} }

// ---------- Theme ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = localStorage.getItem('stash.theme') || 'auto';
  document.documentElement.dataset.theme = t;
  document.documentElement.classList.toggle('sys-dark', mq.matches);
  document.querySelectorAll('#theme-seg button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.theme === t)));
  const dark = t === 'dark' || (t === 'auto' && mq.matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#000000' : '#F2F2F7'));
}
mq.addEventListener?.('change', applyTheme);

const ACCENTS = [['#007AFF', 'Blau'], ['#34C759', 'Grün'], ['#FF9500', 'Orange'], ['#FF2D55', 'Pink'], ['#AF52DE', 'Lila'], ['#5856D6', 'Indigo']];
function applyAccent() {
  const a = localStorage.getItem('stash.accent') || '#007AFF';
  document.documentElement.style.setProperty('--accent', a);
  $('#swatches').innerHTML = ACCENTS.map(([c, n]) => `<button role="radio" aria-label="${n}" aria-checked="${c === a}" data-c="${c}" style="background:${c};--sw:${c}"></button>`).join('');
}

// ---------- Tabs ----------
let currentTab = 'stock';
function showTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.dataset.view !== tab; });
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#top-title').textContent = { stock: 'Vorrat', missing: 'Fehlt', settings: 'Mehr' }[tab];
  $('#add-manual').disabled = tab !== 'stock';
  window.scrollTo(0, 0);
  render();
}

// ---------- Rendering ----------
function sortItems(list) {
  return list.sort((a, b) => Number(store.isMissing(a)) - Number(store.isMissing(b)) || a.name.localeCompare(b.name, 'de'));
}

function rowHtml(it) {
  const missing = store.isMissing(it);
  const meta = it.note || '';
  const side = it.unit === 'level'
    ? `${bars(it.level)}<span class="lvl lvl-${it.level}">${LEVELS[it.level]}</span>`
    : `<span class="qty ${Number(it.qty) <= 0 ? 'zero' : ''}">${esc(fmtQty(it))}</span>`;
  return `<div class="row-wrap" data-id="${it.id}">
    <div class="row-bg left">Löschen</div><div class="row-bg right">${it.unit === 'level' ? 'Weniger' : '−1'}</div>
    <button class="row ${missing ? 'out' : ''}" data-id="${it.id}">
      <span class="row-main"><span class="row-name">${esc(it.name)}</span>${meta ? `<span class="row-meta">${esc(meta)}</span>` : ''}</span>
      <span class="row-side">${side}</span>
    </button></div>`;
}

function renderStock() {
  const q = $('#search').value.trim().toLowerCase();
  const all = store.allItems();
  const list = all.filter((i) => !q || i.name.toLowerCase().includes(q) || (i.note || '').toLowerCase().includes(q));
  const el = $('#stock-list');
  if (!all.length) {
    el.innerHTML = `<div class="empty"><strong>Noch leer hier</strong>Tippe auf das Mikrofon und sag z. B.<br>„6 Bier, Milch und 2 Joghurt“ –<br>oder nutze das + oben rechts.</div>`;
  } else if (!list.length) {
    el.innerHTML = `<div class="empty">Nichts gefunden für „${esc(q)}“.</div>`;
  } else {
    el.innerHTML = CATEGORIES.map((c) => {
      const items = sortItems(list.filter((i) => (catById[i.category] ? i.category : 'vorrat') === c.id));
      if (!items.length) return '';
      return `<section class="card" aria-label="${c.label}"><h2 class="card-head">${catDot(c.id)}${c.label}<span class="count">${items.length}</span></h2>
        ${items.map(rowHtml).join('')}</section>`;
    }).join('');
  }
  const miss = all.filter(store.isMissing).length;
  $('#stock-sub').textContent = all.length ? `${all.length - miss} ${all.length - miss === 1 ? 'Ding' : 'Dinge'} da${miss ? ` · ${miss} ${miss === 1 ? 'fehlt' : 'fehlen'}` : ''}` : '';
  renderChips();
}

function renderChips() {
  const present = store.allItems().filter((i) => !store.isMissing(i));
  const hist = store.getHistory().sort((a, b) => b.uses - a.uses || (b.last || 0) - (a.last || 0));
  let names = hist.map((h) => h.name);
  if (names.length < 6) names = names.concat(['Milch', 'Eier', 'Butter', 'Brot', 'Bier', 'Wasser', 'Käse', 'Klopapier']);
  const seen = new Set();
  const chips = names.filter((n) => {
    const k = n.toLowerCase();
    if (seen.has(k)) return false; seen.add(k);
    return !present.some((p) => sameItem(p.name, n));
  }).slice(0, 12);
  $('#chips').innerHTML = chips.map((n) => `<button class="chip" data-name="${esc(n)}"><b>+</b>${esc(n)}</button>`).join('');
  $('#chips').hidden = !chips.length;
}

const checkedOff = new Set(); // in "Fehlt" abgewählte Artikel
function renderMissing() {
  const list = store.allItems().filter(store.isMissing).sort((a, b) =>
    CATEGORIES.findIndex((c) => c.id === a.category) - CATEGORIES.findIndex((c) => c.id === b.category) || a.name.localeCompare(b.name, 'de'));
  $('#missing-sub').textContent = list.length ? `${list.length} ${list.length === 1 ? 'Ding ist' : 'Dinge sind'} knapp oder leer` : 'Alles da';
  const el = $('#missing-list');
  if (!list.length) {
    el.innerHTML = `<div class="empty"><strong>Alles da</strong>Sobald etwas leer oder knapp ist, taucht es hier auf.</div>`;
  } else {
    el.innerHTML = `<div class="card" style="padding-top:6px">${list.map((it) => {
      const on = !checkedOff.has(it.id);
      const tag = it.unit === 'level' ? (it.level === 0 ? ['bad', 'Leer'] : ['warn', 'Knapp']) : ['bad', 'Leer'];
      const meta = [catById[it.category]?.label, it.note].filter(Boolean).join(' · ');
      return `<div class="row-wrap"><button class="row" data-toggle="${it.id}" role="checkbox" aria-checked="${on}">
        <span class="check ${on ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
        <span class="row-main"><span class="row-name">${esc(it.name)}</span><span class="row-meta">${esc(meta)}</span></span>
        <span class="tag ${tag[0]}">${tag[1]}</span></button></div>`;
    }).join('')}</div>`;
  }
  const n = list.filter((i) => !checkedOff.has(i.id)).length;
  $('#share-label').textContent = n ? `${n} ${n === 1 ? 'Artikel' : 'Artikel'} teilen` : 'Teilen';
  $('#share-missing').disabled = !n;
  $('#copy-missing').disabled = !n;
}

function renderBadge() {
  const n = store.allItems().filter(store.isMissing).length;
  const b = $('#missing-badge');
  b.hidden = !n; b.textContent = n;
}

function renderSync() {
  const s = store.syncState;
  const btn = $('#sync-btn');
  btn.classList.toggle('spinning', s.status === 'syncing');
  btn.classList.toggle('error', s.status === 'error' || s.status === 'offline');
  $('#sync-label').textContent = s.status === 'syncing' ? 'Abgleich …'
    : s.status === 'offline' ? `Offline · ${relTime(s.lastSync)}`
    : s.status === 'error' ? 'Fehler – nochmal tippen'
    : relTime(s.lastSync);
  $('#sync-info').textContent = relTime(s.lastSync);
}

function renderSettings() {
  $('#code-label').textContent = store.formatCode(store.getCode());
  $('#version').textContent = VERSION;
}

function render() {
  if (currentTab === 'stock') renderStock();
  if (currentTab === 'missing') renderMissing();
  if (currentTab === 'settings') renderSettings();
  renderBadge();
  renderSync();
}
store.onChange(render);

// ---------- Toast ----------
let toastTimer;
function toast(text, actionLabel, action) {
  $('#toast-text').textContent = text;
  const b = $('#toast-action');
  b.hidden = !actionLabel; b.textContent = actionLabel || '';
  b.onclick = () => { action?.(); $('#toast').hidden = true; };
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4000);
}

// ---------- Änderungen anwenden ----------
function stepDown(it) {
  if (it.unit === 'level') {
    if (it.level > 0) store.saveItem({ id: it.id, level: it.level - 1 });
  } else {
    const step = ['g', 'ml'].includes(it.unit) ? 100 : ['kg', 'l'].includes(it.unit) ? 0.5 : 1;
    store.saveItem({ id: it.id, qty: Math.max(0, +(Number(it.qty) - step).toFixed(2)) });
  }
}

function removeWithUndo(it) {
  store.deleteItem(it.id);
  toast(`„${it.name}“ gelöscht`, 'Rückgängig', () => store.restoreItem(it.id));
}

// Plant, was ein erkannter Eintrag bewirkt (für die Vorschau) und wendet ihn an.
function planEntry(e) {
  const existing = store.allItems().find((i) => sameItem(i.name, e.name));
  const hist = store.getHistory().find((h) => sameItem(h.name, e.name));
  if (existing) {
    const patch = { id: existing.id };
    if (existing.unit === 'level') {
      if (e.level !== null) patch.level = e.level;
      else if (e.qty !== null && e.qty > 0) patch.level = 3;
      else if (existing.level === 0) patch.level = 3;
    } else {
      if (e.qty !== null) { patch.qty = e.qty; if (e.unit && e.unit !== existing.unit) patch.unit = e.unit; }
      else if (e.level === 0) patch.qty = 0;
      else if (e.level === 1 && existing.qty > 1) patch.qty = 1;
      else if (e.level === 3 || (e.level === null && Number(existing.qty) <= 0)) patch.qty = Math.max(1, Number(existing.qty) || 0);
    }
    const merged = { ...existing, ...patch };
    return { kind: 'chg', patch, name: existing.name, desc: describe(merged, 'chg', existing) };
  }
  const category = hist?.category || guessCategory(e.name);
  let unit = e.unit || hist?.unit || defaultUnit(category);
  if (e.unit) unit = e.unit;
  else if (unit === 'level' && e.qty !== null && e.level === null) unit = 'level';
  const item = { name: e.name, category, unit, qty: e.qty ?? 1, level: e.level ?? 3, note: '' };
  if (unit !== 'level' && e.level === 0) item.qty = 0;
  return { kind: 'add', patch: item, name: e.name, desc: describe(item, 'add') };
}

function describe(it, kind, before) {
  const cat = catById[it.category]?.label || 'Vorrat';
  const state = it.unit === 'level' ? `Füllstand ${LEVELS[it.level].toLowerCase()}` : fmtQty(it);
  if (kind === 'chg') {
    const same = before && (before.unit === 'level' ? before.level === it.level : Number(before.qty) === Number(it.qty) && before.unit === it.unit);
    return same ? `schon da · ${state}` : `→ ${state} · ${cat}`;
  }
  return `${state} · ${cat}`;
}

// ---------- Sprach-/Text-Sheet ----------
let plans = [];
let finalText = '';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recording = false;

function openSheet(id) {
  $('#toast').hidden = true;
  $(`#${id}-backdrop`).hidden = false;
  $(`#${id}-sheet`).hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeSheet(id) {
  $(`#${id}-backdrop`).hidden = true;
  $(`#${id}-sheet`).hidden = true;
  document.body.style.overflow = '';
  if (id === 'voice') stopRec();
}

function updatePreview(text) {
  const heard = text.trim();
  $('#heard-box').hidden = !heard;
  $('#heard-text').textContent = heard ? `„${heard}“` : '';
  updatePreviewFromPlans(parseInput(heard).map(planEntry));
  $('#voice-hint').textContent = plans.length ? 'Kategorie wird automatisch erkannt – später antippen zum Ändern.' : 'Sag z. B. „6 Bier, Milch und Shampoo ist fast leer“.';
}

function openVoice(autostart) {
  finalText = ''; $('#text-input').value = '';
  updatePreview('');
  openSheet('voice');
  if (autostart && SR) startRec();
  else if (!SR) {
    $('#mic-status').textContent = 'Tipp: Nutze das Mikrofon auf der Tastatur';
    setTimeout(() => $('#text-input').focus(), 350);
  }
}

function setWave(live) {
  const w = $('#wave');
  if (!w.children.length) w.innerHTML = Array.from({ length: 20 }, (_, i) => `<i style="--h:${8 + ((i * 37) % 26)}px;animation-delay:${(i % 7) * 0.09}s"></i>`).join('');
  w.classList.toggle('live', live);
}

function startRec() {
  if (!SR) { $('#text-input').focus(); return; }
  try {
    rec = new SR();
    rec.lang = 'de-DE';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    const base = [finalText, $('#text-input').value].filter(Boolean).join(', ');
    rec.onresult = (ev) => {
      let fin = '', interim = '';
      for (const r of ev.results) (r.isFinal ? (fin += r[0].transcript) : (interim += r[0].transcript));
      const text = [base, (fin + ' ' + interim).trim()].filter(Boolean).join(', ');
      finalText = [base, fin.trim()].filter(Boolean).join(', ');
      updatePreview(text);
    };
    rec.onerror = (ev) => {
      recording = false; uiRec();
      const msg = ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
        ? 'Mikrofon nicht erlaubt – nutze das Mikrofon auf der Tastatur'
        : ev.error === 'no-speech' ? 'Nichts gehört – nochmal tippen' : 'Spracheingabe klappt gerade nicht – tipp oder diktier über die Tastatur';
      $('#mic-status').textContent = msg;
      if (ev.error !== 'no-speech' && ev.error !== 'aborted') setTimeout(() => $('#text-input').focus(), 200);
    };
    rec.onend = () => { recording = false; uiRec(); };
    rec.start();
    recording = true; uiRec();
    haptic();
  } catch {
    recording = false; uiRec();
    $('#mic-status').textContent = 'Spracheingabe nicht verfügbar – nutze das Mikrofon auf der Tastatur';
    $('#text-input').focus();
  }
}
function stopRec() { try { rec?.stop(); } catch {} recording = false; uiRec(); }
function uiRec() {
  $('#mic-btn').classList.toggle('rec', recording);
  $('#mic-btn').setAttribute('aria-label', recording ? 'Aufnahme stoppen' : 'Aufnahme starten');
  if (recording) $('#mic-status').textContent = 'Hört zu … sag einfach, was da ist';
  else if (/Hört zu/.test($('#mic-status').textContent)) $('#mic-status').textContent = plans.length ? 'Nochmal tippen für mehr' : 'Tippe zum Sprechen';
  setWave(recording);
}

function commitPlans() {
  stopRec();
  const n = plans.length;
  for (const p of plans) store.saveItem(p.patch);
  closeSheet('voice');
  if (n) { haptic(); toast(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'} übernommen`); }
}

// ---------- Bearbeiten-Sheet ----------
let editing = null; // { id?, ... }
function fillSelects() {
  $('#f-category').innerHTML = CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('');
  $('#f-unit').innerHTML = UNITS.map((u) => `<option value="${u.id}">${u.label}</option>`).join('');
}
function openEdit(it) {
  editing = it ? { ...it } : { name: '', category: 'vorrat', unit: 'stk', qty: 1, level: 3, note: '' };
  editing._unitTouched = !!it;
  $('#edit-title').textContent = it ? 'Bearbeiten' : 'Neuer Artikel';
  $('#f-name').value = editing.name;
  $('#f-category').value = editing.category;
  $('#f-unit').value = editing.unit;
  $('#f-qty').value = formatQty(editing.qty);
  $('#f-note').value = editing.note || '';
  $('#edit-delete').hidden = !it;
  syncEditUi();
  openSheet('edit');
  if (!it) setTimeout(() => $('#f-name').focus(), 350);
}
function syncEditUi() {
  const lvl = editing.unit === 'level';
  $('#f-qty-box').hidden = lvl;
  $('#f-level-box').hidden = !lvl;
  $('#f-unit-short').textContent = unitById[editing.unit]?.label || '';
  const fracOk = !['g', 'ml'].includes(editing.unit);
  $('#f-frac').hidden = !fracOk;
  const rest = +(readQty() % 1).toFixed(2);
  document.querySelectorAll('#f-frac button').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.frac) === rest)));
  document.querySelectorAll('#f-level button').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.level) === editing.level)));
  $('#edit-save').disabled = !$('#f-name').value.trim();
}
function readQty() {
  const v = parseNumber($('#f-qty').value);
  return v !== null && v >= 0 ? v : 0;
}
function setQty(v) { $('#f-qty').value = formatQty(Math.max(0, +v.toFixed(3))); syncEditUi(); }
function qtyStep() { return ['g', 'ml'].includes(editing.unit) ? 100 : ['kg', 'l'].includes(editing.unit) ? 0.5 : 1; }

// ---------- Wischgesten ----------
function attachSwipe(container) {
  let start = null, row = null, dx = 0, locked = null;
  container.addEventListener('touchstart', (e) => {
    const r = e.target.closest('.row-wrap[data-id] .row');
    if (!r) return;
    row = r; dx = 0; locked = null;
    start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    row.style.transition = 'none';
  }, { passive: true });
  container.addEventListener('touchmove', (e) => {
    if (!row || !start) return;
    const x = e.touches[0].clientX - start.x, y = e.touches[0].clientY - start.y;
    if (locked === null && (Math.abs(x) > 8 || Math.abs(y) > 8)) locked = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
    if (locked !== 'x') return;
    dx = Math.max(-140, Math.min(140, x));
    row.style.transform = `translateX(${dx}px)`;
    const wrap = row.parentElement;
    wrap.querySelector('.row-bg.left').style.opacity = dx < 0 ? 1 : 0;
    wrap.querySelector('.row-bg.right').style.opacity = dx > 0 ? 1 : 0;
  }, { passive: true });
  const end = () => {
    if (!row) return;
    const r = row, d = dx, id = r.dataset.id;
    r.style.transition = 'transform 0.25s ease';
    r.style.transform = '';
    row = null; start = null;
    if (locked === 'x') {
      r.dataset.swiped = '1';
      setTimeout(() => delete r.dataset.swiped, 60);
      const it = store.getItem(id);
      if (it && d < -90) { haptic(); setTimeout(() => removeWithUndo(it), 150); }
      else if (it && d > 90) { haptic(); setTimeout(() => stepDown(it), 150); }
    }
  };
  container.addEventListener('touchend', end);
  container.addEventListener('touchcancel', end);
}

// ---------- Teilen ----------
function missingText() {
  return store.allItems().filter(store.isMissing).filter((i) => !checkedOff.has(i.id)).map((i) => i.name).join('\n');
}
async function shareText(text, title) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  await copyText(text);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Kopiert – jetzt in Bring einfügen'); }
  catch { prompt('Zum Kopieren:', text); }
}

// ---------- Einladung per Link (?join=CODE) ----------
function handleJoin() {
  const url = new URL(location.href);
  const code = url.searchParams.get('join');
  if (!code) return;
  url.searchParams.delete('join');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean === store.getCode()) return;
  const has = store.allItems().length;
  if (!has || confirm('Der gemeinsamen Liste beitreten? Deine bisherige Liste auf diesem Gerät wird dann ersetzt.')) {
    if (store.setCode(clean)) { toast('Gemeinsamer Liste beigetreten'); store.sync(); }
  }
}

// ---------- Events ----------
function bind() {
  document.querySelector('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab);
  });
  $('#search').addEventListener('input', renderStock);
  $('#sync-btn').addEventListener('click', () => store.sync());
  $('#add-manual').addEventListener('click', () => openEdit(null));
  $('#fab-voice').addEventListener('click', () => openVoice(true));

  $('#chips').addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    const p = planEntry({ name: c.dataset.name, qty: null, unit: null, level: null });
    store.saveItem(p.patch); haptic();
    toast(`„${p.name}“ ist wieder da`);
  });

  $('#stock-list').addEventListener('click', (e) => {
    const r = e.target.closest('.row[data-id]');
    if (!r || r.dataset.swiped) return;
    const it = store.getItem(r.dataset.id); if (it) openEdit(it);
  });
  attachSwipe($('#stock-list'));

  $('#missing-list').addEventListener('click', (e) => {
    const r = e.target.closest('[data-toggle]'); if (!r) return;
    const id = r.dataset.toggle;
    checkedOff.has(id) ? checkedOff.delete(id) : checkedOff.add(id);
    renderMissing();
  });
  $('#share-missing').addEventListener('click', () => shareText(missingText(), 'Einkaufen'));
  $('#copy-missing').addEventListener('click', () => copyText(missingText()));

  // Voice-Sheet
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeSheet(b.closest('.sheet').id.replace('-sheet', ''))));
  $('#voice-backdrop').addEventListener('click', () => closeSheet('voice'));
  $('#edit-backdrop').addEventListener('click', () => closeSheet('edit'));
  $('#mic-btn').addEventListener('click', () => (recording ? stopRec() : startRec()));
  $('#voice-done').addEventListener('click', commitPlans);
  $('#text-input').addEventListener('input', () => updatePreview([finalText, $('#text-input').value].filter(Boolean).join(', ')));
  $('#text-form').addEventListener('submit', (e) => { e.preventDefault(); if (plans.length) commitPlans(); });
  $('#preview-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-drop]'); if (!b) return;
    plans.splice(Number(b.dataset.drop), 1);
    updatePreviewFromPlans(plans);
  });

  // Edit-Sheet
  $('#f-name').addEventListener('input', () => {
    if (!editing.id && !editing._catTouched) {
      const name = $('#f-name').value;
      const hist = store.getHistory().find((h) => sameItem(h.name, name));
      editing.category = hist?.category || guessCategory(name);
      $('#f-category').value = editing.category;
      if (!editing._unitTouched) { editing.unit = hist?.unit || defaultUnit(editing.category); $('#f-unit').value = editing.unit; }
    }
    syncEditUi();
  });
  $('#f-category').addEventListener('change', () => {
    editing.category = $('#f-category').value; editing._catTouched = true;
    if (!editing._unitTouched) { editing.unit = defaultUnit(editing.category); $('#f-unit').value = editing.unit; }
    syncEditUi();
  });
  $('#f-unit').addEventListener('change', () => { editing.unit = $('#f-unit').value; editing._unitTouched = true; syncEditUi(); });
  $('#f-minus').addEventListener('click', () => { setQty(readQty() - qtyStep()); haptic(); });
  $('#f-plus').addEventListener('click', () => { setQty(readQty() + qtyStep()); haptic(); });
  $('#f-qty').addEventListener('change', () => setQty(readQty()));
  $('#f-frac').addEventListener('click', (e) => {
    const b = e.target.closest('[data-frac]'); if (!b) return;
    setQty(Math.floor(readQty() + 1e-9) + Number(b.dataset.frac)); haptic();
  });
  $('#f-level').addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]'); if (!b) return;
    editing.level = Number(b.dataset.level); syncEditUi();
  });
  $('#edit-save').addEventListener('click', () => {
    const name = $('#f-name').value.trim(); if (!name) return;
    const patch = { name, category: editing.category, unit: editing.unit, note: $('#f-note').value.trim() };
    if (editing.unit === 'level') patch.level = editing.level; else patch.qty = readQty();
    if (editing.id) patch.id = editing.id;
    else {
      const dup = store.allItems().find((i) => sameItem(i.name, name));
      if (dup) patch.id = dup.id;
    }
    store.saveItem(patch);
    closeSheet('edit');
  });
  $('#edit-delete').addEventListener('click', () => {
    const it = store.getItem(editing.id); closeSheet('edit'); if (it) removeWithUndo(it);
  });

  // Einstellungen
  $('#theme-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]'); if (!b) return;
    localStorage.setItem('stash.theme', b.dataset.theme); applyTheme();
  });
  $('#swatches').addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    localStorage.setItem('stash.accent', b.dataset.c); applyAccent();
  });
  $('#share-invite').addEventListener('click', () => {
    const url = new URL(location.href); url.search = ''; url.hash = '';
    url.searchParams.set('join', store.getCode());
    shareText(`Unser Stash – hier siehst du, was bei mir noch da ist:\n${url.toString()}`, 'Stash');
  });
  $('#enter-code').addEventListener('click', () => {
    const c = prompt('Gemeinsamen Code eingeben (z. B. ABCD-EFGH-…):');
    if (!c) return;
    if (!store.setCode(c)) { alert('Der Code ist zu kurz.'); return; }
    renderSettings(); store.sync(); toast('Code übernommen');
  });
  $('#export').addEventListener('click', () => {
    const blob = new Blob([store.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `stash-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  setInterval(renderSync, 30000);
}

function updatePreviewFromPlans(keep) {
  plans = keep;
  const list = $('#preview-list');
  list.innerHTML = plans.map((p, i) => `<div class="row-wrap"><div class="row" style="cursor:default">
      <span class="prev-sign ${p.kind}" aria-hidden="true">${p.kind === 'add' ? '+' : '!'}</span>
      <span class="row-main"><span class="row-name">${esc(p.name)}</span><span class="row-meta">${esc(p.desc)}</span></span>
      <button class="x-btn" data-drop="${i}" aria-label="${esc(p.name)} nicht übernehmen"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div></div>`).join('');
  $('#preview-title').hidden = !plans.length;
  list.hidden = !plans.length;
  $('#voice-done').disabled = !plans.length;
}

// ---------- Scroll: Titel in die Leiste oben ----------
const onScroll = () => document.body.classList.toggle('scrolled', window.scrollY > 44);
window.addEventListener('scroll', onScroll, { passive: true });

// ---------- Start ----------
fillSelects();
applyTheme();
applyAccent();
bind();
handleJoin();
setWave(false);
showTab('stock');
store.sync();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
