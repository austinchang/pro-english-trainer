/* 專業英文訓練所 v2 — 核心：資料、狀態、儲存、語音、AI、出題工具
 * 檔案載入順序：words.js → data/*.js → core.js → learn.js → practice.js → skills.js → coach.js → stats.js → main.js
 * 各檔用頂層 const/let/function 共用（同一個全域語彙環境）。 */
'use strict';

/* ---------- 資料整合 ---------- */
const D = window.DOMAINS || [];
const DATA = window.DATA || {};
const GRAMMAR = (window.GRAMMAR && Array.isArray(window.GRAMMAR.units)) ? window.GRAMMAR.units : [];
const GBY = Object.fromEntries(GRAMMAR.map(u => [u.id, u]));
const DM = Object.fromEntries(D.map(d => [d.id, d]));
const WORDS = [];
const BY = {};
const BANDS = ['', '基礎', '中級', '中高級', '高級'];
const BAND_CEFR = ['', 'A1–A2', 'B1', 'B2', 'C1–C2'];
const LV_NAME = ['', '基礎 A2', '中級 B1', '中高級 B2', '高級 C1'];
const LV_EN = ['', 'A2 (simple everyday words, short sentences)', 'B1 (clear standard workplace English)', 'B2 (fluent professional English)', 'C1 (precise, nuanced professional English with industry terms)'];
const bandOf = c => ({ A1: 1, A2: 1, B1: 2, B2: 3, C1: 4, C2: 4 })[c] || 2;
const PASSAGES = { listen: [], read: [], write: [] };
const PBY = {};
D.forEach(d => {
  const x = DATA[d.id] || {};
  const oc = Array.isArray(x.old_cefr) ? x.old_cefr : [];
  const list = [];
  d.words.forEach((a, i) => list.push({ id: d.id + '-' + i, d: d.id, w: a[0], pos: a[1], zh: a[2], ex: a[3], abbr: a[4] || '', cefr: oc[i] || ['A2', 'B1', 'B2'][Math.floor(i / 12)] }));
  (Array.isArray(x.words) ? x.words : []).forEach((a, j) => { if (Array.isArray(a) && a.length >= 5) list.push({ id: d.id + '-n' + j, d: d.id, w: a[0], pos: a[1], zh: a[2], ex: a[3], cefr: a[4], abbr: a[5] || '' }); });
  list.forEach((w, i) => { w.level = bandOf(w.cefr); w.ord = i; });
  list.sort((a, b) => a.level - b.level || a.ord - b.ord);
  d.lessons = [];
  for (let b = 1; b <= 4; b++) {
    const ids = list.filter(w => w.level === b).map(w => w.id);
    const chunks = [];
    for (let i = 0; i < ids.length; i += 6) chunks.push(ids.slice(i, i + 6));
    if (chunks.length > 1 && chunks[chunks.length - 1].length < 3) { const last = chunks.pop(); chunks[chunks.length - 1].push(...last); }
    chunks.forEach(c => d.lessons.push({ k: d.lessons.length, band: b, ids: c }));
  }
  d.lessons.forEach(l => l.ids.forEach(id => { list.find(w => w.id === id).lesson = l.k; }));
  d.list = list;
  list.forEach(w => { WORDS.push(w); BY[w.id] = w; });
  (Array.isArray(x.listening) ? x.listening : []).forEach((p, i) => { const o = { ...p, id: d.id + '-L' + i, d: d.id, kind: 'listen' }; PASSAGES.listen.push(o); PBY[o.id] = o; });
  (Array.isArray(x.reading) ? x.reading : []).forEach((p, i) => { const o = { ...p, id: d.id + '-R' + i, d: d.id, kind: 'read' }; PASSAGES.read.push(o); PBY[o.id] = o; });
  (Array.isArray(x.writing) ? x.writing : []).forEach((p, i) => { const o = { ...p, id: d.id + '-W' + i, d: d.id, kind: 'write' }; PASSAGES.write.push(o); PBY[o.id] = o; });
});

