/* 路由、畫面更新、事件委派、啟動 */
'use strict';

const ROUTES = ['home', 'learn', 'review', 'practice', 'listen', 'rw', 'grammar', 'coach', 'words', 'stats'];
const route = () => { const h = location.hash.slice(1); return ROUTES.includes(h) ? h : 'home'; };
function go(r) { if (location.hash.slice(1) === r) render(); else location.hash = r; }
function stopRun() { clearInterval(SPRINT_TIMER); SPRINT_TIMER = 0; if (RUN?.kind === 'lis' || RUN?.kind === 'rd') Voice.stop(); RUN = null; }

render = function () {
  const r = route();
  $$('.nav a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + r ? 'page' : 'false'));
  const v = $('#view');
  if (RUN && RUN.route === r && RUNVIEWS[RUN.kind]) v.innerHTML = RUNVIEWS[RUN.kind]();
  else {
    if (RUN && RUN.route !== r) stopRun();
    v.innerHTML = (VIEWS[r] || VIEWS.home)();
  }
  afterRender();
};
function afterRender() {
  paintMics();
  const r = route();
  if (RUN && RUN.route === r) {
    const st = RUN.steps ? RUN.steps[RUN.i] : null;
    if (st?.t === 'q' && st.q.tp === 'listen' && !RUN.ans && !RUN.played) { RUN.played = true; setTimeout(() => Voice.speak(BY[st.q.id].w, 0.9), 250); }
    const si = $('#spell'); if (si && !RUN.ans) si.focus();
    const gf = $('#gu-fill'); if (gf && !RUN.ans) gf.focus();
  }
  if (r === 'coach') { const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; }
}

/* ---------- 共用動作 ---------- */
Object.assign(ACT, {
  nav: el => go(el.dataset.r),
  say: el => Voice.speak(el.dataset.t, Number(el.dataset.r) || undefined),
  close: () => closeModal(),
  'modal-bg': (el, e) => { if (e.target === el) closeModal(); },
  quit: () => { const r = RUN?.route; stopRun(); closeModal(); go(r || route()); scrollTo(0, 0); }
});

/* ---------- 事件委派 ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) { if (el.tagName === 'A') e.preventDefault(); fn(el, e); }
});
function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const k = f.dataset.form;
  if (k === 'spell') {
    const v = $('#spell')?.value || ''; if (!v.trim()) return;
    const w = BY[curStep()?.q?.id]; if (!w) return;
    const ok = norm(v) === norm(w.w) || (w.abbr && norm(v) === norm(w.abbr));
    answer(ok, { typed: v, near: !ok && lev(norm(v), norm(w.w)) <= 1 });
  }
  else if (k === 'gu-fill') {
    const v = $('#gu-fill')?.value || ''; if (!v.trim() || !RUN || RUN.kind !== 'gu') return;
    const e2 = GBY[RUN.id].exercises[RUN.i];
    guAnswer(arr(e2.a).some(x => cleanAns(x) === cleanAns(v)), { typed: v });
  }
  else if (k === 'chat') coachSend();
  else if (k === 'sent') sentGrade();
  else if (k === 'polish') polishRun();
});
document.addEventListener('input', e => {
  const el = e.target; const k = el.dataset?.model; if (!k) return;
  if (k === 'draft-chat') DRAFTS.chat = el.value;
  else if (k === 'draft-sent') DRAFTS.sent = el.value;
  else if (k === 'draft-polish') DRAFTS.polish = el.value;
  else if (k === 'draft-write') { DRAFTS.writes[el.dataset.id] = el.value; const c = $('#wr-count'); const p = PBY[el.dataset.id]; if (c && p) c.textContent = wcount(el.value) + ' / ' + p.minWords + ' 字'; }
  else if (k === 'coach-custom') COACH.custom = el.value;
  else if (k === 'wq') { DRAFTS.wq = el.value; DRAFTS.wlimit = 120; refreshWordTable(); }
  else if (k === 'rate') { S.settings.rate = Number(el.value) || 1; const v = $('#rate-v'); if (v) v.textContent = S.settings.rate.toFixed(2) + 'x'; }
});
document.addEventListener('change', e => {
  const el = e.target; const k = el.dataset?.model; if (!k) return;
  if (k === 'coach-d') { COACH.d = el.value; COACH.sc = 0; render(); }
  else if (k === 'sent-d') { DRAFTS.sentD = el.value; DRAFTS.sentW = ''; DRAFTS.sentRes = null; render(); }
  else if (k === 'sent-w') { DRAFTS.sentW = el.value; DRAFTS.sentRes = null; render(); }
  else if (k === 'wd' || k === 'wl' || k === 'wst') { DRAFTS[k] = el.value; DRAFTS.wlimit = 120; refreshWordTable(); }
  else if (k === 'goal') { S.settings.goal = +el.value; save(); }
  else if (k === 'engine') { S.settings.engine = el.value; save(); render(); }
  else if (k === 'rate') { save(); }
  else if (k === 'plan-target') { S.plan.target = el.value; save(); render(); }
  else if (k === 'plan-min') { S.plan.minutes = +el.value; save(); render(); }
  else if (k === 'lis-rate') { if (RUN?.kind === 'lis') RUN.rate = Number(el.value) || 1; }
  else if (k === 'ai-model') { window.Platform?.Keys.setModel(el.value); DRAFTS.akMsg = null; toast('已切換模型'); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#modal').innerHTML) { closeModal(); return; }
  const t = e.target, typing = t.matches?.('input,textarea,select');
  if (t.id === 'chat-in' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); coachSend(); return; }
  if (typing || !RUN || route() !== RUN.route || $('#modal').innerHTML) return;
  const st = RUN.steps ? RUN.steps[RUN.i] : null;
  if (/^[1-4]$/.test(e.key)) {
    const i = +e.key - 1;
    if (RUN.kind === 'sprint') { if (RUN.q?.opts[i]) sprintAnswer(i); }
    else if (RUN.kind === 'gu' && RUN.stage === 'ex' && !RUN.ans) { const ex = GBY[RUN.id].exercises[RUN.i]; if (ex.t === 'mc' && ex.opts[i] != null) guAnswer(i === ex.a, { pick: i }); }
    else if (st?.t === 'q' && !RUN.ans) {
      if (st.q.tp === 'gmc') { if (st.q.g.opts[i] != null) answer(i === st.q.g.a, { pick: i }); }
      else if (st.q.opts?.[i]) answer(st.q.opts[i].id === st.q.id, { pick: i });
    }
    return;
  }
  if (e.key === 'Enter') {
    if (RUN.steps && (st?.t === 'learn' || RUN.ans)) { e.preventDefault(); nextStep(); }
    else if (RUN.kind === 'gu' && RUN.ans) { e.preventDefault(); guNext(); }
    return;
  }
  if (e.key === ' ' && (RUN.kind === 'review' || RUN.kind === 'flash')) { e.preventDefault(); RUN.flip = !RUN.flip; render(); }
});
window.addEventListener('hashchange', () => { if (RUN && RUN.route !== route()) stopRun(); closeModal(); render(); scrollTo(0, 0); });

/* ---------- 啟動 ---------- */
function start(data) {
  try {
    if (data && typeof data === 'object') {
      if (data.run && typeof data.run === 'object' && data.run.kind && data.run.kind !== 'sprint' && RUNVIEWS[data.run.kind]) RUN = data.run;
      if (data.coach && typeof data.coach === 'object') COACH = { ...COACH, ...data.coach, busy: false };
      if (data.drafts && typeof data.drafts === 'object') DRAFTS = { ...DRAFTS, ...data.drafts, busy: '' };
      if (RUN?.kind === 'wr') RUN.busy = false;
      if (RUN?.kind === 'pron') RUN.aiBusy = false;
    }
  } catch {}
  COACH.voice = !!S.settings.voiceChat;
  paintCaps();
  render();
  Cloud.init(); Voice.init(); Dict.init();
  AI.init().then(() => { if (['coach', 'learn', 'stats', 'rw', 'practice'].includes(route())) render(); });
}
const H = window.claude?.hot;
try { H?.snapshot?.(() => ({ run: RUN, coach: { ...COACH, busy: false }, drafts: { ...DRAFTS, busy: '' } })); } catch {}
if (H?.ready) H.ready(start); else start(H?.data ?? {});

/* 測試用掛鉤（不影響正常使用） */
window.__app = { get S() { return S; }, get RUN() { return RUN; }, get COACH() { return COACH; }, get DRAFTS() { return DRAFTS; }, WORDS, BY, PBY, GBY, PASSAGES, GRAMMAR, D, findSpan, makeQ, buildLesson, nextState, shadowResult, poolFor, planTasks, render: () => render() };
