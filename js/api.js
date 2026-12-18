// 呼叫後端的唯一出口。通行證(登入時用 Google 憑證換來的)存在這個瀏覽器的 localStorage,
// 關掉分頁、重新整理都還是登入狀態;不用 Google ID token 當長期憑證(它一小時就過期)。
import { CONFIG } from "./config.js";

const TOKEN_KEY = "find-my-family.token";

export function token() {
  try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
}

export function setToken(t) {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) { /* 私密瀏覽 */ }
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Render 免費方案閒置會休眠,喚醒約一分鐘:預設給長一點的時間。
export async function call(method, path, body, { timeoutMs = 75000, bearer } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const headers = {};
  const t = bearer || token();
  if (t) headers["Authorization"] = "Bearer " + t;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let resp;
  try {
    resp = await fetch(CONFIG.apiBase + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctrl.signal,
    });
  } catch (e) {
    throw new ApiError(0, "network", "連不上伺服器（可能正在喚醒，請等一下再試）");
  } finally {
    clearTimeout(timer);
  }
  let data = {};
  try { data = await resp.json(); } catch (e) { /* 不是 JSON */ }
  if (!resp.ok) {
    // 401:通行證無效或過期,重新登入才有用;403 重新登入也沒用(不在名單上),不清掉。
    if (resp.status === 401 && !bearer) setToken(null);
    throw new ApiError(resp.status, data.code, data.error || `伺服器回應錯誤（${resp.status}）`);
  }
  return data;
}
