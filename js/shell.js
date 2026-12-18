// 三個頁面共用的外框:上方的導覽列與帳號、還沒登入時的登入畫面。
// 畫面上的名字、email 一律用 textContent 放,不用 innerHTML(名字是家人自己取的,不能當成 HTML)。
import { auth, onAuth, renderSignInButton, signOut, start } from "./auth.js";

const $ = (id) => document.getElementById(id);

// onReady(me) 在登入成功後呼叫一次;頁面的內容在那之前保持隱藏。
export function mountShell({ adminOnly = false, onReady }) {
  let ready = false;
  $("sign-out").onclick = () => signOut();
  onAuth((a) => {
    const gate = $("gate");
    const content = $("content");
    $("account").textContent = a.me ? a.me.display_name : "";
    $("sign-out").hidden = a.state !== "signed_in";
    $("admin-link").hidden = !(a.me && a.me.is_admin);
    const note = $("gate-note");
    note.textContent = a.message || "";

    if (a.state === "signed_in" && (!adminOnly || a.me.is_admin)) {
      gate.hidden = true;
      content.hidden = false;
      if (!ready) {
        ready = true;
        onReady(a.me);
      }
      return;
    }
    content.hidden = true;
    gate.hidden = false;
    const button = $("gate-button");
    button.replaceChildren();
    if (a.state === "checking") {
      $("gate-title").textContent = "確認登入中…";
    } else if (a.state === "signed_in") {
      $("gate-title").textContent = "只有管理員可以使用這一頁";
    } else if (a.state === "refused") {
      $("gate-title").textContent = "這個帳號不能使用";
      renderSignInButton(button);
    } else {
      $("gate-title").textContent = "請用 Google 帳號登入";
      renderSignInButton(button);
    }
    if (ready && a.state !== "signed_in") location.reload();
  });
  start();
  return auth;
}

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node[k] = v;
    else if (k === "style") Object.assign(node.style, v);
    else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children) if (c !== null && c !== undefined) node.append(c);
  return node;
}

export function minutesText(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  if (minutes < 1) return "剛剛";
  if (minutes < 60) return `${minutes} 分鐘`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours} 小時 ${rest} 分` : `${hours} 小時`;
  return `${Math.floor(hours / 24)} 天`;
}

export function clockText(ms) {
  return new Date(ms).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function dateTimeText(ms) {
  return new Date(ms).toLocaleString("zh-TW", { hour12: false });
}

export function distanceText(m) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.round(m)} 公尺`;
}
