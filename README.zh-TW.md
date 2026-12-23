# 專業英文訓練所 · Pro English Trainer

[English](README.md)

給台灣職場人士用的專業英文學習 App。整個 App 在瀏覽器裡執行，是純靜態網頁（不需要伺服器、不需要建置、不需要註冊帳號）：學習進度只存在你的瀏覽器，選用的 AI 功能則用**你自己的 Anthropic API key** 呼叫 Claude。

- 10 個專業領域、**4,151 個字**，每個字都標 CEFR 等級，從 A2 到 C1 依序排成每課 6 個字
- 間隔重複複習、翻卡、限時衝刺、拼字、聽音選字、配對
- 情境聽力（會議、電話、簡報），多人語音播放
- 閱讀（規格書、郵件、報告）附重點詞彙標示；寫作任務由 AI 批改
- 32 單元文法句型課（A2–C1），含說明、常見錯誤與練習
- 程度檢定（CEFR 等級與 TOEIC 參考分數）、今日計畫、弱點分析、每週報表
- AI 教練：語音或打字的情境對話、造句評分、英文郵件潤飾、單字解說
- 發音評分：比對瀏覽器語音辨識聽到的內容和目標句子

介面全部是台灣繁體中文，學習內容是英文。

## 專業領域

| 領域 | 字數 | 領域 | 字數 |
|---|---:|---|---:|
| 職場商務 | 376 | 軟體與 AI | 386 |
| 客戶溝通與會議 | 530 | 專案與品質管理 | 371 |
| 網通與資料中心 | 396 | 財務與金融 | 373 |
| 產線測試自動化 | 459 | 醫療健康 | 443 |
| 半導體與電子 | 435 | 差旅與出差 | 379 |

每個領域另有 3 篇聽力、3 篇閱讀、3 個寫作任務。

## 快速開始

**線上使用：**開啟這個 repo 的 GitHub Pages 網址（例如 `https://<你的帳號>.github.io/pro-english-trainer/`）。

**在自己電腦執行：**

```bash
git clone https://github.com/<你的帳號>/pro-english-trainer.git
cd pro-english-trainer
python3 -m http.server 8080        # 或 npm run serve
# 瀏覽器開 http://localhost:8080
```

請用 HTTP 開啟，不要直接雙擊 `index.html`：瀏覽器在 `file://` 頁面會擋住 AI 模組和麥克風。

## AI 功能（選用）

沒有 API key 也能用 AI 以外的所有功能。要開啟 AI：

1. 到 Claude Console（<https://platform.claude.com/>，**API keys**）建立一把 API key。強烈建議另外建一把只給這個 App 用的 key，並設定每月花費上限。
2. 在 App 開啟「紀錄」頁 →「AI 設定」，貼上 key 按「儲存 key」，再按「測試連線」確認可用。
3. 選擇模型。費用由 Anthropic 依用量向你的帳戶收取：

| 模型 | 每百萬 token 價格（輸入／輸出） | 說明 |
|---|---|---|
| `claude-opus-5-6`（預設） | US$4／US$20 | 回饋品質最好。需要 Anthropic 保存資料 30 天，公司帳戶若設定零資料保存，請改選其他模型。 |
| `claude-sonnet-5-6` | US$2／US$10 | 費用約一半。 |
| `claude-haiku-5-5` | US$0.10／US$0.50 | 最便宜、最快。 |

價格為撰寫時 Anthropic 的公告價，實際價格與用量請以 Console 為準。

請求使用自動調整的思考（adaptive thinking），對話用 `effort: low`、批改與報告用 `medium`。使用 Opus 與 Sonnet 時會開啟伺服器端備援（`server-side-fallback-2026-07-01`、`fallbacks: "default"`），遇到安全機制拒答時改由其他模型回答，不會直接失敗。

### 安全與隱私

儲存 key 前請先了解：

