#!/usr/bin/env python3
"""把 content/*.json（可編輯的原始內容）轉成網頁載入用的 data/*.js。

用法：
  python3 scripts/build-data.py          # 重新產生 data/*.js
  python3 scripts/build-data.py --check  # 只檢查 data/*.js 是否與 content/ 一致（CI 用）
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
OUT = ROOT / "data"
DOMAINS = ["biz", "comm", "net", "ta", "semi", "sw", "pm", "fin", "med", "travel"]


def dump(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def render(name: str) -> str:
    data = json.loads((CONTENT / f"{name}.json").read_text(encoding="utf-8"))
    if name == "grammar":
        return f"window.GRAMMAR={dump(data)};\n"
    if data.get("id") != name:
        raise SystemExit(f"content/{name}.json 的 id 是 {data.get('id')!r}，應為 {name!r}")
    return f'window.DATA=window.DATA||{{}};window.DATA["{name}"]={dump(data)};\n'


def main() -> int:
    check = "--check" in sys.argv[1:]
    OUT.mkdir(exist_ok=True)
    bad = []
    for name in DOMAINS + ["grammar"]:
        text = render(name)
        target = OUT / f"{name}.js"
        if check:
            current = target.read_text(encoding="utf-8") if target.exists() else ""
            if current.rstrip("\n") != text.rstrip("\n"):
                bad.append(target.name)
        else:
            target.write_text(text, encoding="utf-8")
            print(f"寫入 data/{name}.js（{len(text):,} 字元）")
    if bad:
        print("以下檔案與 content/ 不一致，請執行 python3 scripts/build-data.py：", ", ".join(bad))
        return 1
    if check:
        print("data/*.js 與 content/ 一致")
    return 0


if __name__ == "__main__":
    sys.exit(main())
