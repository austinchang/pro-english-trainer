// 專業英文訓練所（獨立版）端對端測試
// 用 jsdom 載入 index.html 引用的全部腳本（依原順序串成一段執行），
// 以假的 Anthropic SDK、假的 SpeechRecognition、假的 speechSynthesis 取代網路與硬體。
// 執行：npm test（或 node tests/app.test.js）
'use strict';
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const rawHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const srcs = [...rawHtml.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const html = rawHtml.replace(/<script src="[^"]+"><\/script>\n?/g, '');
const bundle = srcs.map(s => fs.readFileSync(path.join(ROOT, s), 'utf8')).join('\n;\n').replace(/'use strict';/g, '');
const VALID_KEY = 'sk-ant-api03-' + 'x'.repeat(40);

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* 依提示內容回傳對應的假 AI 結果 */
function fakeAnswer(s, msgs) {
  if (s.includes('{"ok": true}')) return { ok: true };
  if (s.includes('Explain the English term')) return { meaning: '意思', usage: '用法', collocations: [{ en: 'a', zh: 'b' }], examples: [{ en: 'Ex <b>1</b>', zh: '例' }], confusables: '', tip: '提示' };
  if (s.includes('Grade one sentence')) return { score: 8, uses_word_correctly: true, corrected: 'We reached a consensus.', notes: ['時態'], examples: [{ en: 'E1', zh: 'Z1' }], comment: '很好' };
  if (s.includes('Rewrite the draft')) return { polished: 'Hi Daniel, yield dropped to 92%.', subject: 'FT yield update', changes: [{ from: 'a', to: 'b', why: 'c' }], phrases: [{ en: 'root cause', zh: '根因' }] };
  if (s.includes('Evaluate only the Learner')) return { overall: 7, grammar: 7, vocabulary: 8, fluency: 6, strengths: ['s'], improvements: ['i'], phrases: [{ en: 'p', zh: 'q' }], next: 'n' };
  if (s.includes('writing examiner')) return { overall: 76, cefr: 'B2', scores: { task: 8, organization: 7, grammar: 7, vocabulary: 8, tone: 8 }, points: [true, false, true], strengths: ['結構清楚'], improvements: ['補上日期'], issues: [{ from: 'we will to', to: 'we will', why: '多餘的 to' }], revised: 'Dear Lisa, ...' };
  if (s.includes('speech recognizer')) return { summary: '整體不錯', issues: [{ word: 'throughput', heard: 'through put', tip: 'th 要咬舌' }], drill: 'Three thin throughput tests.' };
  if (s.includes('English learning coach for a Taiwanese')) return { summary: '你在 B1', strengths: ['詞彙'], weaknesses: ['聽力'], plan: ['1', '2', '3', '4', '5', '6', '7'], tips: ['t'] };
  if (msgs.length === 1) return { reply: 'Hello, thanks for meeting me. What is the status?', feedback: null, used_words: [], suggestion: 'The status is good.', suggestion_zh: '狀態很好' };
  return { reply: 'I see. Why?', feedback: { score: 6, corrected: 'We need to escalate it.', notes: ['用 escalate'], praise: '不錯' }, used_words: ['escalate'], suggestion: 'Because...', suggestion_zh: '因為' };
}

function makeEnv({ aiMode = 'ok', key = true, sr = true, preset = null } = {}) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/#home', pretendToBeVisual: true });
  const w = dom.window;
  if (preset) w.localStorage.setItem('prolingo.v1', JSON.stringify(preset));
  if (key) w.localStorage.setItem('prolingo.apikey', VALID_KEY);
  const calls = { sample: [], tts: [], utter: [], sdkLoads: 0, clients: [], recs: [] };
  w.matchMedia = () => ({ matches: true, addEventListener() {} });
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.speechSynthesis = { cancel() {}, speak(u) { calls.tts.push('browser:' + u.text); calls.utter.push(u); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 1); }, getVoices() { return [{ lang: 'en-US', name: 'Test' }, { lang: 'en-GB', name: 'Test2' }]; } };
  w.SpeechSynthesisUtterance = function (t) { this.text = t; };

  /* 假的 SpeechRecognition：env.say(text) 模擬使用者說完一句 */
  if (sr) {
    w.SpeechRecognition = class {
      constructor() { calls.recs.push(this); }
      start() { setTimeout(() => this.onstart && this.onstart(), 1); }
      stop() { setTimeout(() => this.onend && this.onend(), 1); }
      abort() { this.onend && this.onend(); }
    };
  }
  const say = async text => {
    const r = calls.recs[calls.recs.length - 1];
    const res = [{ transcript: text }]; res.isFinal = true;
    r.onresult && r.onresult({ resultIndex: 0, results: [res] });
    r.onend && r.onend();
  };

  /* 假的 Anthropic SDK（與 vendor/anthropic-sdk.js 相同的匯出名稱） */
  class APIError extends Error { constructor(status, message) { super(message); this.status = status; } }
  class APIConnectionError extends APIError { constructor() { super(undefined, 'Connection error.'); } }
  class APIConnectionTimeoutError extends APIConnectionError {}
  class APIUserAbortError extends APIError { constructor() { super(undefined, 'Request was aborted.'); } }
  const create = kind => async (body, opts = {}) => {
    const msgs = body.messages;
    calls.sample.push({ kind, body, input: msgs, opts });
    const s = msgs.map(m => m.content).join('\n');
    if (aiMode === 'badkey') throw new APIError(401, 'invalid x-api-key');
    if (aiMode === 'network') throw new APIConnectionError();
    if (aiMode === 'billing') throw new APIError(400, 'Your credit balance is too low to access the Anthropic API.');
    if (aiMode === 'refusal') return { content: [], stop_reason: 'refusal' };
    if (aiMode === 'slow') {
      await new Promise((resolve, reject) => {
        const t = setTimeout(resolve, 300);
        opts.signal?.addEventListener('abort', () => { clearTimeout(t); reject(new APIUserAbortError()); });
      });
    }
    const ans = fakeAnswer(s, msgs);
    /* 模擬模型偶爾包上 ```json 圍欄與思考區塊 */
    const text = aiMode === 'fenced' ? 'Here you go:\n```json\n' + JSON.stringify(ans) + '\n```' : JSON.stringify(ans);
    return { content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text }], stop_reason: 'end_turn' };
  };
  class FakeAnthropic {
    constructor(o) { calls.clients.push(o); this.messages = { create: create('messages') }; this.beta = { messages: { create: create('beta') } }; }
  }
  w.__loadAnthropicSDK = async () => { calls.sdkLoads++; return { default: FakeAnthropic, APIError, APIConnectionError, APIConnectionTimeoutError, APIUserAbortError }; };

  try { w.eval(bundle); } catch (e) { console.log('EVAL ERROR', e); throw e; }
  return { dom, w, d: w.document, calls, say };
}
const click = (w, el, msg) => { if (!el) throw new Error('missing element: ' + (msg || '')); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const $ = (d, s) => d.querySelector(s);
const $$ = (d, s) => [...d.querySelectorAll(s)];
const key = (w, k) => w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true }));
const submit = (w, form) => form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
const change = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
async function goto(env, r) { env.w.location.hash = r; await sleep(20); }
async function openWriting(env) {
  await goto(env, 'rw'); click(env.w, $(env.d, '[data-act=rw-tab][data-t=write]')); await sleep(3); click(env.w, $(env.d, '[data-act=open-write]')); await sleep(3);
  const t = $(env.d, '#wr-in'); t.value = 'word '.repeat(60); t.dispatchEvent(new env.w.Event('input', { bubbles: true }));
}