/* ---------- 小工具 ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escRe = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pdate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => dstr(new Date());
const addDays = (s, n) => { const d = pdate(s); d.setDate(d.getDate() + n); return dstr(d); };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const norm = s => String(s || '').toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const toInt = (v, d = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : d; };
const arr = v => Array.isArray(v) ? v : [];
const str = v => (typeof v === 'string' ? v : (v == null ? '' : String(v)));
const obj = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
const pct = (c, w) => (c + w) ? Math.round(c / (c + w) * 100) : null;
const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
const wcount = s => (String(s || '').trim().match(/[A-Za-z0-9'’-]+/g) || []).length;

const I = {
  spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>',
  starOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>',
  ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'
};

/* ---------- 狀態與儲存 ---------- */
const KEY = 'prolingo.v1';
const fresh = () => ({
  v: 2, updated: 0, words: {}, lessons: {}, lessons2: {}, days: {}, xp: 0, stars: [],
  settings: { goal: 30, engine: 'auto', rate: 1, sound: true, unlockAll: false, voiceChat: false },
  plan: { target: 'B2', minutes: 30, focus: [] },
  stats: { qc: 0, qw: 0, ai: 0, sent: [] },
  log: {}, sk: {}, qt: {}, gram: {}, lis: {}, rd: {}, wr: {}, pron: [], talk: [], tests: [], report: null,
  ui: { domain: D[0]?.id || 'biz' }
});
function migrateV1(n) {
  // v1 的課程索引不再適用；依已學過的字推算 v2 的課是否完成
  for (const d of D) {
    const done = [];
    d.lessons.forEach(l => { if (l.ids.every(id => { const s = n.words[id]; return s && (s.lr || s.r > 0); })) done.push(l.k); });
    if (done.length) n.lessons2[d.id] = done;
  }
  n.v = 2;
  return n;
}
function normalize(o) {
  const f = fresh();
  if (!o || typeof o !== 'object') return f;
  const n = { ...f, ...o,
    settings: { ...f.settings, ...obj(o.settings) }, plan: { ...f.plan, ...obj(o.plan) },
    stats: { ...f.stats, ...obj(o.stats) }, ui: { ...f.ui, ...obj(o.ui) },
    words: obj(o.words), lessons: obj(o.lessons), lessons2: obj(o.lessons2), days: obj(o.days),
    log: obj(o.log), sk: obj(o.sk), qt: obj(o.qt), gram: obj(o.gram), lis: obj(o.lis), rd: obj(o.rd), wr: obj(o.wr),
    pron: arr(o.pron).slice(-60), talk: arr(o.talk).slice(-60), tests: arr(o.tests).slice(-20),
    stars: arr(o.stars).filter(id => BY[id]) };
  n.stats.sent = arr(n.stats.sent).slice(0, 30);
  n.plan.focus = arr(n.plan.focus).filter(id => DM[id]);
  n.xp = toInt(n.xp); n.updated = toInt(n.updated);
  if (!DM[n.ui.domain]) n.ui.domain = f.ui.domain;
  for (const k of Object.keys(n.lessons2)) n.lessons2[k] = arr(n.lessons2[k]).map(Number).filter(x => Number.isInteger(x) && x >= 0 && x < (DM[k]?.lessons.length || 0));
  if (toInt(o.v, 1) < 2) migrateV1(n);
  return n;
}
function loadLocal() { try { const r = localStorage.getItem(KEY); if (r) return normalize(JSON.parse(r)); } catch {} return fresh(); }
let S = loadLocal();
function save() {
  S.updated = Date.now();
  pruneLog();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  Cloud.schedule();
}
function setSync(t) { const el = $('#sync'); if (el) el.textContent = t; }
let render = () => {};

