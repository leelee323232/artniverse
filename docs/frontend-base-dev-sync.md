# frontend-base 與 frontend-dev 功能同步紀錄

## 比較範圍與結果

- 比較同步前本機分支：`frontend-base` = `098c08032bd1feffbbd68caf2d975f215e60ece4`；`frontend-dev` = `907dc03c3541c66b11211de998f7916ddd450780`。
- 這是目前本機 Git refs 的完整比較，未重新 fetch；不代表遠端在檢查後沒有新提交。
- 原始差異共 41 個檔案，全部位於前端與部署設定。35 個功能／型別檔案與 dev 逐位元組一致；6 個部署、依賴檔案保留 base 原版。其餘已追蹤檔案原本即一致。
- 用真正的 merge 將 dev 歷史納入 base，不使用只標記已合併、卻不帶程式的合併策略。dev 與 lindsey 分支不變；保留備份分支 `backup/frontend-base-before-dev-sync-20261215`。
- 本次只同步本機分支；沒有 push、沒有部署，也沒有修改雲端試算表。

## base 原有修正是否需要補回

| base 原提交 | dev 對應提交 | 核對與處理 |
| --- | --- | --- |
| `296ba2b` 創作者後臺資訊 | `2091390` | 採 dev 的實際商品與儀表板 API 整合；不覆蓋回純模擬流程。 |
| `8b3bdfa` 問題單 52、49、43、46、47、55、50 | `d05e348` | 保留 dev 已適配版本：刀模提醒、售價不可低於成本、送審提示、拒絕原因、審核提醒與找不到內容的處理；送審仍走實際 API，不回復假成功。此處確認提交內容，不代表已逐張問題單執行網站驗收。 |
| `29b844b` 訂單運送欄位 | `bb3008d` | 結帳地址欄位與選店元件已存在；共用運送欄位等無額外分支差異。選店是否可用取決於後端設定與 SDK。 |
| `db5bed9` 會員資料頁 | `907dc03` | 保留完整地址、中文 label、會員頁移除超商門市與結帳帶入資料；採 dev 的 `is_creator` 欄位。 |
| package.json／npm lock 的較新版套件 | 非上述功能提交的額外差異 | 保留 base Axios 1.20.0、follow-redirects 1.16.1，不退回 dev 較舊鎖定版本。 |

上述四筆功能提交都已有 dev 對應版本，未找到必須另外還原的 base 獨有功能。這是程式與歷史比較結果，不能取代有帳號的網站操作驗收。

## 帶入 base 的功能

| 範圍 | 同步內容 | 串接狀態與限制 |
| --- | --- | --- |
| 登入／會員 | dev 的登入、還原登入、登出、註冊流程；會員資料正規化與狀態同步；會員地址與創作者身分判斷 | 依 dev 改用 Cookie／CSRF：`/sanctum/csrf-cookie`、`/login`、`/logout`、`/api/v1/me`。與舊 base token 登入不同，必須在目標環境驗證 session、Cookie、CORS 與 Sanctum 設定。 |
| 會員密碼 | 密碼變更表單與各類錯誤提示 | `PUT /user/password`；本次未實際變更任何帳號密碼。 |
| 註冊／超商 | 註冊門市欄位、門市資料型別與傳送 | 設定 API `/api/v1/pickup-stores/tappay/config`；元件目前只接受 sandbox 設定，不表示 production 選店已完成。會員資料頁仍不顯示門市。 |
| 商品開發／送審 | 從 API 取得模板、刀模上傳、表單驗證、售價成本檢查、送審結果與重試 | `/api/v1/me/product-templates`、`/api/v1/me/product-submissions`；保留 requestKey 與不確定結果重試處理。目前送件 productType 為 general。 |
| 商品審核 | 真實清單、分頁、審核、拒絕原因、重新審核、分類與刀模下載 | `/api/v1/admin/product-applications`、`/api/v1/admin/products/options`；保留版本衝突防護。核准提醒中的圖片及庫存限制仍存在。 |
| 模板管理 | 清單、儲存、上下架、刀模下載及錯誤重試 | `/api/v1/admin/product-templates`；保留 expectedVersion 與原送件重試。 |
| 創作者商品與儀表板 | 實際商品、申請狀態、拒絕原因、商品總數與頁碼修正；保留儀表板 API | 商品列表 `/api/v1/me/products?includeApplications=1`；儀表板使用既有 `/api/v1/me/creator-dashboard`。 |
| 創作者貼文 | 入口發文管理與公開創作者頁貼文 | 採 dev 的 CreatorPostPanel／CreatorPostList 與貼文 API；依能力旗標顯示公開貼文。 |
| 商店／商品資料 | 移除混入商城的 demo 商品、API 回傳圖片／分類／isNew 正規化 | 保留 dev 真實商品來源與空值處理。 |
| 創作者審核 | 使用共用 API 型別、受保護證件讀取元件、移除重複按鈕 | 不回復直接使用證件 URL 的舊顯示方式。 |
| 元件相容性 | 日曆、圖表、可調面板與 Next 頁面型別適配 | 對齊 react-day-picker 10、Recharts 3、react-resizable-panels 4 的 dev 寫法。 |

