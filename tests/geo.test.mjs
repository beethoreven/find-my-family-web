import assert from "node:assert/strict";
import { test } from "node:test";
import { distanceM, positionAt } from "../js/geo.js";

test("one degree of latitude is about 111 km", () => {
  assert.ok(Math.abs(distanceM({ lat: 25, lng: 121.5 }, { lat: 26, lng: 121.5 }) - 111195) < 50);
});

const pts = [
  { lat: 25.0, lng: 121.0, recorded_at_ms: 1000 },
  { lat: 25.1, lng: 121.0, recorded_at_ms: 2000 },
  { lat: 25.1, lng: 121.2, recorded_at_ms: 4000 },
];

test("before the first point there is no position", () => {
  assert.equal(positionAt(pts, 999), null);
  assert.equal(positionAt([], 5000), null);
});

test("positions are interpolated by time", () => {
  const p = positionAt(pts, 1500);
  assert.equal(p.index, 0);
  assert.ok(Math.abs(p.lat - 25.05) < 1e-9);
  const q = positionAt(pts, 3000);
  assert.equal(q.index, 1);
  assert.ok(Math.abs(q.lng - 121.1) < 1e-9);
});

test("after the last point the position stays at the last point", () => {
  assert.deepEqual(positionAt(pts, 9000), { lat: 25.1, lng: 121.2, index: 2 });
});
