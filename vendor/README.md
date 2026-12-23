# vendor/

| 檔案 | 內容 |
|---|---|
| `anthropic-sdk.js` | 官方 Anthropic TypeScript SDK（`@anthropic-ai/sdk`，版本見 `VERSION`）用 esbuild 打包成單一瀏覽器 ES module，只在使用 AI 功能時才載入。 |
| `anthropic-sdk.LICENSE` | SDK 的授權條款（Apache License 2.0）。 |
| `VERSION` | 打包時的 SDK 版本。 |
| `package.json` | 只有 `"type": "module"`，讓 Node 測試把 `anthropic-sdk.js` 當成 ES module 載入。瀏覽器不會讀它。 |

放在 repo 裡而不是從 CDN 載入，是為了：版本固定、不依賴第三方 CDN、內容安全政策（CSP）只需允許本站與 `api.anthropic.com`。

重新產生（結果應與 repo 中的檔案逐位元組相同）：

```bash
npm ci
npm run build:sdk
git diff --stat vendor/
```

升級 SDK：修改 `package.json` 的 `@anthropic-ai/sdk` 版本 → `npm install` → `npm run build:sdk` → `npm test`。