(async () => {
  /* 1. 資料完整性 */
  {
    const env = makeEnv(); await sleep(30);
    const A = env.w.__app;
    ok(env.w.STANDALONE === true && env.w.Platform, 'standalone platform loaded');
    ok(A.D.length === 10, '10 domains');
    A.D.forEach(d => {
      ok(d.list.length >= 300, d.id + ' >= 300 words: ' + d.list.length); ok(d.lessons.length >= 45, d.id + ' lessons ' + d.lessons.length);
      let prev = 0, mono = true; d.list.forEach(w => { if (w.level < prev) mono = false; prev = w.level; }); ok(mono, d.id + ' ordered by band');
      ok(d.lessons.every(l => l.ids.length >= 3 && l.ids.length <= 8), d.id + ' lesson sizes');
      const ids = new Set(); d.lessons.forEach(l => l.ids.forEach(i => ids.add(i))); ok(ids.size === d.list.length, d.id + ' every word in a lesson');
    });
    ok(A.WORDS.length >= 4000, 'total words ' + A.WORDS.length);
    ok(new Set(A.WORDS.map(w => w.id)).size === A.WORDS.length, 'unique ids');
    ok(A.WORDS.every(w => ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(w.cefr)), 'all words have CEFR');
    ok(A.BY['biz-0'] && A.BY['biz-0'].w === 'meeting', 'v1 ids preserved');
    const noSpan = A.WORDS.filter(w => !A.findSpan(w, true));
    ok(noSpan.length === 0, 'every example contains word: ' + noSpan.slice(0, 5).map(w => w.id).join(','));
    let bad = 0; A.WORDS.forEach(w => ['en2zh', 'zh2en', 'cloze', 'listen'].forEach(tp => { const q = A.makeQ(tp, w); if (q.opts && (new Set(q.opts.map(o => o.t.toLowerCase())).size !== 4 || !q.opts.some(o => o.id === w.id))) bad++; }));
    ok(bad === 0, 'MC options valid, bad=' + bad);
    ok(A.PASSAGES.listen.length === 30 && A.PASSAGES.read.length === 30 && A.PASSAGES.write.length === 30, 'passages 30/30/30');
    ok(A.GRAMMAR.length === 32, '32 grammar units');
    const badEx = A.WORDS.filter(x => A.shadowResult(x.ex, x.ex).score !== 100);
    ok(badEx.length === 0, 'shadow exact = 100: ' + badEx.slice(0, 3).map(x => x.id).join(','));
    ok($(env.d, '#sync').textContent === '本機儲存', 'sync label is local storage');
    ok(!$(env.d, 'claude-share'), 'no claude.ai share element');
  }

  /* 2. 平台層單元測試 */
  {
    const env = makeEnv(); await sleep(10);
    const P = env.w.Platform;
    const m = P.toMessages([{ role: 'assistant', content: 'a' }, { role: 'user', content: 'b' }, { role: 'user', content: 'c' }, { role: 'assistant', content: 'd' }]);
    ok(m[0].role === 'user' && m[m.length - 1].role === 'user', 'toMessages starts and ends on user');
    ok(m.every((x, i) => i === 0 || x.role !== m[i - 1].role), 'toMessages alternates roles');
    ok(m.some(x => x.content === 'b\n\nc'), 'toMessages merges same-role turns');
    ok(P.parseJSON('```json\n{"a":1}\n```').a === 1, 'parseJSON fenced');
    ok(P.parseJSON('Sure! {"a":{"b":2}} done').a.b === 2, 'parseJSON with extra text');
    let threw = null; try { P.parseJSON('no json here'); } catch (e) { threw = e; } ok(threw?.code === 'invalid_json', 'parseJSON failure code');
    ok(P.Keys.set('abc').includes('sk-ant-'), 'reject key without prefix');
    ok(P.Keys.set('sk-ant-has space ' + 'x'.repeat(30)).includes('空白'), 'reject key with spaces');
    ok(P.Keys.set('  ' + VALID_KEY + '\n') === '' && P.Keys.get() === VALID_KEY, 'accept and trim valid key');
    ok(P.Keys.mask().endsWith('xxxx') && !P.Keys.mask().includes('x'.repeat(20)), 'masked key display');
    ok(P.Keys.model() === 'claude-opus-5-6', 'default model');
    P.Keys.setModel('not-a-model'); ok(P.Keys.model() === 'claude-opus-5-6', 'ignore unknown model');
  }

  /* 3. 從第一版進度移轉、只存本機 */
  {
    const v1 = { v: 1, updated: 5, xp: 100, words: { 'biz-0': { r: 1, iv: 2, ef: 2.5, due: '2026-12-25', lr: 1 }, 'biz-1': { r: 1, iv: 2, ef: 2.5, due: '2026-12-25', lr: 1 } }, lessons: { biz: [0] }, days: { '2026-12-23': 30 }, stars: ['biz-3'], settings: { goal: 50, engine: 'auto', rate: 1, sound: true, unlockAll: false }, stats: { qc: 5, qw: 1, ai: 0, sent: [] }, ui: { domain: 'biz' } };
    const env = makeEnv({ preset: v1 }); await sleep(40);
    const S = env.w.__app.S;
    ok(S.v === 2, 'migrated to v2');
    ok(S.words['biz-0'].lr && S.xp === 100 && S.settings.goal === 50 && S.stars[0] === 'biz-3', 'v1 data kept');
    await goto(env, 'stats'); click(env.w, $(env.d, '[data-act=toggle][data-k=sound]')); await sleep(5);
    ok(JSON.parse(env.w.localStorage.getItem('prolingo.v1')).v === 2, 'v2 state saved to localStorage');
  }

  /* 4. 主流程 */
  const env = makeEnv();
  const { w, d, calls } = env;
  w.addEventListener('error', e => { console.log('PAGE ERROR', e.message); fails++; });
  await sleep(60);
  ok(d.body.dataset.ai === 'on', 'AI on with key');
  ok(d.body.classList.contains('mic'), 'mic available via SpeechRecognition');
  ok($(d, '.readout') && $(d, '.plan'), 'home renders readout + plan');
  ok($$(d, '.strip').length === 10, '10 domain strips');
  ok(calls.sdkLoads === 0, 'SDK not loaded until AI is used');
  for (const r of ['learn', 'review', 'practice', 'listen', 'rw', 'grammar', 'coach', 'words', 'stats', 'home']) {
    await goto(env, r);
    ok($(d, '#view').innerHTML.length > 500, 'route renders: ' + r);
  }
  // 課程
  click(w, $(d, '[data-act=lesson][data-d=biz][data-k="0"]'), 'lesson btn'); await sleep(20);
  ok(w.location.hash === '#learn' && $(d, '.player'), 'lesson player');
  const L0 = w.__app.D.find(x => x.id === 'biz').lessons[0];
  for (let i = 0; i < L0.ids.length; i++) { click(w, $(d, '[data-act=next]')); await sleep(3); }
  let guard = 0, first = true;
  while (!w.__app.RUN.fin && guard++ < 60) {
    const RUN = w.__app.RUN, q = RUN.steps[RUN.i].q, word = w.__app.BY[q.id];
    if (q.tp === 'spell') { $(d, '#spell').value = first ? 'zzz' : word.w; submit(w, $(d, '[data-form=spell]')); }
    else { click(w, $$(d, '[data-act=ans]')[q.opts.findIndex(o => (o.id === q.id) !== first)]); }
    first = false; await sleep(3);
    ok($(d, '.fb'), 'feedback'); click(w, $(d, '[data-act=next]')); await sleep(3);
  }
  ok(w.__app.RUN.fin && w.__app.S.lessons2.biz.includes(0), 'lesson done');
  click(w, $(d, '[data-act=quit]')); await sleep(10);
  ok(!$(d, '[data-act=lesson][data-d=biz][data-k="1"]').disabled, 'lesson 2 unlocked');
  // 程度檢定
  await goto(env, 'home');
  click(w, $(d, '[data-act=leveltest]')); await sleep(10);
  ok(w.__app.RUN.kind === 'leveltest' && w.__app.RUN.steps.length === 32, 'level test 32 questions');
  guard = 0;
  while (!w.__app.RUN.fin && guard++ < 40) {
    const R = w.__app.RUN, q = R.steps[R.i].q, right = q.band <= 2;
    if (q.tp === 'gmc') key(w, String((right ? q.g.a : (q.g.a + 1) % q.g.opts.length) + 1));
    else { const idx = q.opts.findIndex(o => (o.id === q.id) === right); key(w, String(idx + 1)); }
    await sleep(2); key(w, 'Enter'); await sleep(2);
  }
  ok(w.__app.RUN.cefr === 'B1', 'level estimate B1, got ' + w.__app.RUN.cefr);
  click(w, $(d, '[data-act=quit]')); await sleep(5);
  // 複習
  Object.values(w.__app.S.words).forEach(s => { if (s.lr) s.due = '2000-01-01'; });
  await goto(env, 'review');
  click(w, $(d, '[data-act=start-review]')); await sleep(5);
  guard = 0;
  while (w.__app.RUN.i < w.__app.RUN.queue.length && guard++ < 80) { key(w, ' '); await sleep(2); click(w, $(d, '[data-act=grade][data-q="2"]')); await sleep(2); }
  ok($(d, 'h1').textContent.includes('完成'), 'review done');
  click(w, $(d, '[data-act=quit]')); await sleep(5);
  // 練習場
  await goto(env, 'practice');
  for (const m of ['flash', 'sprint', 'spell', 'listen', 'match']) {
    click(w, $(d, `[data-act=practice-mode][data-m=${m}]`), m); await sleep(30);
    ok(w.__app.RUN && w.__app.RUN.m === m, 'practice mode ' + m);
    click(w, $(d, '[data-act=quit]')); await sleep(5);
  }
  // 發音評分（Web Speech）+ AI 建議
  click(w, $(d, '[data-act=practice-mode][data-m=pron]')); await sleep(5);
  { const wd = w.__app.BY[w.__app.RUN.ids[0]];
    click(w, $(d, '[data-act=pron-mic]')); await sleep(5);
    ok(calls.recs.length === 1 && calls.recs[0].lang === 'en-US' && calls.recs[0].interimResults === true, 'speech recognition started in en-US');
    await env.say(wd.ex.split(' ').slice(0, -2).join(' ')); await sleep(5);
    ok(w.__app.RUN.score > 0 && w.__app.RUN.score < 100, 'pron partial score ' + w.__app.RUN.score);
    click(w, $(d, '[data-act=pron-ai]')); await sleep(30);
    ok($(d, '.fbx')?.textContent.includes('咬舌'), 'pron AI tips shown');
    ok(calls.sdkLoads === 1 && calls.clients[0].apiKey === VALID_KEY && calls.clients[0].dangerouslyAllowBrowser === true, 'SDK client created with user key');
    const b = calls.sample[0].body;
    ok(b.model === 'claude-opus-5-6' && b.max_tokens === 16000 && b.output_config.effort === 'medium', 'request model / max_tokens / effort');
    ok(calls.sample[0].kind === 'beta' && b.betas.includes('server-side-fallback-2026-07-01') && b.fallbacks === 'default', 'refusal fallback enabled');
    ok(typeof b.system === 'string' && b.system.includes('JSON') && !('thinking' in b) && !('temperature' in b), 'system prompt set, no unsupported params');
    click(w, $(d, '[data-act=pron-next]')); await sleep(5);
    ok(w.__app.S.pron.length === 1, 'pron score saved'); }
  click(w, $(d, '[data-act=quit]')); await sleep(5);
  // 聽力（瀏覽器多人語音）
  await goto(env, 'listen');
  click(w, $(d, '[data-act=open-listen]')); await sleep(5);
  const LP = w.__app.PBY[w.__app.RUN.id];
  ok($(d, '#trans').classList.contains('hide'), 'transcript hidden first');
  const u0 = calls.utter.length;
  click(w, $(d, '[data-act=lis-play]')); await sleep(30);
  const texts = new Set(LP.lines.map(l => Array.isArray(l) ? l[1] : l.text));
  const lines = calls.utter.slice(u0).filter(u => texts.has(u.text)); /* 排除先前練習延遲播放的單字 */
  ok(lines.length === LP.lines.length, 'all lines spoken with browser voice: ' + lines.length + '/' + LP.lines.length + ' ' + lines.map(u => u.text.slice(0, 15)).join('|'));
  ok(new Set(lines.map(u => u.pitch)).size >= 2, 'different pitch per speaker');
  ok(w.__app.RUN.line === -1, 'line highlight reset after playback');
  LP.questions.forEach((q, j) => click(w, $(d, `[data-act=lis-ans][data-q="${j}"][data-i="${q.a}"]`)));
  await sleep(3); click(w, $(d, '[data-act=lis-submit]')); await sleep(5);
  ok(w.__app.S.lis[LP.id].best === 100, 'listening score saved');
  click(w, $(d, '[data-act=quit]')); await sleep(5);
  // 閱讀
  await goto(env, 'rw');
  click(w, $(d, '[data-act=open-read]')); await sleep(5);
  const RP = w.__app.PBY[w.__app.RUN.id];
  ok($$(d, 'mark.gl').length >= 2, 'glossary highlighted');
  RP.questions.forEach((q, j) => click(w, $(d, `[data-act=rd-ans][data-q="${j}"][data-i="${q.a}"]`)));
  await sleep(3); click(w, $(d, '[data-act=rd-submit]')); await sleep(5);
  ok(w.__app.S.rd[RP.id].best === 100, 'reading 100');
  click(w, $(d, '[data-act=quit]')); await sleep(5);
  // 寫作（AI 批改）
  click(w, $(d, '[data-act=rw-tab][data-t=write]')); await sleep(3);
  click(w, $(d, '[data-act=open-write]')); await sleep(5);
  const WP = w.__app.PBY[w.__app.RUN.id];
  const ta = $(d, '#wr-in'); ta.value = 'Hi Lisa, I am writing to tell you that we will ship the units next Monday. '.repeat(4);
  ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  click(w, $(d, '[data-act=wr-grade]')); await sleep(30);
  ok($(d, '.scorebig')?.textContent.includes('76'), 'writing graded');
  ok(w.__app.S.wr[WP.id].best === 76, 'writing score saved');
  click(w, $(d, '[data-act=quit]')); await sleep(5);
  // 文法
  await goto(env, 'grammar');
  click(w, $(d, '[data-act=open-unit][data-id=g07]')); await sleep(5);
  click(w, $(d, '[data-act=gu-start]')); await sleep(3);
  const U = w.__app.GBY.g07;
  guard = 0;
  while (w.__app.RUN.stage === 'ex' && guard++ < 20) {
    const R = w.__app.RUN, e = U.exercises[R.i];
    if (e.t === 'mc') click(w, $(d, `[data-act=gu-mc][data-i="${e.a}"]`));
    else if (e.t === 'fill') { $(d, '#gu-fill').value = e.a[0].toUpperCase(); submit(w, $(d, '[data-form=gu-fill]')); }
    else { const used = new Set(); for (const t of e.a.split(' ')) { const wi = e.words.findIndex((x, i) => x === t && !used.has(i)); used.add(wi); click(w, $(d, `[data-act=gu-pick][data-w="${wi}"]`)); await sleep(1); } click(w, $(d, '[data-act=gu-order]')); }
    await sleep(2); ok(w.__app.RUN.ans?.ok, 'grammar ex correct ' + R.i); key(w, 'Enter'); await sleep(2);
  }
  ok(w.__app.S.gram.g07.best === 100, 'grammar unit 100');
  click(w, $(d, '[data-act=quit]')); await sleep(5);
  // AI 教練：語音模式
  await goto(env, 'coach');
  click(w, $(d, '[data-act=coach-voice]')); await sleep(3);
  click(w, $(d, '[data-act=coach-level][data-l="4"]')); await sleep(3);
  click(w, $(d, '[data-act=coach-start]')); await sleep(30);
  ok(calls.tts.some(t => t.includes('Hello, thanks for meeting me')), 'AI reply spoken by browser voice');
  const chat1 = calls.sample[calls.sample.length - 1];
  ok(chat1.input[0].content.includes('C1') && chat1.body.output_config.effort === 'low', 'chat uses level C1 and low effort');
  click(w, $(d, '[data-act=chat-mic]')); await sleep(5);
  await env.say('We need escalate this issue.'); await sleep(40);
  const C = w.__app.COACH;
  ok(C.msgs.filter(m => m.who === 'me').length === 1 && C.msgs[1].voice, 'voice message auto-sent');
  ok(C.msgs[1].fb?.score === 6, 'feedback on voice message');
  const chat2 = calls.sample[calls.sample.length - 1].input;
  ok(chat2[0].role === 'user' && chat2[chat2.length - 1].role === 'user' && chat2.every((x, i) => i === 0 || x.role !== chat2[i - 1].role), 'chat turns alternate user/assistant');
  click(w, $(d, '[data-act=coach-end]')); await sleep(30);
  ok(C.summary?.overall === 7, 'summary');
  click(w, $(d, '[data-act=coach-tab][data-t=sent]')); await sleep(3);
  $(d, '#sent-in').value = 'We reach consensus.'; submit(w, $(d, '[data-form=sent]')); await sleep(30);
  ok($(d, '.scorebig')?.textContent.includes('8'), 'sentence graded');
  click(w, $(d, '[data-act=coach-tab][data-t=polish]')); await sleep(3);
  ok($(d, '#polish-in').getAttribute('placeholder').includes('Hi Daniel'), 'placeholder uses generic name');
  $(d, '#polish-in').value = '良率掉到 92%'; submit(w, $(d, '[data-form=polish]')); await sleep(30);
  ok($(d, '.result')?.textContent.includes('FT yield update'), 'polish');
  // 單字庫與解說快取
  await goto(env, 'words');
  ok($$(d, '#wtable tbody tr').length === 120, 'paginated 120 rows');
  const q = $(d, '#wq'); q.value = 'yield'; q.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(5);
  const n0 = calls.sample.length;
  click(w, $(d, '#wtable [data-act=explain]')); await sleep(30);
  ok($(d, '#modal').textContent.includes('常見搭配') && $(d, '#modal').innerHTML.includes('&lt;b&gt;'), 'explain modal escaped');
  key(w, 'Escape'); await sleep(3);
  click(w, $(d, '#wtable [data-act=explain]')); await sleep(30);
  ok(calls.sample.length === n0 + 1, 'explain result cached in memory');
  key(w, 'Escape'); await sleep(3);
  // 紀錄、AI 報告
  await goto(env, 'stats');
  ok($$(d, '.sk').length === 6, '6 skill bars');
  click(w, $(d, '[data-act=ai-report]')); await sleep(30);
  ok(w.__app.S.report && w.__app.S.report.plan.length === 7, 'AI report saved');
  const rp = calls.sample[calls.sample.length - 1].input[0].content;
  ok(rp.includes('"skills"') && rp.includes('Taiwanese professional') && !rp.includes('engineering manager'), 'report prompt generic');
  // AI 設定：顯示、換模型
  ok($(d, '#ai-settings') && $(d, '#ai-settings').textContent.includes('已設定') && !$(d, '#ai-settings').innerHTML.includes(VALID_KEY), 'settings show masked key only');
  ok(!$(d, '[data-model=engine] option[value=claude]'), 'no claude voice option in standalone');
  change(w, $(d, '[data-model=ai-model]'), 'claude-haiku-5-5'); await sleep(3);
  click(w, $(d, '[data-act=ak-test]')); await sleep(30);
  ok($(d, '#ai-settings').textContent.includes('key 可以使用'), 'test connection succeeds');
  const hb = calls.sample[calls.sample.length - 1];
  ok(hb.body.model === 'claude-haiku-5-5' && hb.kind === 'messages' && !hb.body.betas && !hb.body.fallbacks, 'haiku request without fallback beta');
  // 備份、匯入、重設
  const snap = JSON.stringify(w.__app.S);
  click(w, $(d, '[data-act=import-open]')); await sleep(3);
  $(d, '#imp').value = snap; click(w, $(d, '[data-act=import-do]')); await sleep(5);
  ok(w.__app.S.gram.g07.best === 100, 'import keeps grammar');
  ok(!snap.includes('sk-ant-'), 'backup does not contain API key');
  click(w, $(d, '[data-act=reset-open]')); await sleep(3); click(w, $(d, '[data-act=reset-do]')); await sleep(5);
  ok(Object.keys(w.__app.S.words).length === 0, 'reset clears progress');
  ok(w.localStorage.getItem('prolingo.apikey') === VALID_KEY, 'reset keeps API key');

  /* 5. 沒有 key：AI 隱藏、不出錯；在設定頁貼上 key 後即可使用 */
  {
    const e = makeEnv({ key: false }); const errs = []; e.w.addEventListener('error', x => errs.push(x.message)); await sleep(40);
    ok(e.d.body.dataset.ai === 'off', 'AI off without key');
    await goto(e, 'coach');
    ok($(e.d, '.warn.ai-off').textContent.includes('API key') && $(e.d, '[data-act=goto-ai-settings]'), 'coach shows key notice with link');
    await goto(e, 'words');
    click(e.w, $(e.d, '#wtable [data-act=explain]')); await sleep(20);
    ok($(e.d, '#modal').textContent.includes('API key'), 'explain shows key notice');
    key(e.w, 'Escape'); await sleep(3);
    ok(e.calls.sdkLoads === 0 && e.calls.sample.length === 0, 'no SDK load or request without key');
    await goto(e, 'coach');
    click(e.w, $(e.d, '[data-act=goto-ai-settings]')); await sleep(80);
    ok(e.w.location.hash === '#stats' && $(e.d, '#ai-settings').textContent.includes('尚未設定'), 'link goes to AI settings');
    $(e.d, '#ak-in').value = 'abc'; click(e.w, $(e.d, '[data-act=ak-save]')); await sleep(10);
    ok($(e.d, '#ai-settings .warn')?.textContent.includes('sk-ant-'), 'invalid key rejected');
    $(e.d, '#ak-in').value = VALID_KEY; click(e.w, $(e.d, '[data-act=ak-save]')); await sleep(20);
    ok(e.d.body.dataset.ai === 'on' && e.w.localStorage.getItem('prolingo.apikey') === VALID_KEY, 'key saved, AI on');
    ok(!$(e.d, '#ak-in').value, 'key input cleared after save');
    click(e.w, $(e.d, '[data-act=ak-clear]')); await sleep(20);
    ok(e.d.body.dataset.ai === 'off' && !e.w.localStorage.getItem('prolingo.apikey'), 'key cleared, AI off');
    ok(errs.length === 0, 'no page errors without key: ' + errs.join('; '));
  }

  /* 6. API 錯誤處理 */
  for (const [mode, text, label] of [['badkey', 'API key 無效', 'bad key 401'], ['network', '連不到 Anthropic', 'network error'], ['billing', '額度不足', 'billing 400'], ['refusal', '無法回應', 'refusal stop reason']]) {
    const e = makeEnv({ aiMode: mode }); await sleep(30); await openWriting(e);
    click(e.w, $(e.d, '[data-act=wr-grade]')); await sleep(30);
    ok($(e.d, '.warn')?.textContent.includes(text), label + ' message: ' + ($(e.d, '.warn')?.textContent || '').slice(0, 60));
    ok(e.d.body.dataset.ai === 'on', label + ' keeps AI available for retry');
  }
  { const e = makeEnv({ aiMode: 'fenced' }); await sleep(30); await openWriting(e);
    click(e.w, $(e.d, '[data-act=wr-grade]')); await sleep(30);
    ok($(e.d, '.scorebig')?.textContent.includes('76'), 'fenced JSON reply parsed'); }
  { const e = makeEnv({ aiMode: 'slow' }); await sleep(30); await goto(e, 'coach');
    click(e.w, $(e.d, '[data-act=coach-start]')); await sleep(20);
    click(e.w, $(e.d, '[data-act=coach-stop]')); await sleep(40);
    ok(!e.w.__app.COACH.busy && !e.w.__app.COACH.msgs.some(m => m.who === 'sys' && !m.text.includes('停止')), 'stop cancels request quietly'); }

  /* 7. 不支援語音辨識的瀏覽器（例如 Firefox） */
  { const e = makeEnv({ sr: false }); await sleep(40);
    ok(!e.d.body.classList.contains('mic'), 'mic hidden without SpeechRecognition');
    await goto(e, 'practice');
    ok($(e.d, '.note.mic-off').textContent.includes('Chrome'), 'mic-off note explains browsers');
    await goto(e, 'listen'); click(e.w, $(e.d, '[data-act=open-listen]')); await sleep(3); click(e.w, $(e.d, '[data-act=lis-play]')); await sleep(20);
    ok(e.calls.tts.length > 3, 'listening still works'); }

  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
