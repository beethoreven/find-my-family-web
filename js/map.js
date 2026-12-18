// 地圖:MapLibre(放在 vendor/,不從外部載入)＋ OpenFreeMap 的圖磚(免費、不用金鑰)。
// 地圖只會向圖磚伺服器要「這一區的圖」,不會送出任何家人的位置。
import * as maplibregl from "../vendor/maplibre-gl/maplibre-gl.mjs";
import { CONFIG } from "./config.js";
import { el } from "./shell.js";

// 台灣中心,還沒有任何位置時用。
const DEFAULT_CENTER = [121.0, 23.7];

export function createMap(container) {
  const map = new maplibregl.Map({
    container,
    style: CONFIG.mapStyle,
    center: DEFAULT_CENTER,
    zoom: 6.5,
    attributionControl: { compact: true },
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
  return map;
}

// 家人的點:代表色的圓點加上名字。失去聯絡時變灰。
export function personMarker(person) {
  const dot = el("div", { class: "person-dot" });
  const label = el("div", { class: "person-label" });
  const node = el("div", { class: "person-marker" }, dot, label);
  const marker = new maplibregl.Marker({ element: node, anchor: "bottom" });
  const update = (p) => {
    label.textContent = p.display_name;
    node.classList.toggle("lost", p.status === "lost");
    node.style.setProperty("--person-color", p.color);
  };
  update(person);
  return { marker, update };
}

export function lngLatBounds(points) {
  const b = new maplibregl.LngLatBounds();
  for (const p of points) b.extend([p.lng, p.lat]);
  return b;
}

export function plainMarker(element) {
  return new maplibregl.Marker({ element });
}