const Cloud = {
  ref: null, ready: false, pending: false, busy: false, again: false, timer: 0,
  async init() {
    if (window.STANDALONE || !window.claude?.use) { setSync('本機儲存'); return; }
    setSync('連線雲端中…');
    const to = setTimeout(() => { if (!this.ready) setSync('本機儲存'); }, 10000);
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) { clearTimeout(to); setSync('本機儲存'); return; }
      const uid = await user.id();
      if (!uid) { clearTimeout(to); setSync('本機儲存'); return; }
      this.ref = db.doc('data/users/' + uid + '/progress');
      const snap = await this.ref.get();
      clearTimeout(to);
      let remoteUpdated = 0;
      if (snap.exists) {
        const raw = snap.data();
        remoteUpdated = toInt(raw?.updated);
        if (remoteUpdated > S.updated) {
          S = normalize(raw);
          try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
          if (!RUN) render();
          toast('已載入你在雲端的學習進度');
        }
      }
      this.ready = true;
      setSync('已同步雲端');
      if (this.pending || (S.updated > remoteUpdated && S.updated > 0) || (snap.exists && toInt(snap.data()?.v, 1) < 2)) this.flush();
    } catch (e) { clearTimeout(to); setSync('本機儲存'); }
  },
  schedule() {
    if (!this.ready) { this.pending = true; return; }
    clearTimeout(this.timer);
    setSync('儲存中…');
    this.timer = setTimeout(() => this.flush(), 1500);
  },
  async flush() {
    this.pending = false;
    if (!this.ref) return;
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    try { await this.ref.set(JSON.parse(JSON.stringify(S))); setSync('已同步雲端'); }
    catch (e) { setSync('雲端儲存失敗，已存本機'); }
    this.busy = false;
    if (this.again) { this.again = false; this.flush(); }
  }
};

/* ---------- 紀錄：每日活動、技能統計 ---------- */
function pruneLog() {
  const keys = Object.keys(S.log).sort();
  while (keys.length > 200) delete S.log[keys.shift()];
}
function logAct(kind, n = 1) { const t = today(); const l = S.log[t] || (S.log[t] = {}); l[kind] = (l[kind] || 0) + n; }
const todayLog = () => S.log[today()] || {};
function skill(kind, ok) { const s = S.sk[kind] || (S.sk[kind] = { c: 0, w: 0 }); if (ok) s.c++; else s.w++; }
function qtype(tp, ok) { const s = S.qt[tp] || (S.qt[tp] = { c: 0, w: 0 }); if (ok) s.c++; else s.w++; }
function pushScore(listName, score, extra = {}) { S[listName].push({ s: clamp(toInt(score), 0, 100), t: today(), ...extra }); S[listName] = S[listName].slice(-60); }

/* ---------- 單字狀態與間隔重複（SM-2 簡化版） ---------- */
const ws = id => S.words[id] || null;
const isLearned = id => { const s = ws(id); return !!(s && (s.lr || s.r > 0)); };
const status = id => { const s = ws(id); if (!s || !(s.lr || s.r > 0)) return 'new'; return s.iv >= 21 ? 'mastered' : 'learning'; };
function nextState(id, q) {
  const t = today();
  const s = { r: 0, iv: 0, ef: 2.5, due: t, l: 0, c: 0, w: 0, ...(S.words[id] || {}) };
  if (!s.lr && !s.first) s.first = t;
  s.lr = 1;
  if (q === 0) { s.r = 0; s.iv = 0; s.l++; s.ef = Math.max(1.3, s.ef - 0.2); s.due = t; }
  else {
    s.r++;
    let iv;
    if (s.r === 1) iv = [0, 1, 2, 4][q];
    else if (s.r === 2) iv = [0, 3, 6, 9][q];
    else iv = Math.max(s.iv + 1, Math.round(s.iv * (q === 1 ? 1.2 : q === 2 ? s.ef : s.ef * 1.3)));
    s.iv = Math.min(iv, 365);
    s.ef = clamp(s.ef + (q === 1 ? -0.15 : q === 3 ? 0.15 : 0), 1.3, 3);
    s.due = addDays(t, s.iv);
  }
  s.last = t;
  return s;
}
function grade(id, q) { S.words[id] = nextState(id, q); }
function ivLabel(id, q) { const s = nextState(id, q); return q === 0 ? '今天再看' : (s.iv >= 30 ? Math.round(s.iv / 30) + ' 個月' : s.iv + ' 天'); }
function markAnswer(id, ok, tp) {
  const s = S.words[id] || { r: 0, iv: 0, ef: 2.5, due: today(), l: 0, c: 0, w: 0 };
  if (ok) s.c = (s.c || 0) + 1; else s.w = (s.w || 0) + 1;
  S.words[id] = s;
  if (ok) S.stats.qc++; else S.stats.qw++;
  skill('vocab', ok);
  if (tp) qtype(tp, ok);
}
const dueIds = () => WORDS.filter(w => { const s = ws(w.id); return s && (s.lr || s.r > 0) && s.due <= today(); }).map(w => w.id);
function addXP(n) { const t = today(); S.days[t] = (S.days[t] || 0) + n; S.xp += n; }
function streak() { let d = today(); if (!S.days[d]) d = addDays(d, -1); let n = 0; while (S.days[d] > 0) { n++; d = addDays(d, -1); } return n; }

