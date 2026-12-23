/* 專業英文訓練所 — 獨立版平台層（GitHub Pages / 任何靜態主機）
 *
 * 這個 App 原本跑在 claude.ai 的頁面裡，透過 window.claude.use(name) 取得 AI、語音、雲端儲存。
 * 獨立版用這個檔案提供同樣的介面，讓其他程式碼不必改：
 *   sample     → 用使用者自己的 Anthropic API key 呼叫 Claude（官方 SDK，打包在 vendor/）
 *   dictation  → 瀏覽器內建的 Web Speech API（Chrome、Edge、Safari）；不支援時回傳 null，改用打字
 *   tts        → null，改用瀏覽器內建語音（speechSynthesis）
 *   db / user  → null，進度只存在這個瀏覽器的 localStorage
 *
 * API key 只存在這個瀏覽器的 localStorage，直接送到 api.anthropic.com，不經過任何其他伺服器。
 */
(function () {
  'use strict';

  const KEY_STORE = 'prolingo.apikey';
  const MODEL_STORE = 'prolingo.model';
  const SDK_URL = './vendor/anthropic-sdk.js';
  const MAX_TOKENS = 16000;
  const TIMEOUT_MS = 120000;

  /* 可選模型：fallback=true 代表遇到安全機制拒答時，由伺服器自動改用其他模型回答 */
  const MODELS = [
    { id: 'claude-opus-5-6', name: 'Claude Opus 5.6（品質最好，預設）', fallback: true },
    { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6（費用約 Opus 的一半）', fallback: true },
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5（最便宜、最快）', fallback: false }
  ];
  const DEFAULT_MODEL = MODELS[0].id;
  const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

  const SYSTEM = 'You are the AI tutor inside an English-learning web app for Taiwanese professionals. ' +
    'Follow the instructions in the user messages exactly. Respond with exactly one JSON object and nothing else: ' +
    'no markdown code fences, no text before or after the JSON.';

  /* ---------- 本機儲存 ---------- */
  const store = {
    get(k) { try { return window.localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { window.localStorage.removeItem(k); } catch (e) { /* 無法存取 localStorage 時略過 */ } }
  };

  const Keys = {
    get() { return store.get(KEY_STORE).trim(); },
    has() { return !!this.get(); },
    /* 回傳錯誤訊息字串；成功時回傳空字串 */
    set(raw) {
      const v = String(raw || '').trim();
      if (!v) return '請先貼上 API key。';
      if (/\s/.test(v)) return 'API key 中間不能有空白或換行，請重新複製。';
      if (!/^sk-ant-/.test(v)) return 'Anthropic 的 API key 以「sk-ant-」開頭，請確認貼上的是正確的 key。';
      if (v.length < 30 || v.length > 400) return 'API key 長度不對，請重新複製完整的 key。';
      if (!store.set(KEY_STORE, v)) return '這個瀏覽器不允許儲存資料（可能是無痕模式或已封鎖網站資料），無法保存 key。';
      Client.reset();
      return '';
    },
    clear() { store.del(KEY_STORE); Client.reset(); },
    /* 畫面上只顯示前後幾碼 */
    mask() { const k = this.get(); return k ? k.slice(0, 10) + '…' + k.slice(-4) : ''; },
    model() { const m = store.get(MODEL_STORE); return MODELS.some(x => x.id === m) ? m : DEFAULT_MODEL; },
    setModel(id) { if (MODELS.some(x => x.id === id)) store.set(MODEL_STORE, id); }
  };

  /* ---------- SDK 載入與用戶端 ---------- */
  let sdkPromise = null;
  function loadSDK() {
    if (typeof window.__loadAnthropicSDK === 'function') return window.__loadAnthropicSDK(); /* 測試用 */
    if (!sdkPromise) {
      sdkPromise = import(SDK_URL).catch(e => { sdkPromise = null; throw { code: 'sdk_load', cause: e }; });
    }
    return sdkPromise;
  }

  const Client = {
    inst: null, key: '',
    reset() { this.inst = null; this.key = ''; },
    async get() {
      const key = Keys.get();
      if (!key) throw { code: 'no_key' };
      if (this.inst && this.key === key) return { client: this.inst, sdk: this.sdk };
      const sdk = await loadSDK();
      const Anthropic = sdk.default || sdk.Anthropic;
      this.sdk = sdk;
      this.inst = new Anthropic({
        apiKey: key,
        dangerouslyAllowBrowser: true, /* 使用者自己的 key、自己的瀏覽器，見 README 的風險說明 */
        maxRetries: 2,
        timeout: TIMEOUT_MS
      });
      this.key = key;
      return { client: this.inst, sdk };
    }
  };

  /* ---------- 請求內容 ---------- */
  /* 把 App 的輸入（一段文字，或 {role, content} 陣列）轉成 Messages API 需要的格式：
     第一則與最後一則都是 user，user/assistant 交替，相鄰同角色合併。 */
  function toMessages(input) {
    const raw = Array.isArray(input)
      ? input.map(t => ({ role: t && t.role === 'assistant' ? 'assistant' : 'user', content: String((t && t.content) ?? '') }))
      : [{ role: 'user', content: String(input ?? '') }];
    const out = [];
    for (const m of raw) {
      if (!m.content.trim()) continue;
      const last = out[out.length - 1];
      if (last && last.role === m.role) last.content += '\n\n' + m.content;
      else out.push({ role: m.role, content: m.content });
    }
    if (!out.length) throw { code: 'empty_input' };
    if (out[0].role !== 'user') out.unshift({ role: 'user', content: '(conversation continues)' });
    if (out[out.length - 1].role !== 'user') out.push({ role: 'user', content: 'Continue. Reply with the JSON object only.' });
    return out;
  }

  /* 從模型回覆中取出 JSON 物件；容忍 ```json 圍欄或前後多餘文字 */
  function parseJSON(text) {
    let t = String(text || '').trim();
    const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) t = fence[1].trim();
    try { const v = JSON.parse(t); if (v && typeof v === 'object') return v; } catch (e) { /* 改用下面的方式 */ }
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try { const v = JSON.parse(t.slice(a, b + 1)); if (v && typeof v === 'object') return v; } catch (e) { /* 格式不完整 */ }
    }
    throw { code: 'invalid_json' };
  }

  /* SDK 錯誤 → App 錯誤代碼（訊息文字在 core.js 的 AI_ERR） */
  function mapError(e, sdk, signal) {
    if (e && typeof e === 'object' && typeof e.code === 'string' && !('status' in e) && !(e instanceof Error)) return e;
    if (signal && signal.aborted) return { code: 'cancelled' };
    const is = name => !!(sdk && typeof sdk[name] === 'function' && e instanceof sdk[name]);
    if (is('APIUserAbortError') || (e && e.name === 'AbortError')) return { code: 'cancelled' };
    if (is('APIConnectionTimeoutError')) return { code: 'timeout' };
    if (is('APIConnectionError')) return { code: 'network' };
    const status = Number(e && e.status) || 0;
    const msg = String((e && (e.error?.error?.message || e.message)) || '').toLowerCase();
    if (status === 401) return { code: 'bad_key' };
    if (status === 403) return { code: 'no_permission' };
    if (status === 404) return { code: 'model_unavailable' };
    if (status === 402 || msg.includes('credit balance') || msg.includes('billing')) return { code: 'billing' };
    if (status === 413 || msg.includes('prompt is too long') || msg.includes('too large')) return { code: 'prompt_too_large' };
    if (status === 429) return { code: 'rate_limited' };
    if (status === 400) return { code: 'bad_request' };
    if (status >= 500) return { code: 'upstream_error' };
    return { code: 'upstream_error' };
  }

  /* 結果快取（例如單字解說），只存在記憶體，重新整理頁面即清除 */
  const cache = new Map();
  function cacheKey(model, input) { return model + '\u0000' + (typeof input === 'string' ? input : JSON.stringify(input)); }

  async function sampleJSON(input, opts) {
    opts = opts || {};
    const signal = opts.signal;
    if (signal && signal.aborted) throw { code: 'cancelled' };
    const model = Keys.model();
    const ttl = opts.cache && typeof opts.cache === 'object' ? Number(opts.cache.gcTime) || 0 : 0;
    const ck = ttl ? cacheKey(model, input) : '';
    if (ck) {
      const hit = cache.get(ck);
      if (hit && hit.exp > Date.now()) return hit.value;
    }
    const messages = toMessages(input);
    let sdk = null;
    try {
      const c = await Client.get();
      sdk = c.sdk;
      const info = MODELS.find(m => m.id === model) || MODELS[0];
      /* 對話用 low（回得快），批改、報告等用 medium */
      const effort = opts.effort || (Array.isArray(input) ? 'low' : 'medium');
      const body = { model, max_tokens: MAX_TOKENS, system: SYSTEM, messages, output_config: { effort } };
      if (info.fallback) { body.betas = [FALLBACK_BETA]; body.fallbacks = 'default'; }
      const res = await (info.fallback ? c.client.beta.messages.create(body, { signal }) : c.client.messages.create(body, { signal }));
      if (res && res.stop_reason === 'refusal') throw { code: 'refused' };
      const text = (Array.isArray(res && res.content) ? res.content : [])
        .filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('').trim();
      if (!text) throw { code: res && res.stop_reason === 'max_tokens' ? 'invalid_json' : 'empty_completion' };
      const value = parseJSON(text);
      if (ck) {
        cache.set(ck, { value, exp: Date.now() + ttl });
        if (cache.size > 200) cache.delete(cache.keys().next().value);
      }
      return value;
    } catch (e) {
      const m = mapError(e, sdk, signal);
      if (m.code === 'upstream_error' && e && !(e.status)) { try { console.warn('[AI]', e); } catch (x) { /* 無 console */ } }
      throw m;
    }
  }

  /* 驗證 key：送一個很小的請求 */
  async function testKey() {
    const r = await sampleJSON('Reply with this JSON object exactly: {"ok": true}', { effort: 'low' });
    if (!r || r.ok !== true) throw { code: 'invalid_json' };
    return true;
  }

  /* ---------- 語音輸入（Web Speech API） ---------- */
  function makeDictation() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (typeof SR !== 'function') return null;
    const fin = [], par = [], st = [];
    const emit = (list, v) => list.forEach(f => { try { f(v); } catch (e) { /* 單一監聽器出錯不影響其他 */ } });
    let rec = null, state = 'idle';
    const setState = (s, reason) => { state = s; emit(st, { state: s, reason }); };
    return {
      onFinal(f) { fin.push(f); }, onPartial(f) { par.push(f); }, onState(f) { st.push(f); },
      start() {
        return new Promise((resolve, reject) => {
          if (rec) { try { rec.abort(); } catch (e) { /* 已結束 */ } rec = null; }
          let r;
          try { r = new SR(); } catch (e) { reject({ code: 'unavailable' }); return; }
          rec = r;
          r.lang = 'en-US'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
          let finalText = '', started = false, error = '';
          r.onstart = () => { started = true; setState('listening'); resolve(); };
          r.onresult = ev => {
            let interim = '';
            for (let i = ev.resultIndex || 0; i < ev.results.length; i++) {
              const res = ev.results[i];
              if (res.isFinal) finalText += res[0].transcript; else interim += res[0].transcript;
            }
            if (interim) emit(par, { text: (finalText + interim).trim() });
          };
          r.onerror = ev => {
            error = (ev && ev.error) || 'error';
            if (!started) {
              const code = error === 'not-allowed' || error === 'service-not-allowed' ? 'not_granted' : error === 'aborted' ? 'dismissed' : 'error';
              reject({ code });
            }
          };
          r.onend = () => {
            if (rec === r) rec = null;
            const t = finalText.trim();
            if (t) emit(fin, { text: t });
            if (started) setState('idle', error ? 'error' : 'stopped');
            else reject({ code: error ? 'error' : 'dismissed' });
          };
          try { r.start(); } catch (e) { rec = null; reject({ code: 'error' }); }
        });
      },
      stop() { try { rec && rec.stop(); } catch (e) { /* 已結束 */ } return Promise.resolve(); },
      get state() { return state; }
    };
  }

  /* ---------- 對外介面 ---------- */
  let dictation;
  async function use(name) {
    if (name === 'sample') {
      if (!Keys.has()) return null; /* 沒有 key：AI 功能隱藏，其餘功能正常 */
      const fn = async () => { throw { code: 'unsupported' }; };
      fn.json = sampleJSON;
      return fn;
    }
    if (name === 'dictation') { if (dictation === undefined) dictation = makeDictation(); return dictation; }
    return null; /* tts、db、user、ui：獨立版不提供 */
  }

  window.STANDALONE = true;
  window.Platform = { MODELS, DEFAULT_MODEL, Keys, testKey, toMessages, parseJSON, mapError, sampleJSON, makeDictation };
  window.claude = { use };
})();