- key 以**明文存在這個瀏覽器的 `localStorage`**，只會從你的瀏覽器直接送到 `https://api.anthropic.com`。這個網站沒有伺服器，也不會收到 key。
- 能使用這個瀏覽器設定檔的人、惡意的瀏覽器擴充功能，或被竄改的網頁，都可能讀到 key 並花用你的額度。公用或共用電腦請不要儲存 key。
- `localStorage` 由同一個來源（origin）的所有網頁共用。GitHub Pages 的來源是 `https://<帳號>.github.io`，所以同一個帳號下發佈的其他 Pages 網站也讀得到 key。請放在只有你信任的網站的帳號或自訂網域下。
- 請使用專用、設有花費上限的 key；用完按「清除 key」；懷疑外流時到 Console 撤銷。
- 使用 AI 功能時，你輸入的內容（對話、寫作、學習統計）會送到 Anthropic 處理。
- 學習進度不會離開瀏覽器。要換瀏覽器或電腦，請用「複製進度備份」／「匯入備份」。備份內容不含 API key。
- 語音辨識使用瀏覽器內建引擎；Chrome 與 Edge 會把語音送到瀏覽器廠商的線上服務處理。
- 字型從 Google Fonts 載入。
- 網頁設有嚴格的內容安全政策（CSP）：程式只能來自本站，網路請求只能送到 `api.anthropic.com`。

詳細說明與漏洞回報方式見 [SECURITY.md](SECURITY.md)。

## 瀏覽器支援

| 功能 | Chrome／Edge | Safari | Firefox |
|---|---|---|---|
| 課程、複習、練習、閱讀、文法、紀錄 | ✓ | ✓ | ✓ |
| 聽力與朗讀（語音合成） | ✓ | ✓ | ✓ |
| 語音輸入、發音評分、語音對話 | ✓ | ✓（macOS／iOS） | ✗（請改用打字） |
| AI 功能（需自備 key） | ✓ | ✓ | ✓ |

發音音色取決於裝置上安裝的語音。

## 檔案結構

```
index.html            頁面、樣式、腳本載入順序、內容安全政策
platform.js           獨立版平台層：用你的 key 呼叫 AI、Web Speech 語音輸入、本機儲存
core.js               資料模型、狀態、儲存、語音、AI 包裝、出題工具
learn.js              首頁、學習路徑、課程、程度測驗、程度檢定、複習
practice.js           練習場與發音評分
skills.js             聽力、閱讀、寫作、文法
coach.js              AI 教練：情境對話、造句評分、潤飾、單字解說
stats.js              紀錄、計畫、報表、AI 設定、備份
main.js               路由與事件處理
table-labels.js       手機版表格欄名
words.js              每個領域最初的 36 個字與情境對話設定
data/*.js             由 content/ 產生，請勿手動修改
content/*.json        可編輯的單字、文章與文法單元
vendor/               打包好的官方 Anthropic SDK（Apache-2.0）
scripts/              資料產生、內容驗證、SDK 打包
tests/                端對端測試（jsdom）與 SDK 整合測試
docs/DEPLOY.md        GitHub Pages 部署、驗證與回復步驟
```

## 開發

需要 Node.js 20 以上、Python 3.10 以上。

```bash
npm ci                 # 安裝測試與打包用的 jsdom、esbuild、SDK
npm test               # 189 項端對端檢查 + 29 項 SDK 整合檢查，不需要連網
npm run check          # 資料一致性 + 內容驗證 + 測試 + 敏感內容掃描（和 CI 相同）
npm run scan -- --deny "名稱一,名稱二"   # 公開前用自己的人名、公司名名單再掃一次
```

修改內容：

1. 編輯 `content/<領域>.json` 或 `content/grammar.json`。
2. 執行 `npm run build:data` 重新產生 `data/*.js`。
3. 執行 `npm run validate` 和 `npm test`。

升級 SDK：修改 `package.json` 的 `@anthropic-ai/sdk` 版本，執行 `npm install`、`npm run build:sdk`，再跑 `npm test`。

這份程式碼和 claude.ai 上的版本共用。`platform.js` 提供相同的 `window.claude.use(name)` 介面（`sample`、`dictation`；`tts`、`db`、`user` 回傳 `null`），其他程式不必修改。

## 部署自己的版本

GitHub Pages 設定、上線後檢查與回復步驟見 [docs/DEPLOY.md](docs/DEPLOY.md)。

## 授權

[MIT](LICENSE) © 2026 Austin Chang。`vendor/` 內打包的 Anthropic SDK 採 Apache-2.0 授權（見 `vendor/anthropic-sdk.LICENSE`）。

單字、例句、文章與文法單元由 AI 協助撰寫，並經自動驗證程式檢查。內容僅供學習，不構成專業、醫療或法律建議。
