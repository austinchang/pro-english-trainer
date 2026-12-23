// 平台層 × 真正的 Anthropic SDK（vendor/anthropic-sdk.js）整合測試
// 不連網：以假的 fetch 檢查送出的 HTTP 請求，並模擬 Anthropic 各種錯誤回應。
// 執行：npm test（或 node tests/sdk.test.mjs）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SDK = pathToFileURL(path.join(ROOT, 'vendor', 'anthropic-sdk.js')).href;
const KEY = 'sk-ant-api03-' + 'y'.repeat(40);

let passes = 0, fails = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };

/* 在 Node 主環境模擬瀏覽器的 window 與 localStorage，再執行 platform.js */
const mem = new Map();
globalThis.window = {
  localStorage: { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) },
  __loadAnthropicSDK: () => import(SDK)
};
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'platform.js'), 'utf8'), { filename: 'platform.js' });
const P = globalThis.window.Platform;

let reqs = [];
let reply = null;
globalThis.fetch = async (url, init) => {
  const headers = Object.fromEntries(new Headers(init.headers));
  reqs.push({ url: String(url), headers, body: init.body ? JSON.parse(init.body) : null });
  return reply(init);
};
const json = (status, obj, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'retry-after-ms': '0', ...extra } });
const msg = (text, stop = 'end_turn') => json(200, { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text }], stop_reason: stop, usage: { input_tokens: 10, output_tokens: 5 } });
const err = (status, type, message) => json(status, { type: 'error', error: { type, message } });
async function code(fn) { try { await fn(); return 'ok'; } catch (e) { return e && e.code; } }

/* 沒有 key */
ok(await code(() => P.sampleJSON('hi')) === 'no_key', 'no key → no_key');
ok(reqs.length === 0, 'no request without key');
ok(P.Keys.set(KEY) === '', 'key saved');

/* 成功的請求 */
reply = () => msg('{"score": 9, "note": "好"}');
const r = await P.sampleJSON('Grade this. Return JSON.');
ok(r.score === 9 && r.note === '好', 'parsed JSON result');
const q = reqs[0];
ok(q.url === 'https://api.anthropic.com/v1/messages', 'endpoint ' + q.url);
ok(q.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'browser access header');
ok(q.headers['anthropic-beta'] === 'server-side-fallback-2026-07-01', 'fallback beta header');
ok(q.headers.authorization === 'Bearer ' + KEY || q.headers['x-api-key'] === KEY, 'credential header');
ok(!!q.headers['anthropic-version'], 'version header');
ok(q.body.model === 'claude-opus-5-6' && q.body.max_tokens === 16000 && q.body.fallbacks === 'default', 'body model / max_tokens / fallbacks');
ok(q.body.output_config?.effort === 'medium' && !('betas' in q.body), 'effort in body, betas only in header');
ok(q.body.messages.length === 1 && q.body.messages[0].role === 'user', 'single user message');

/* Haiku：不帶 fallback beta */
P.Keys.setModel('claude-haiku-5-5'); reqs = [];
await P.sampleJSON([{ role: 'user', content: 'a' }, { role: 'assistant', content: '{"x":1}' }, { role: 'user', content: 'b' }]);
ok(reqs[0].body.model === 'claude-haiku-5-5' && !reqs[0].headers['anthropic-beta'] && !('fallbacks' in reqs[0].body), 'haiku without fallback');
ok(reqs[0].body.output_config.effort === 'low' && reqs[0].body.messages.length === 3, 'chat turns with low effort');
P.Keys.setModel('claude-opus-5-6');

/* 回覆包在 ```json 裡 */
reply = () => msg('Sure:\n```json\n{"a": [1,2]}\n```');
ok((await P.sampleJSON('x')).a.length === 2, 'fenced JSON parsed');

/* 各種錯誤 */
reqs = []; reply = () => err(401, 'authentication_error', 'invalid x-api-key');
ok(await code(() => P.sampleJSON('x')) === 'bad_key', '401 → bad_key');
ok(reqs.length === 1, '401 not retried');
reqs = []; reply = () => err(429, 'rate_limit_error', 'rate limited');
ok(await code(() => P.sampleJSON('x')) === 'rate_limited', '429 → rate_limited');
ok(reqs.length === 3, '429 retried twice: ' + reqs.length);
reply = () => err(529, 'overloaded_error', 'Overloaded');
ok(await code(() => P.sampleJSON('x')) === 'upstream_error', '529 → upstream_error');
reply = () => err(400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API.');
ok(await code(() => P.sampleJSON('x')) === 'billing', 'credit balance → billing');
reply = () => err(400, 'invalid_request_error', 'prompt is too long: 2000000 tokens > 1000000 maximum');
ok(await code(() => P.sampleJSON('x')) === 'prompt_too_large', 'prompt too long');
reply = () => err(404, 'not_found_error', 'model: claude-opus-5-6');
ok(await code(() => P.sampleJSON('x')) === 'model_unavailable', '404 → model_unavailable');
reply = () => err(403, 'permission_error', 'no access');
ok(await code(() => P.sampleJSON('x')) === 'no_permission', '403 → no_permission');
reply = () => msg('', 'refusal');
ok(await code(() => P.sampleJSON('x')) === 'refused', 'refusal stop reason');
reply = () => msg('I cannot produce JSON here.');
ok(await code(() => P.sampleJSON('x')) === 'invalid_json', 'non-JSON reply');
reqs = []; reply = () => { throw new TypeError('Failed to fetch'); };
ok(await code(() => P.sampleJSON('x')) === 'network', 'fetch failure → network');
reply = init => new Promise((resolve, reject) => {
  init.signal?.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); });
});
const ctl = new AbortController();
const pending = code(() => P.sampleJSON('x', { signal: ctl.signal }));
setTimeout(() => ctl.abort(), 30);
ok(await pending === 'cancelled', 'abort → cancelled');

/* testKey */
reply = () => msg('{"ok": true}');
ok(await code(() => P.testKey()) === 'ok', 'testKey succeeds');

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
