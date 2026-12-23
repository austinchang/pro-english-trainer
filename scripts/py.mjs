// 跨平台執行 Python 腳本：依序嘗試 python3、python、py（Windows 啟動器）。
// 用法：node scripts/py.mjs scripts/build-data.py --check
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
if (!args.length) { console.error('用法：node scripts/py.mjs <script.py> [參數…]'); process.exit(2); }
for (const cmd of ['python3', 'python', 'py']) {
  const probe = spawnSync(cmd, ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)'], { stdio: 'ignore', shell: false });
  if (probe.error || probe.status !== 0) continue;
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: false, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' } });
  process.exit(r.status ?? 1);
}
console.error('找不到 Python 3.8 以上版本，請先安裝 Python（https://www.python.org/downloads/），並勾選「Add python.exe to PATH」。');
process.exit(1);
