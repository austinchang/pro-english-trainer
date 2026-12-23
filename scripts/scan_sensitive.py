#!/usr/bin/env python3
"""公開前檢查：找出可能不該公開的內容（金鑰、密碼、Email、自訂的人名或公司名）。

用法：
  python3 scripts/scan_sensitive.py                         # 只檢查內建規則
  python3 scripts/scan_sensitive.py --deny "名稱一,名稱二"     # 另外檢查你指定的字（不分大小寫、整個字比對）
  python3 scripts/scan_sensitive.py --deny-file ~/deny.txt   # 從 repo 以外的檔案讀取（一行一個）

自訂名單請放在 repo 以外，不要提交，否則名單本身就會被公開。
有找到任何項目時結束碼為 1。
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", "node_modules"}
SKIP_FILES = {"package-lock.json", "vendor/anthropic-sdk.js", "vendor/anthropic-sdk.LICENSE", "scripts/scan_sensitive.py"}
TEXT_EXT = {".js", ".mjs", ".json", ".html", ".md", ".py", ".yml", ".yaml", ".txt", ".css", ""}

RULES = [
    ("Anthropic API key", re.compile(r"sk-ant-[A-Za-z0-9_\-]{20,}")),
    ("OpenAI 類 API key", re.compile(r"\bsk-[A-Za-z0-9]{32,}\b")),
    ("GitHub token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}\b")),
    ("AWS access key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("Google API key", re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b")),
    ("Slack token", re.compile(r"\bxox[abprs]-[A-Za-z0-9\-]{10,}")),
    ("私鑰", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("密碼設定", re.compile(r"(?i)\b(password|passwd|pwd|secret|token)\s*[:=]\s*['\"][^'\"\s]{6,}['\"]")),
    ("Email", re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")),
]
EMAIL_OK = re.compile(r"@(example\.(com|org|net)|users\.noreply\.github\.com)$", re.I)


def files():
    try:
        out = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
        paths = [ROOT / p for p in out.splitlines() if p]
        if paths:
            return paths
    except (OSError, subprocess.CalledProcessError):
        pass
    return [p for p in ROOT.rglob("*") if p.is_file() and not (set(p.relative_to(ROOT).parts) & SKIP_DIRS)]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--deny", default="", help="逗號分隔的自訂敏感字")
    ap.add_argument("--deny-file", default="", help="自訂敏感字檔案（一行一個，放在 repo 以外）")
    a = ap.parse_args()
    terms = [t.strip() for t in a.deny.split(",") if t.strip()]
    if a.deny_file:
        terms += [t.strip() for t in Path(a.deny_file).expanduser().read_text(encoding="utf-8").splitlines() if t.strip() and not t.startswith("#")]
    rules = list(RULES)
    for t in terms:
        pat = re.escape(t)
        rules.append((f"自訂：{t}", re.compile(rf"(?i)(?<![A-Za-z0-9]){pat}(?![A-Za-z0-9])")))

    hits = 0
    for p in files():
        rel = p.relative_to(ROOT).as_posix()
        if rel in SKIP_FILES or p.suffix.lower() not in TEXT_EXT or set(p.relative_to(ROOT).parts) & SKIP_DIRS:
            continue
        try:
            text = p.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for n, line in enumerate(text.splitlines(), 1):
            for name, rx in rules:
                for m in rx.finditer(line):
                    if name == "Email" and EMAIL_OK.search(m.group(0)):
                        continue
                    hits += 1
                    shown = m.group(0) if not name.endswith("key") and "token" not in name else m.group(0)[:12] + "…"
                    print(f"{rel}:{n}: [{name}] {shown}")
    print(f"\n檢查 {len(rules)} 條規則，找到 {hits} 處。" + ("" if hits else "沒有發現敏感內容。"))
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