## 環境與依賴：本次保留不同的部分

| 檔案／設定 | base 保留值 | dev 現有值 | 說明 |
| --- | --- | --- | --- |
| next.config.mjs | 無 output: export／trailingSlash: true | 靜態匯出並補尾斜線 | base 仍保留 Next.js server 能力；依程式設定判斷，未驗證實際主機部署模式。 |
| deploy-demo.yml | 不新增 | push frontend-dev 自動建置、部署 demo 主機 | 不把 dev 的部署路徑與清除目標目錄腳本帶入 base。 |
| public/.htaccess | 不新增 | Apache 關閉快取規則 | Apache 專屬設定，不直接套到 base。 |
| Axios／npm lock | ^1.20.0；鎖定 1.20.0，follow-redirects 1.16.1 | ^1.19.0；較舊鎖定版本 | 這是刻意保留的依賴差異，不是環境變數。 |
| autoprefixer | 只放 devDependencies | dependencies 與 devDependencies 都列入 | base 建置依賴原本已包含，不重複加入。 |
| pnpm-lock.yaml | 保留原本空骨架 | 有完整產生檔 | dev 鎖定版本不符合 base 較新的 Axios，故沒有直接覆蓋。pnpm 離線重建因缺少套件 metadata 未成功；本次不升級或重裝套件。現行 CI 使用 npm ci，應以 package-lock.json 為準。若要改用 pnpm，需另做正式鎖定檔重建。 |

以下設定兩分支目前相同，但部署時要按環境提供，不應依分支寫死功能邏輯：

- `NEXT_PUBLIC_API_URL`：lib/api 的 API 根網址；未設定會直接報錯。
- `NEXT_PUBLIC_API_BASE_URL`：另一個 API client 的根網址；目前有 demo API fallback。兩個名稱並存，必須一起確認，避免部分請求跑到另一個後端。
- 兩邊 next.config 的 `/api`、`/v1` rewrites 都指向 demoapi.artniverse.com，本次沒有擅自改成未知的正式網址。dev 靜態匯出無法依賴 Next server rewrites，需由直接 API URL 或主機代理提供。
- `.env` 是本機未追蹤檔案，本次不變更、不提交任何環境值或 secrets。部署憑證、主機路徑及後端 Cookie／Sanctum 設定也未變更。
- 舊 base 的 Bearer token 登入改為 dev Cookie 登入屬於行為差異，不是單純部署檔差異。本次按「功能以 dev 為主」同步；既有 token 及登入 session 的切換相容性仍須實機驗證。

## 已知未完成或待驗收

