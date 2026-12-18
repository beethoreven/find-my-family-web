// 純計算,不碰畫面也不連網路(tests/ 用 node --test 測)。

// 兩點的大圓距離(公尺),和後端 geo.distance_m 同一個公式。
export function distanceM(a, b) {
  const R = 6371008.8;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// 軌跡回放:時間 t 時的位置。落在兩點之間就照時間比例內插;index 是 t 之前最後一個點。
export function positionAt(points, t) {
  if (!points.length || t < points[0].recorded_at_ms) return null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (t < b.recorded_at_ms) {
      const f = (t - a.recorded_at_ms) / Math.max(1, b.recorded_at_ms - a.recorded_at_ms);
      return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, index: i - 1 };
    }
  }
  const last = points[points.length - 1];
  return { lat: last.lat, lng: last.lng, index: points.length - 1 };
}
