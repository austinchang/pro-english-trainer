# 部署到 GitHub Pages：實跑清單、驗證與回復

這份文件給要把專案放上 GitHub 並用 GitHub Pages 公開的人。指令以 **Windows PowerShell** 為主，macOS／Linux 的差異寫在旁邊。

整體流程：

```mermaid
flowchart LR
  A[解壓 zip] --> B[npm ci<br/>npm run check]
  B --> C[設定 Git 身分<br/>用 noreply Email]
  C --> D[自訂名單掃描]
  D --> E[git commit]
  E --> F[gh repo create --public --push]
  F --> G[開啟 Pages<br/>開啟私下漏洞回報]
  G --> H[等建置完成]
  H --> I[瀏覽器實測]
```

## 0. 事前準備（只需一次）

| 工具 | 安裝 | 確認指令 |
|---|---|---|
| Git | `winget install Git.Git` | `git --version` |
| GitHub CLI | `winget install GitHub.cli` | `gh --version` |
| Node.js 20 以上 | `winget install OpenJS.NodeJS.LTS` | `node -v` |
| Python 3.10 以上 | `winget install Python.Python.3.12` | `python --version` |

登入 GitHub CLI（瀏覽器登入，需要 `repo` 權限）：

```powershell
gh auth login --hostname github.com --git-protocol https --web
gh auth status
```

## 1. 解壓並自我檢查

```powershell
$Owner = "austinchang"              # 你的 GitHub 帳號
$Repo  = "pro-english-trainer"
Expand-Archive .\pro-english-trainer.zip -DestinationPath C:\src -Force
Set-Location C:\src\pro-english-trainer
npm ci
npm run check
```

`npm run check` 預期結果：

