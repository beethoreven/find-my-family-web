// 網站設定。不是秘密(用戶端 ID 本來就公開在網頁裡),照 meta repo(find-my-family)README 上線 SOP 填好再推上
// GitHub Pages。本機測試用 tools/serve_local.py,它在送出時換掉這兩個值,不改這個檔案。
export const CONFIG = {
  // 後端網址(Render 上的 router-backend 加上 /find-my-family),不要結尾斜線。
  // 換了主機時,三個 HTML 的內容安全政策(Content-Security-Policy 的 connect-src)要一起改。
  apiBase: "https://router-backend-3hl2.onrender.com/find-my-family",
  // Google Cloud 的「網頁應用程式」用戶端 ID(和後端的 FIND_MY_FAMILY__GOOGLE_CLIENT_ID 是同一個)。
  googleClientId: "444091807758-8hecjineal6cl7lc7vu0j654ml1s1n3r.apps.googleusercontent.com",
  // 地圖樣式(OpenFreeMap,免費、不用金鑰)。換了來源時,三個 HTML 的 connect-src 要一起改。
  mapStyle: "https://tiles.openfreemap.org/styles/liberty",
};
