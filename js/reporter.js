// 網頁開著時也回報自己的位置(規則與 App 相同,門檻由伺服器下發):
// 移動超過 report_distance_m 才送一個點;靜止時每 heartbeat_minutes 分鐘送一次心跳。
// 這個人的手機最近有回報時,伺服器會忽略網頁的點(筆電的定位常常只靠 Wi-Fi,不準)。
import { call } from "./api.js";
import { distanceM } from "./geo.js";

export function startReporting(config, onStatus) {
  if (!("geolocation" in navigator)) {
    onStatus("這個瀏覽器不支援定位，網頁不會回報你的位置。");
    return;
  }
  let lastSent = null;
  let sending = false;

  async function send(pos) {
    const p = {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy_m: Math.min(pos.coords.accuracy, 5000),
      recorded_at_ms: Math.round(pos.timestamp),
    };
    if (sending) return;
    if (lastSent && distanceM(lastSent, p) < config.report_distance_m) return;
    sending = true;
    try {
      const r = await call("POST", "/api/v1/locations", { source: "web", points: [p] }, { timeoutMs: 30000 });
      lastSent = p;
      onStatus(r.ignored ? "你的手機正在回報位置，網頁的位置不採用。" : "正在分享你的位置（網頁開著時）。");
    } catch (e) {
      onStatus("位置送不出去：" + e.message);
    } finally {
      sending = false;
    }
  }

  navigator.geolocation.watchPosition(send, (err) => {
    onStatus(err.code === err.PERMISSION_DENIED
      ? "你沒有允許這個網頁取得位置，所以不會回報你的位置（看地圖不受影響）。"
      : "暫時取得不到你的位置。");
  }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 60000 });

  setInterval(() => {
    if (document.visibilityState !== "visible") return;
    call("POST", "/api/v1/heartbeat", { source: "web" }, { timeoutMs: 30000 }).catch(() => {});
  }, config.heartbeat_minutes * 60000);
}