| 檢查 | 預期 |
|---|---|
| data/*.js 與 content/ 一致 | `data/*.js 與 content/ 一致` |
| 內容驗證 | 10 個領域與 grammar 全部 `OK` |
| 端對端測試 | `189 passed, 0 failed` |
| SDK 整合測試 | `29 passed, 0 failed` |
| 敏感內容掃描 | `沒有發現敏感內容。` |

任何一項失敗就先停下來，不要推送。

## 2. 設定這個 repo 的 Git 身分（避免公開個人 Email）

公開 repo 的每個 commit 都會顯示作者 Email。請用 GitHub 提供的 noreply 地址：

```powershell
git init -b main
$Id = gh api user --jq .id
git config user.name  "Austin Chang"
git config user.email "$Id+$Owner@users.noreply.github.com"
git config user.email      # 確認顯示 …@users.noreply.github.com
```

建議同時到 GitHub 網頁 **Settings → Emails** 勾選「Keep my email addresses private」與「Block command line pushes that expose my email」。

## 3. 用自己的名單再掃一次

內建規則會找金鑰、密碼與 Email。人名、公司名、產品代號請用 `--deny` 加上，**名單不要存進 repo**：

```powershell
node scripts/py.mjs scripts/scan_sensitive.py --deny "公司名,同事名,客戶名,產品代號"
# 或把名單放在 repo 以外：--deny-file "$HOME\deny.txt"
```

LICENSE、README、package.json 的作者名是刻意保留的；其他地方出現名單裡的字就要先處理。

## 4. 建立公開 repo 並推送

```powershell
git add -A
git status                          # 確認沒有 node_modules、.env、zip
git commit -m "Initial public release: Pro English Trainer v2"
gh repo create "$Owner/$Repo" --public --source . --remote origin --push `
  --description "Workplace English trainer for Taiwanese professionals: 4,000+ CEFR words, listening, reading, AI writing feedback, grammar, AI role-play." `
  --homepage "https://$Owner.github.io/$Repo/"
```

macOS／Linux：把行尾的反引號 `` ` `` 換成反斜線 `\`。

## 5. 開啟 GitHub Pages 與私下漏洞回報

```powershell
gh api -X POST "repos/$Owner/$Repo/pages" -f "source[branch]=main" -f "source[path]=/"
gh api -X PUT  "repos/$Owner/$Repo/private-vulnerability-reporting"
```

若第一行回 `409`，代表 Pages 已開啟，可略過。

## 6. 等建置完成

```powershell
do { Start-Sleep 10; $s = gh api "repos/$Owner/$Repo/pages/builds/latest" --jq .status; Write-Host $s } until ($s -in "built","errored")
gh api "repos/$Owner/$Repo/pages" --jq .html_url
gh run list --repo "$Owner/$Repo" --limit 3     # CI 應為 completed / success
```

`errored` 時看 `gh api "repos/$Owner/$Repo/pages/builds/latest" --jq .error.message`。

## 7. 上線後驗證

先用指令確認檔案都拿得到、型別正確：

```powershell
$Base = "https://$Owner.github.io/$Repo"
foreach ($p in "/", "/platform.js", "/vendor/anthropic-sdk.js", "/data/biz.js") {
  $r = Invoke-WebRequest "$Base$p" -Method Head -UseBasicParsing
  "{0,-28} {1} {2}" -f $p, $r.StatusCode, $r.Headers["Content-Type"]
}
```

四行都應是 `200`；`.js` 的 Content-Type 應為 `application/javascript` 或 `text/javascript`。

再用 Chrome 或 Edge 開啟網址，逐項檢查：

| # | 動作 | 預期 |
|---|---|---|
| 1 | 開啟首頁，按 F12 看 Console | 沒有紅色錯誤；右上角顯示「本機儲存」 |
| 2 | 學習路徑 → 上第一課 → 做完題目 | 第二課解鎖；重新整理後進度還在 |
| 3 | 聽力 → 任一篇 → 播放 | 聽到英文多人對話，逐字稿依序標示 |
| 4 | AI 教練（尚未設定 key） | 顯示「需要你自己的 Anthropic API key」與「前往 AI 設定」連結，沒有錯誤 |
| 5 | 紀錄 → AI 設定 → 貼上 key → 儲存 → 測試連線 | 顯示「key 可以使用，Claude 回覆正常。」，key 只顯示前後幾碼 |
| 6 | AI 教練 → 開始對話 → 回一句 | 收到回覆與分數；Console 的 Network 只有送往 `api.anthropic.com` 的請求 |
| 7 | 練習場 → 發音評分 → 開始念（允許麥克風） | 顯示逐字比對與分數 |
| 8 | 紀錄 → 複製進度備份 | 貼到記事本，內容不含 `sk-ant-` |
| 9 | 紀錄 → AI 設定 → 清除 key | AI 按鈕隱藏，狀態變「尚未設定」 |
| 10 | 用 Firefox 開啟 | 麥克風相關按鈕隱藏，其餘功能正常 |

## 8. 之後更新

```powershell
# 修改內容後
npm run build:data          # 有改 content/*.json 時
npm run check
git add -A
git commit -m "說明這次改了什麼"
git push
```

推送後 Pages 約 1 分鐘自動更新；瀏覽器若還是舊版，按 Ctrl+F5。

## 9. 回復（rollback）

| 情況 | 做法 |
|---|---|
| 新版有問題，要回到上一版 | `git revert --no-edit HEAD` → `git push`（保留歷史，最安全） |
| 先把網站下線，repo 保留公開 | `gh api -X DELETE "repos/$Owner/$Repo/pages"` |
| 把 repo 改回私人 | `gh repo edit "$Owner/$Repo" --visibility private --accept-visibility-change-consequences`（星號與追蹤者會被清除；公開期間別人建立的 fork 不會消失） |
| 不小心推送了金鑰或敏感資料 | **先到 Anthropic Console 或對應服務撤銷該金鑰**；改回私人只能阻止之後的瀏覽。要從歷史移除需用 `git filter-repo` 改寫後強制推送，並請 GitHub Support 清除快取 |
| 整個 repo 刪除（無法復原） | `gh auth refresh -h github.com -s delete_repo` → `gh repo delete "$Owner/$Repo" --yes` |

## 10. 使用者的資料不受部署影響

學習進度與 API key 存在每位使用者自己的瀏覽器（來源是 `https://<帳號>.github.io`，同一個帳號下所有 Pages 網站共用這個來源的 localStorage，所以這個帳號只放你信任的網站）。下線、改私人或刪除 repo 都不會刪除使用者瀏覽器裡的資料；改名 repo 會讓網址改變，舊網址的進度不會自動搬到新網址，請使用者先用「複製進度備份」。
