// 重新產生 vendor/anthropic-sdk.js：把官方 Anthropic TypeScript SDK 打包成單一瀏覽器 ES module。
// 用法：npm ci && npm run build:sdk
// 升級 SDK：改 package.json 的 @anthropic-ai/sdk 版本 → npm install → npm run build:sdk → npm test
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pkgDir = path.dirname(require.resolve('@anthropic-ai/sdk/package.json', { paths: [ROOT] }));
const version = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')).version;

const NAMES = ['default', 'Anthropic', 'APIError', 'APIConnectionError', 'APIConnectionTimeoutError', 'APIUserAbortError',
  'AuthenticationError', 'PermissionDeniedError', 'NotFoundError', 'RateLimitError', 'BadRequestError', 'OverloadedError',
  'InternalServerError', 'ContentTooLargeError', 'RequestTimeoutError', 'ServiceUnavailableError', 'GatewayTimeoutError', 'PaymentRequiredError'];

await build({
  stdin: { contents: `export { ${NAMES.join(', ')} } from '@anthropic-ai/sdk';\n`, resolveDir: ROOT, sourcefile: 'sdk-entry.mjs', loader: 'js' },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  legalComments: 'eof',
  outfile: path.join(ROOT, 'vendor', 'anthropic-sdk.js'),
  logLevel: 'info'
});
fs.copyFileSync(path.join(pkgDir, 'LICENSE'), path.join(ROOT, 'vendor', 'anthropic-sdk.LICENSE'));
fs.writeFileSync(path.join(ROOT, 'vendor', 'VERSION'), `@anthropic-ai/sdk ${version}\n`);
console.log(`vendor/anthropic-sdk.js ← @anthropic-ai/sdk ${version}`);
