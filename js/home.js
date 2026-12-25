// 首頁:全家的地圖。每 60 秒更新一次;分頁在背景時暫停,回到前景立刻更新。
import { call } from "./api.js";
import { signOutEverywhere } from "./auth.js";
import { createMap, lngLatBounds, personMarker } from "./map.js";
import { startReporting } from "./reporter.js";
import { distanceText, el, minutesText, mountShell } from "./shell.js";

const REFRESH_MS = 60000;
const $ = (id) => document.getElementById(id);

mountShell({
  onReady(me) {
    const map = createMap($("map"));
    const markers = new Map();
    let fitted = false;
    let timer = null;

    function describe(p, now) {
      if (p.status === "lost") {
        return p.last_seen_ms ? `失去聯絡（最後連線 ${minutesText(now - p.last_seen_ms)}前）` : "還沒有回報過位置";
      }
      if (!p.location) return "在線上，還沒有位置";
      const stay = p.stay_since_ms ? `在這裡 ${minutesText(now - p.stay_since_ms)}` : "";
      return [stay, `位置更新於 ${minutesText(now - p.location.recorded_at_ms)}前`].filter(Boolean).join("・");
    }

    function render(data) {
      const now = data.now_ms;
      const list = $("people");
      list.replaceChildren();
      const located = [];
      for (const p of data.members) {
        const row = el("li", { class: "person" + (p.status === "lost" ? " lost" : "") },
          el("span", { class: "swatch", style: { background: p.color } }),
          el("div", { class: "grow" },
            el("div", { class: "name", text: p.display_name + (p.is_me ? "（我）" : "") }),
            el("div", { class: "muted small", text: describe(p, now) }),
            el("div", { class: "muted small", text: `24 小時移動 ${distanceText(p.distance_24h_m)}` })),
          el("a", { class: "btn small", href: `trail.html?member=${p.id}`, text: "軌跡" }));
        if (p.location) {
          row.onclick = (ev) => {
            if (ev.target.closest("a")) return;
            map.flyTo({ center: [p.location.lng, p.location.lat], zoom: 16 });
          };
          located.push(p.location);
        }
        list.append(row);

        let m = markers.get(p.id);
        if (!p.location) {
          if (m) { m.marker.remove(); markers.delete(p.id); }
          continue;
        }
        if (!m) {
          m = personMarker(p);
          m.marker.setLngLat([p.location.lng, p.location.lat]).addTo(map);
          markers.set(p.id, m);
        }
        m.update(p);
        m.marker.setLngLat([p.location.lng, p.location.lat]);
      }
      for (const [id, m] of markers) {
        if (!data.members.some((p) => p.id === id)) { m.marker.remove(); markers.delete(id); }
      }
      if (!fitted && located.length) {
        fitted = true;
        if (located.length === 1) map.jumpTo({ center: [located[0].lng, located[0].lat], zoom: 15 });
        else map.fitBounds(lngLatBounds(located), { padding: 60, maxZoom: 16, duration: 0 });
      }
      $("updated").textContent = `更新於 ${new Date(now).toLocaleTimeString("zh-TW", { hour12: false })}`;
    }

    async function refresh() {
      clearTimeout(timer);
      try {
        render(await call("GET", "/api/v1/family", undefined, { timeoutMs: 75000 }));
      } catch (e) {
        $("updated").textContent = e.message;
      }
      if (document.visibilityState === "visible") timer = setTimeout(refresh, REFRESH_MS);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") refresh();
      else clearTimeout(timer);
    });
    $("refresh").onclick = refresh;
    $("sign-out-all").onclick = async () => {
      if (!confirm("登出你的所有裝置？\n\n包含這個瀏覽器和你的手機。手機會停止回報位置，家人看到的位置不會再更新，直到你在手機上重新登入。")) return;
      const box = $("sign-out-all-error");
      box.hidden = true;
      try {
        await signOutEverywhere();
      } catch (e) {
        box.textContent = "沒有登出：" + e.message;
        box.hidden = false;
      }
    };
    refresh();
    startReporting(me.config, (text) => { $("report-status").textContent = text; });
  },
});