/* ---------- 課程進度 ---------- */
const doneList = d => S.lessons2[d] || (S.lessons2[d] = []);
const lessonDone = (d, k) => doneList(d).includes(k);
const unlocked = (d, k) => S.settings.unlockAll || k === 0 || lessonDone(d, k - 1) || lessonDone(d, k);
function markLesson(d, k) { const l = doneList(d); if (!l.includes(k)) l.push(k); }
function nextLesson(d) { const n = DM[d]?.lessons.length || 0; for (let k = 0; k < n; k++) if (!lessonDone(d, k)) return k; return -1; }
function continueTarget() {
  const order = [S.ui.domain, ...S.plan.focus, ...D.map(d => d.id)];
  for (const d of order) if (DM[d] && nextLesson(d) >= 0) return { d, k: nextLesson(d) };
  return null;
}
const lessonWords = (d, k) => (DM[d]?.lessons[k]?.ids || []).map(id => BY[id]).filter(Boolean);
const lessonBand = (d, k) => DM[d]?.lessons[k]?.band || 1;

/* ---------- 語音播放（單句與多人對話） ---------- */
const VOICES = ['buttery', 'airy', 'glassy', 'rounded'];
const Voice = {
  tts: null, state: 'idle', lineCb: null, seq: 0,
  async init() {
    try { this.tts = window.claude?.use ? await window.claude.use('tts') : null; } catch { this.tts = null; }
    if (this.tts) {
      try { this.tts.onLine?.(({ id }) => this.lineCb?.(id)); this.tts.onState?.(({ state }) => { this.state = state; }); } catch {}
    }
    paintCaps();
  },
  browserOK() { return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined'; },
  engine() {
    const e = S.settings.engine;
    if (e === 'claude' && this.tts) return 'claude';
    if (e === 'browser' && this.browserOK()) return 'browser';
    return this.tts ? 'claude' : (this.browserOK() ? 'browser' : null);
  },
  available() { return !!this.engine(); },
  voices() { try { return speechSynthesis.getVoices().filter(v => /^en(-|_)/i.test(v.lang)); } catch { return []; } },
  voice(i = 0) {
    const vs = this.voices();
    const pref = vs.filter(v => /en-US|en-GB/i.test(v.lang));
    const list = pref.length ? pref : vs;
    if (!list.length) return null;
    if (i === 0) return list.find(v => /google|samantha|aria|jenny|natural/i.test(v.name)) || list[0];
    return list[i % list.length];
  },
  utter(text, rate, i = 0) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = rate; u.pitch = [1, 0.85, 1.15, 0.95][i % 4];
    const v = this.voice(i); if (v) u.voice = v;
    return u;
  },
  stop() {
    this.seq++;
    try { this.tts?.stop?.(); } catch {}
    try { if (this.browserOK()) speechSynthesis.cancel(); } catch {}
  },
  speak(text, rate) {
    rate = Number(rate || S.settings.rate) || 1;
    const eng = this.engine();
    if (eng === 'claude') {
      this.tts.speak(String(text).slice(0, 1900), { language: 'en', rate: clamp(rate, 0.7, 1.5) }).catch(e => {
        if (e?.code === 'not_granted') { this.tts = null; paintCaps(); }
        if (!['viewer_stopped', 'busy'].includes(e?.code) && this.browserOK()) this.browserSpeak(text, rate);
      });
      return true;
    }
    if (eng === 'browser') { this.browserSpeak(text, rate); return true; }
    toast('這個瀏覽器無法播放語音');
    return false;
  },
  browserSpeak(text, rate) { try { speechSynthesis.cancel(); speechSynthesis.speak(this.utter(text, rate)); } catch {} },
  /* lines: [{text, sp(0-3)}]；onLine(i) 在每句開始時呼叫；回傳 Promise，播完或停止時結束 */
  speakLines(lines, rate, onLine) {
    rate = Number(rate || S.settings.rate) || 1;
    const eng = this.engine();
    const my = ++this.seq;
    if (!eng) { toast('這個瀏覽器無法播放語音'); return Promise.resolve(false); }
    if (eng === 'claude') {
      this.lineCb = id => { if (my === this.seq) onLine?.(Number(id)); };
      const payload = lines.map((l, i) => ({ text: String(l.text).slice(0, 1900), voice: VOICES[(l.sp || 0) % 4], language: 'en', rate: clamp(rate, 0.7, 1.5), id: String(i) }));
      return this.tts.speak(payload).then(() => true, e => {
        if (e?.code === 'not_granted') { this.tts = null; paintCaps(); return this.speakLines(lines, rate, onLine); }
        return false;
      });
    }
    return new Promise(resolve => {
      try {
        speechSynthesis.cancel();
        lines.forEach((l, i) => {
          const u = this.utter(l.text, rate, l.sp || 0);
          u.onstart = () => { if (my === this.seq) onLine?.(i); };
          if (i === lines.length - 1) { u.onend = () => resolve(true); u.onerror = () => resolve(false); }
          speechSynthesis.speak(u);
        });
        if (!lines.length) resolve(true);
      } catch { resolve(false); }
    });
  }
};

