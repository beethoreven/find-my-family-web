# 中文

## find-my-family-web — 網頁與後台

「你在哪兒」的網頁：全家的地圖、24 小時軌跡回放，以及管理員用的家人名單後台。這份文件分成兩個獨立的部分，請依需求閱讀:

- **[專案報告](#專案報告)**：網頁有哪些頁面、登入與安全為什麼這樣設計
- **[架設 SOP](#架設-sop)**：本機預覽、跑測試、部署到 GitHub Pages

這兩部分刻意分開，不要交叉閱讀；報告是背景知識，SOP 是操作手冊。

---

## 專案報告

### 這是什麼

純靜態網站（HTML、CSS、原生 ES module，沒有建置步驟），放在 GitHub Pages。資料都向後端（router-backend 上的 find-my-family）要，網頁本身不存任何家人的資料。

| 頁面 | 誰能用 | 內容 |
|---|---|---|
| `index.html` 地圖 | 家人 | 全家目前的位置（代表色＋名字，失去聯絡變灰）、在這裡待了多久、24 小時移動距離。每 60 秒更新，分頁在背景時暫停 |
| `trail.html` 軌跡 | 家人 | 選一個人，看 24 小時的路線與停留 15 分鐘以上的地方；可以播放、暫停、調速度、拖時間軸 |
| `admin.html` 後台 | 管理員 | 新增家人、改名字與代表色、設管理員、移出與恢復、登出某個人的所有裝置、下載或刪除已移出成員的位置資料、操作紀錄、登入紀錄、App 版本（強制更新的最低可用版本與原因） |

### 系統架構

```
find-my-family/                meta repo
├── find-my-family-app/        Android App
├── find-my-family-web/        ← 這個 repo
└── router-backend/            後端(apps/find_my_family)
```

### 網頁開著時也回報位置

網頁開著時，照和 App 一樣的規則回報自己的位置（移動超過門檻才送、定時送心跳，門檻由後端下發）。瀏覽器在背景時不能持續定位，所以網頁只在開著時回報。筆電的定位常常只靠 Wi-Fi、誤差很大，所以這個人的手機最近回報過時，後端不採用網頁送來的點。使用者沒有允許網頁取得位置時，只是不回報，看地圖不受影響。

### 登入：撐過重新整理與關掉瀏覽器

Google 登入只用一次，馬上向後端換成我們自己的通行證，存在這個瀏覽器的 `localStorage`。打開頁面時只看這張通行證，不請 Google 自動登入。後端暫時連不上（正在喚醒、503）時不算登出，保持「確認中」並每 5 秒再問一次；只有後端說通行證無效（401）才清掉通行證，不在名單上（403）時保留，因為重新登入也沒用。登入狀態用單一變數表示（確認中、未登入、已登入、被拒絕），不用好幾個布林值拼。

「登出」只清掉這個瀏覽器的通行證。手機掉了、或在別人的電腦登入過時，用地圖頁的「登出所有裝置」：到那時為止發給這個帳號的通行證全部失效；管理員也能在後台替家人按。手機會跟著登出並停止回報位置，重新登入後才恢復，所以按鈕旁邊都寫明這件事。

### 安全

- 每一頁都有內容安全政策：只執行這個網站自己的 script 與 Google 登入元件，不允許行內 script；`connect-src` 只允許自己的後端、地圖圖磚與 Google 登入。測試會檢查三個頁面的政策一致、而且和 `js/config.js` 的後端與圖磚網址相符。
- 家人的名字是使用者輸入的，畫到畫面上一律用 `textContent`，不用 `innerHTML`；測試會掃描所有 script。
- 後台的限制只是畫面，真正擋人的是後端每一支管理員 API 的權限檢查。
- `<meta name="referrer" content="no-referrer">`：點出去的連結不帶這個網站的網址。

### 地圖不經過第三方

地圖元件 MapLibre GL JS 放在 `vendor/maplibre-gl/`（原樣來自官方 npm 套件，版本寫在 `VERSION`，授權在 `LICENSE.txt`），不從 CDN 載入。圖磚來自 OpenFreeMap，免費、不用金鑰、不經過 Google；地圖只向圖磚伺服器要「這一區的圖」，不送出家人的位置。停留點也不換成地名，因為那要把座標送給外部服務。

### 檔案結構

```
index.html、trail.html、admin.html   三個頁面(各自的內容安全政策要一致)
css/style.css
js/config.js       後端網址、Google 用戶端 ID、地圖樣式
js/api.js          呼叫後端的唯一出口、通行證的保存
js/auth.js         登入狀態、Google 登入按鈕
js/shell.js        三頁共用的外框、建立元素與文字格式的小工具
js/map.js          地圖與家人的標記
js/reporter.js     網頁開著時回報位置
js/geo.js          距離、軌跡內插(純計算,有測試)
js/home.js、js/trail.js、js/admin.js  各頁的邏輯
vendor/maplibre-gl/  MapLibre GL JS
tools/serve_local.py 本機預覽(接本機後端與測試用的 Google 用戶端)
tests/             node --test 的測試
```

### 已知限制

- 網頁只在開著時回報位置。
- 軌跡回放的點與點之間用直線內插，不是實際走的路。
- 停留點不顯示地名。

---

# 架設 SOP / Setup Guide

## Part A. 工具

- Python 3（本機預覽用，只用內建模組）。
- Node.js 24 以上（只有跑測試需要）。

## Part B. 本機預覽

1. 先照 router-backend 的 README 在本機跑起後端（預設 `http://localhost:5010`），`.env` 裡設好 `FIND_MY_FAMILY__…` 的變數。
2. 要測 Google 登入的話，在 `.env` 的 `FIND_MY_FAMILY__GOOGLE_CLIENT_ID` 填「本機測試」用的網頁用戶端 ID（它的來源只登記 `http://localhost:8010`），後端的 `FIND_MY_FAMILY__ALLOWED_ORIGINS` 填 `http://localhost:8010`。
3. 在這個 repo 的資料夾執行：
   ```bash
   python3 tools/serve_local.py
   ```
   打開 <http://localhost:8010>。這支工具送出網頁時換掉 `js/config.js` 的後端網址與 Google 用戶端 ID、在內容安全政策加上本機後端，磁碟上的檔案不會被改到，不會不小心提交本機設定。

## Part C. 測試

```bash
node --test tests/*.test.mjs
```

## Part D. 部署到 GitHub Pages

1. `js/config.js` 的 `googleClientId` 填正式的「網頁應用程式」用戶端 ID；`apiBase` 是後端網址。後端換主機時，三個 HTML 的內容安全政策 `connect-src` 要一起改（測試會檢查）。
2. 推到 `main`。
3. 到 GitHub repo 的 **Settings → Pages**：**Source** 選 **Deploy from a branch**，**Branch** 選 `main`、資料夾 `/ (root)`，按 **Save**。
4. 後端的 `FIND_MY_FAMILY__ALLOWED_ORIGINS` 與 Google 用戶端的「已授權的 JavaScript 來源」都要有 `https://<帳號>.github.io`。完整的跨系統步驟見 meta repo README 的上線 SOP。

## Part E. 設定總覽

| 設定（`js/config.js`） | 必填 | 說明 |
|---|---|---|
| `apiBase` | 是 | 後端網址：router-backend 加上 `/find-my-family`，不要結尾斜線 |
| `googleClientId` | 是 | Google Cloud「網頁應用程式」用戶端 ID |
| `mapStyle` | 是 | 地圖樣式網址（OpenFreeMap）；換來源時內容安全政策要一起改 |

---

# English

## find-my-family-web — Website and Admin Console

The website of "你在哪兒": the family map, 24-hour trail replay, and the admin console for the family list. This document has two independent parts; read whichever you need:

- **[Project Report](#project-report)**: the pages, and why sign-in and security are designed this way
- **[Setup Guide](#setup-guide)**: previewing locally, running the tests, deploying to GitHub Pages

The two parts are deliberately separate; the report is background, the guide is the manual.

---

## Project Report

### What This Is

A static website (HTML, CSS, native ES modules, no build step) on GitHub Pages. All data comes from the backend (find-my-family on router-backend); the site itself stores nothing about the family.

| Page | Who | Contents |
|---|---|---|
| `index.html` map | Family | Everyone's current position (colour + name, grey when lost), how long they've been there, distance moved in 24 hours. Refreshes every 60 seconds; paused while the tab is in the background |
| `trail.html` trail | Family | Pick a person to see their 24-hour route and places stayed 15 minutes or more; play, pause, change speed, drag the timeline |
| `admin.html` admin | Admins | Add family members, change names and colours, make admins, remove and restore, sign out all of one person's devices, download or delete a removed member's positions, audit log, sign-in log, app versions (the minimum version and reason for forced updates) |

### Architecture

```
find-my-family/                meta repo
├── find-my-family-app/        Android app
├── find-my-family-web/        ← this repo
└── router-backend/            backend (apps/find_my_family)
```

### Reporting position while the page is open

While open, the website reports its own position by the same rules as the app (send after moving past the threshold, heartbeats on a timer, thresholds from the backend). Browsers can't keep locating in the background, so the website reports only while open. Laptop positions often come from Wi-Fi alone and are far off, so the backend ignores website points while that person's phone has reported recently. If the user doesn't allow the page to get their position, it just doesn't report; the map still works.

### Sign-in: surviving reloads and closing the browser

Google sign-in is used once and immediately exchanged with the backend for our own pass, kept in this browser's `localStorage`. Opening a page only looks at that pass; it never asks Google for automatic sign-in. If the backend can't be reached (waking up, 503), that isn't a sign-out: the page stays "checking" and asks again every 5 seconds. Only an invalid pass (401) clears it; not being on the list (403) keeps it, since signing in again wouldn't help. Sign-in state is one variable (checking, signed out, signed in, refused), not several booleans pieced together.

"登出" (sign out) only clears this browser's pass. For a lost phone, or a sign-in left on someone else's computer, there is "登出所有裝置" (sign out of all devices) on the map page: every pass issued to the account until then stops working. An admin can do the same for a family member in the admin console. The phone is signed out too and stops reporting until its owner signs in again, which is stated next to both buttons.

### Security

- Every page has a Content Security Policy: only this site's scripts and the Google sign-in component run, no inline scripts; `connect-src` allows only our backend, the map tiles and Google sign-in. Tests check that the three pages' policies match each other and the backend and tile URLs in `js/config.js`.
- Family names are typed by users, so they are always put on screen with `textContent`, never `innerHTML`; a test scans every script.
- The admin page's restrictions are cosmetic; what stops people is the permission check on every admin API in the backend.
- `<meta name="referrer" content="no-referrer">`: links followed from the site don't carry its URL.

### No third party behind the map

The map component, MapLibre GL JS, is in `vendor/maplibre-gl/` (unchanged from the official npm package; version in `VERSION`, licence in `LICENSE.txt`) rather than loaded from a CDN. Tiles come from OpenFreeMap: free, no key, not through Google; the map only asks the tile server for "the map of this area", never for family positions. Stays aren't turned into place names either, since that would send coordinates to an outside service.

### File Structure

```
index.html, trail.html, admin.html   the three pages (their Content Security Policies must match)
css/style.css
js/config.js       backend URL, Google client ID, map style
js/api.js          the only way to call the backend; keeps the pass
js/auth.js         sign-in state, Google sign-in button
js/shell.js        the frame shared by the three pages; helpers for elements and text
js/map.js          map and family markers
js/reporter.js     reporting position while the page is open
js/geo.js          distance and trail interpolation (pure, tested)
js/home.js, js/trail.js, js/admin.js  each page's logic
vendor/maplibre-gl/  MapLibre GL JS
tools/serve_local.py local preview (wired to a local backend and the test Google client)
tests/             node --test tests
```

### Known Limitations

- The website reports position only while open.
- Trail replay interpolates in straight lines between points, not along the actual route.
- Stays don't show place names.

---

# Setup Guide

## Part A. Tools

- Python 3 (for the local preview; standard library only).
- Node.js 24 or later (only for the tests).

## Part B. Local Preview

1. Run the backend locally as router-backend's README describes (by default `http://localhost:5010`), with the `FIND_MY_FAMILY__…` variables in its `.env`.
2. To test Google sign-in, set `FIND_MY_FAMILY__GOOGLE_CLIENT_ID` in `.env` to the "local testing" web client ID (whose only origin is `http://localhost:8010`), and the backend's `FIND_MY_FAMILY__ALLOWED_ORIGINS` to `http://localhost:8010`.
3. In this repo's folder, run:
   ```bash
   python3 tools/serve_local.py
   ```
   Open <http://localhost:8010>. The tool swaps the backend URL and Google client ID in `js/config.js` and adds the local backend to the Content Security Policy as it serves the pages; files on disk are never changed, so local settings can't be committed by accident.

## Part C. Tests

```bash
node --test tests/*.test.mjs
```

## Part D. Deploying to GitHub Pages

1. Set `googleClientId` in `js/config.js` to the production "Web application" client ID; `apiBase` is the backend URL. If the backend moves, change `connect-src` in all three HTML Content Security Policies too (the tests check this).
2. Push to `main`.
3. In the GitHub repo's **Settings → Pages**: **Source** **Deploy from a branch**, **Branch** `main`, folder `/ (root)`, click **Save**.
4. Both the backend's `FIND_MY_FAMILY__ALLOWED_ORIGINS` and the Google client's "Authorized JavaScript origins" must include `https://<account>.github.io`. The full cross-system steps are in the meta repo README's Setup Guide.

## Part E. Settings

| Setting (`js/config.js`) | Required | Description |
|---|---|---|
| `apiBase` | Yes | Backend URL: router-backend plus `/find-my-family`, no trailing slash |
| `googleClientId` | Yes | The Google Cloud "Web application" client ID |
| `mapStyle` | Yes | Map style URL (OpenFreeMap); change the Content Security Policy too if the source changes |