- 創作者入口的訂單列表仍是 `recentOrders` 示範資料，不能標記為真實訂單 API 已串接。儀表板統計 API 與會員訂單 API 的存在不代表創作者訂單已完成。
- 創作者入口部分個人資料儲存仍有前端暫存／延遲模擬；此次對齊 dev，不宣稱所有創作者後台都已實作完成。
- dev 現有 TypeScript 檢查有 9 個診斷：管理員創作者編輯缺 password／confirmPassword；創作者頁殘留未使用的舊貼文 handler 引用不存在的 setPosts，並衍生隱含 any。此次保留與 dev 完全一致，不以新增假狀態遮掩問題。
- next.config 兩邊都設定 ignoreBuildErrors，建置跳過型別驗證不等同型別通過。
- 此次未使用登入帳號呼叫寫入 API；送審、審核、模板上下架、註冊、改密碼、選店及跨環境登入須做實際操作驗收。

## 驗證

- 購物車測試 `node --test tests/cart.test.cjs`：16／16 通過。
- `tsc --noEmit --incremental false`：未通過；上述 9 個 dev 既有診斷，發生檔案與 dev 完全一致。
- Turbopack 正式建置：第一次被 Google Fonts 連線限制中止；允許外部字型連線後仍被執行環境建立子程序／綁定連接埠限制中止，不是成功建置。
- Webpack 備援建置 `npm run build -- --webpack`：exit 0，完成 54 頁輸出；過程仍出現創作者入口 `ReferenceError: location is not defined`，對應 dev 既有 render 時 router.push 的實作，不能當作該頁已完成實機驗收。
- 功能一致性檢查：35 個原差異功能檔案逐位元組等於 dev；其餘原本相同的追蹤檔沒有另行改動。允許的 6 個差異全部等於同步前 base。
- 衝突標記與 Git diff whitespace 檢查通過；沒有未解衝突。

## 後續同步方式

本次 merge 已讓 base 的歷史包含目前 dev，未來應從共同歷史 merge 功能，避免同一功能反覆 cherry-pick 形成不同 commit。環境值使用各環境的變數或部署設定管理；部署模式差異集中在上述部署檔案。base 的依賴升級如需同步回 dev，建議另開小型提交，重新產生並驗證同一套套件管理器的鎖定檔。

## 原始 41 個差異檔案逐項處理

| 檔案 | 處理 |
| --- | --- |
| `.github/workflows/deploy-demo.yml` | 保留 base：不加入 demo 自動部署工作流程 |
| `frontend/app/account/profile/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/admin/creator-applications/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/admin/product-applications/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/admin/product-templates/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator-portal/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator-portal/products/new/_components/Step1SelectProduct.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator-portal/products/new/_components/Step2Editor.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator-portal/products/new/_components/Step3Pricing.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator-portal/products/new/_components/useNewProductForm.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator-portal/products/new/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator/1/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/creator/creator-detail.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/login/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/register/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/app/shop/page.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/navigation.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/password-reset-dialog.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/pickup-store-field.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/posts/creator-post-list.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/posts/creator-post-panel.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/ui/calendar.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/ui/chart.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/components/ui/resizable.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/admin/product-applications-api.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/auth-api.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/auth-context.tsx` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/creator/product-submissions-api.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/creator/use-products.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/pickup-store.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/posts/api.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/product-templates-api.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/products-api.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/profile-api.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/lib/shop/shop.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
| `frontend/next.config.mjs` | 保留 base：Next.js server 模式，不強制靜態匯出 |
| `frontend/package-lock.json` | 保留 base：與 package.json 相符的 npm 鎖定版本 |
| `frontend/package.json` | 保留 base：Axios ^1.20.0；autoprefixer 原已存在 devDependencies |
| `frontend/pnpm-lock.yaml` | 保留 base：現有空骨架；未導入與 Axios 版本不一致的 dev 產生檔 |
| `frontend/public/.htaccess` | 保留 base：不加入 Apache 專用快取設定 |
| `frontend/types/auth.ts` | 採用 dev 完整版本，功能／型別與 dev 一致 |