/* ---------- 音效 ---------- */
let actx = null;
function beep(ok) {
  if (!S.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = 'sine';
    const f = ok ? [660, 990] : [240, 170];
    o.frequency.setValueAtTime(f[0], t); o.frequency.setValueAtTime(f[1], t + 0.09);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.28);
  } catch {}
}

/* ---------- 語音輸入（dictation） ---------- */
const Dict = {
  api: null, state: 'idle', target: null, denied: false,
  async init() {
    try { this.api = window.claude?.use ? await window.claude.use('dictation') : null; } catch { this.api = null; }
    if (this.api) {
      try {
        this.api.onFinal(({ text }) => this.target?.onFinal?.(text || ''));
        this.api.onPartial(({ text }) => this.target?.onPartial?.(text || ''));
        this.api.onState(({ state, reason }) => { this.state = state; this.target?.onState?.(state, reason); paintMics(); });
      } catch { this.api = null; }
    }
    paintCaps();
  },
  ok() { return !!this.api && !this.denied; },
  listening(key) { return this.state === 'listening' && (!key || this.target?.key === key); },
  toggle(target) {
    if (!this.ok()) { toast('此環境無法使用語音輸入，請改用打字。'); return; }
    if (this.state === 'listening' && this.target === target) { this.api.stop().catch(() => {}); return; }
    if (this.state === 'listening') { try { this.api.stop().catch(() => {}); } catch {} }
    Voice.stop();
    this.target = target;
    this.api.start().catch(e => {
      if (e?.code === 'not_granted') { this.denied = true; paintCaps(); toast('已拒絕語音輸入，之後請用打字。'); }
      else if (e?.code !== 'dismissed') toast('無法啟動語音輸入，請再試一次。');
    });
  },
  stop() { if (this.api && this.state === 'listening') this.api.stop().catch(() => {}); }
};
function paintMics() { $$('[data-mic]').forEach(b => b.classList.toggle('on', Dict.listening(b.dataset.mic))); }

/* ---------- AI（sample） ---------- */
const AI = {
  fn: null, state: 'pending', denied: false,
  async init() {
    if (!window.claude?.use) { this.state = 'off'; paintCaps(); return; }
    try { this.fn = await window.claude.use('sample'); } catch { this.fn = null; }
    this.state = this.fn ? 'on' : 'off';
    paintCaps();
  },
  /* 獨立版：儲存或清除 API key 後重新判斷 AI 是否可用 */
  async reinit() { this.fn = null; this.denied = false; this.state = 'pending'; await this.init(); },
  async json(input, opts = {}) {
    if (!this.fn) throw { code: 'unavailable' };
    if (this.denied) throw { code: 'not_granted' };
    try { return await this.fn.json(input, opts); }
    catch (e) {
      if (['not_granted', 'sampling_disabled', 'not_declared'].includes(e?.code)) { this.denied = true; paintCaps(); }
      throw e;
    }
  }
};
const AI_OFF_MSG = window.STANDALONE
  ? 'AI 功能需要你自己的 Anthropic API key：到「紀錄」頁的「AI 設定」貼上即可。沒有 key 也能使用所有非 AI 功能。'
  : 'AI 功能需要在 claude.ai 上開啟此頁才能使用。';
