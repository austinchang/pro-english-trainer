# Security · 安全說明

## How the API key is handled · API key 的處理方式

| Item · 項目 | Behavior · 行為 |
|---|---|
| Storage · 儲存位置 | `localStorage` key `prolingo.apikey`, in plain text, in the user's own browser only. · 只存在使用者自己瀏覽器的 `localStorage`（明文）。 |
| Transmission · 傳送對象 | Only `https://api.anthropic.com`, directly from the browser through the official Anthropic SDK (`dangerouslyAllowBrowser: true`). · 只透過官方 SDK 直接送到 `api.anthropic.com`。 |
| Server · 伺服器 | None. The site is static; it has no backend and no analytics. · 沒有後端、沒有分析追蹤。 |
| Display · 顯示 | Masked (first 10 and last 4 characters) in the settings page. · 設定頁只顯示前 10 碼與後 4 碼。 |
| Backups · 備份 | Progress backups never include the key. Resetting progress keeps the key; **清除 key** removes it. · 進度備份不含 key；重設進度不會刪 key，要按「清除 key」。 |
| Content Security Policy | `script-src 'self'`, `connect-src https://api.anthropic.com`, `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`. |
| Referrer | `no-referrer`. |

## Known risks · 已知風險

Storing a key in a browser is a trade-off for a serverless app. The key can be read by:

在瀏覽器存放 key 是無伺服器 App 的取捨。以下對象有可能讀到 key：

- anyone with access to the same browser profile · 能使用同一個瀏覽器設定檔的人
- malicious or compromised browser extensions · 惡意或被入侵的瀏覽器擴充功能
- a modified copy of this site (only use copies you trust) · 被修改過的網站副本（請只使用你信任的來源）
- other sites on the same origin: on GitHub Pages every site under `https://<account>.github.io` shares one `localStorage` · 同一來源的其他網站：GitHub Pages 同一個帳號下的所有網站共用 `localStorage`

Mitigations we recommend · 建議做法：

1. Create a dedicated key for this app and set a monthly spend limit in the Claude Console. · 建立專用 key，並在 Claude Console 設定每月花費上限。
2. Do not save a key on shared or public computers. · 不要在共用或公用電腦儲存 key。
3. Press **清除 key** after use on any device you do not fully control, and revoke the key in the Console if you suspect a leak. · 用完清除；懷疑外流時立刻在 Console 撤銷。

## Reporting a vulnerability · 回報漏洞

Please use **GitHub private vulnerability reporting** (Security tab → *Report a vulnerability*) instead of opening a public issue. Do not include real API keys in reports.

請使用 GitHub 的私下漏洞回報（Security 分頁 →「Report a vulnerability」），不要開公開 issue，回報內容也不要附上真實的 API key。
