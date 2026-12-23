#!/usr/bin/env python3
"""驗證全部內容檔（10 個專業 + 文法）。用法：python3 scripts/validate_all.py"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOMAINS = ["biz", "comm", "net", "ta", "semi", "sw", "pm", "fin", "med", "travel"]


def run(args):
    r = subprocess.run([sys.executable, *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    out = (r.stdout + r.stderr).strip()
    return r.returncode == 0 and out.endswith("OK"), out


def main() -> int:
    bad = 0
    for d in DOMAINS:
        good, out = run(["scripts/validate_domain.py", f"content/{d}.json"])
        print(f"{d:7s} {'OK' if good else 'FAIL'}")
        if not good:
            bad += 1
            print(out)
    good, out = run(["scripts/validate_grammar.py", "content/grammar.json", "32"])
    print(f"grammar {'OK' if good else 'FAIL'}")
    if not good:
        bad += 1
        print(out)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