const AI_ERR = {
  unavailable: AI_OFF_MSG,
  no_key: AI_OFF_MSG,
  bad_key: 'API key 無效或已被撤銷，請到「紀錄」頁的「AI 設定」重新貼上。',
  no_permission: '這把 API key 沒有權限使用 Claude，請到 Anthropic Console 檢查 key 所屬的工作區。',
  model_unavailable: '這把 API key 無法使用目前選的模型，請到「AI 設定」換一個模型再試。',
  billing: 'Anthropic 帳戶的額度不足，請到 Anthropic Console 儲值或調整用量上限。',
  network: '連不到 Anthropic 伺服器，請檢查網路；公司網路可能擋住 api.anthropic.com。',
  timeout: '等候回覆逾時，請再試一次。',
  bad_request: 'AI 請求格式有問題，請再試一次；若一直發生，請回報問題。',
  sdk_load: 'AI 元件載入失敗，請重新整理頁面再試。',
  not_granted: '你尚未允許此頁使用 Claude。重新整理頁面後，在跳出的詢問中選擇允許即可。',
  sampling_disabled: '這個帳號目前無法使用 Claude AI 功能。',
  not_declared: '此頁目前沒有開啟 AI 功能。',
  rate_limited: '使用次數暫時到上限，請稍等幾分鐘再試。',
  session_expired: '登入已逾時，請重新登入 claude.ai 後再試。',
  refused: 'AI 無法回應這段內容，請換個說法再試。',
  invalid_json: 'AI 回覆的格式不完整，請再試一次。',
  empty_completion: 'AI 沒有產生內容，請再試一次。',
  prompt_too_large: '內容太長了，請縮短後再試。',
  upstream_error: '連線不穩定，請再試一次。',
  cancelled: '已停止。'
};
const aiErr = e => AI_ERR[e?.code] || 'AI 暫時無法回應，請再試一次。';
const ZH = 'Traditional Chinese as used in Taiwan (台灣繁體中文, Taiwan terminology)';

function paintCaps() {
  const b = document.body; if (!b) return;
  b.dataset.ai = AI.denied ? 'off' : AI.state;
  b.classList.toggle('mic', Dict.ok());
  b.classList.toggle('voice', Voice.available());
}

/* ---------- 共用 UI ---------- */
function toast(msg, ms = 2600) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  box.append(el); setTimeout(() => el.remove(), ms);
}
let MODAL_CTL = null;
function showModal(html) {
  $('#modal').innerHTML = `<div class="modal" data-act="modal-bg"><div role="dialog" aria-modal="true">${html}</div></div>`;
  const f = $('#modal [autofocus]') || $('#modal button'); f?.focus();
}
function closeModal() { $('#modal').innerHTML = ''; MODAL_CTL?.abort(); MODAL_CTL = null; }
const spk = (t, label = '播放發音') => `<button class="icon" data-act="say" data-t="${esc(t)}" aria-label="${label}" title="${label}">${I.spk}</button>`;
const think = (t = 'AI 思考中') => `<div class="think"><i></i><i></i><i></i><span>${esc(t)}</span></div>`;
const cefrTag = c => `<span class="cefr c-${esc(String(c).charAt(0))}">${esc(c)}</span>`;
const scoreColor = (s, max = 10) => s / max >= 0.8 ? 'var(--ok)' : s / max >= 0.5 ? 'var(--ink)' : 'var(--red-ink)';
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.append(c);
  const ctx = c.getContext('2d'); if (!ctx) { c.remove(); return; }
  const W = c.width = innerWidth, H = c.height = innerHeight;
  const cols = ['#e8251a', '#0b0c0d', '#d5dbe0', '#ffffff', '#ff8a80'];
  const ps = Array.from({ length: 140 }, () => ({ x: W / 2 + (Math.random() - .5) * 120, y: H * .35, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, s: 5 + Math.random() * 6, r: Math.random() * 6, c: cols[Math.random() * cols.length | 0] }));
  let t0 = performance.now();
  const step = now => {
    const dt = Math.min(32, now - t0) / 16; t0 = now;
    ctx.clearRect(0, 0, W, H);
    let alive = false;
    for (const p of ps) { p.vy += .45 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += .2 * dt; if (p.y < H + 20) alive = true; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (alive) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}

/* ---------- 例句中找出單字位置 ---------- */
function findSpan(w, useAbbr) {
  const ex = w.ex;
  const forms = [w.w]; if (useAbbr && w.abbr) forms.push(w.abbr);
  for (const f of forms) {
    const low = f.toLowerCase(), base = escRe(low);
    const pats = ['\\b' + base + "(?:s|es|ed|d|ing|[bdgklmnprt](?:ed|ing))?\\b"];
    if (/y$/.test(low)) { pats.push('\\b' + escRe(low.slice(0, -1)) + 'ies\\b', '\\b' + escRe(low.slice(0, -1)) + 'ied\\b'); }
    if (/e$/.test(low)) pats.push('\\b' + escRe(low.slice(0, -1)) + 'ing\\b');
    for (const p of pats) { const m = new RegExp(p, 'i').exec(ex); if (m) return { s: m.index, e: m.index + m[0].length }; }
  }
  return null;
}
function exHTML(w) { const sp = findSpan(w, true); if (!sp) return esc(w.ex); return esc(w.ex.slice(0, sp.s)) + '<mark>' + esc(w.ex.slice(sp.s, sp.e)) + '</mark>' + esc(w.ex.slice(sp.e)); }
function clozeHTML(w) { const sp = findSpan(w, false); if (!sp) return esc(w.ex); return esc(w.ex.slice(0, sp.s)) + '<span class="blank" aria-label="空格">' + '_'.repeat(Math.max(4, sp.e - sp.s)) + '</span>' + esc(w.ex.slice(sp.e)); }
const spellable = w => /^[a-z][a-z \-']{1,17}$/i.test(w.w);

/* ---------- 出題 ---------- */
function distract(w, n, key) {
  const same = DM[w.d].list.filter(x => x.id !== w.id && norm(x[key]) !== norm(w[key]));
  const seen = new Set([norm(w[key])]);
  const out = [];
  const pos = String(w.pos);
  const tiers = [same.filter(x => x.level === w.level && x.pos === pos), same.filter(x => x.level === w.level), same];
  for (const tier of tiers) {
    for (const x of shuffle(tier)) { const k = norm(x[key]); if (seen.has(k)) continue; seen.add(k); out.push(x); if (out.length >= n) return out; }
  }
  return out;
}
function makeQ(tp, w) {
  if (tp === 'cloze' && !findSpan(w, false)) tp = 'en2zh';
  if (tp === 'listen' && !Voice.available()) tp = 'zh2en';
  if (tp === 'spell' && !spellable(w)) tp = 'zh2en';
  const q = { tp, id: w.id };
  if (tp === 'en2zh') q.opts = shuffle([w, ...distract(w, 3, 'zh')]).map(x => ({ id: x.id, t: x.zh }));
  else if (tp !== 'spell') q.opts = shuffle([w, ...distract(w, 3, 'w')]).map(x => ({ id: x.id, t: x.w }));
  return q;
}

/* ---------- 執行中的練習與草稿 ---------- */
let RUN = null;
let COACH = { tab: 'role', d: S.ui.domain, sc: 0, custom: '', level: 2, msgs: [], turns: [], targets: [], used: [], summary: null, started: false, busy: false, voice: false };
let DRAFTS = { chat: '', sent: '', sentD: S.ui.domain, sentW: '', polish: '', tone: 'email', sentRes: null, polishRes: null, wq: '', wd: 'all', wl: 'all', wst: 'all', wlimit: 120, pd: 'all', psrc: 'learned', ld: 'all', lt: 'all', rwTab: 'read', rd: 'all', writes: {}, gl: 'all', learnBand: 0 };
let CHAT_CTL = null, TOOL_CTL = null, SPRINT_TIMER = 0;
const ACT = {};
const VIEWS = {};
const RUNVIEWS = {};
