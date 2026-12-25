// 三個頁面的內容安全政策要一致,而且只允許自己的後端、地圖圖磚與 Google 登入。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root), "utf8");
const csp = (html) => html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
const PAGES = ["index.html", "trail.html", "admin.html"];

test("every page has the same CSP", () => {
  const policies = PAGES.map((p) => csp(read(p)));
  assert.equal(new Set(policies).size, 1);
});

test("connect-src covers the configured backend and map tiles and nothing else", () => {
  const config = read("js/config.js");
  const apiOrigin = new URL(config.match(/apiBase:\s*"([^"]+)"/)[1]).origin;
  const tilesOrigin = new URL(config.match(/mapStyle:\s*"([^"]+)"/)[1]).origin;
  const connect = csp(read("index.html")).split(";").map((s) => s.trim()).find((s) => s.startsWith("connect-src"));
  assert.deepEqual(connect.split(/\s+/).slice(1).sort(),
    ["'self'", apiOrigin, tilesOrigin, "https://accounts.google.com/gsi/"].sort());
});

test("both sign-out-everywhere buttons say that the phone stops reporting", () => {
  const page = read("index.html");
  const beside = page.slice(page.indexOf('id="sign-out-all"'), page.indexOf('id="sign-out-all-error"'));
  assert.match(beside, /停止回報位置，重新登入後才會恢復/);
  const row = read("js/admin.js").split("function memberRow")[1].split("mountShell(")[0];
  assert.match(row, /登出他的所有裝置/);
  assert.match(row, /note", text: "[^"]*停止回報位置，重新登入後才恢復/);
});

test("no inline scripts and no innerHTML", () => {
  for (const p of PAGES) assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(read(p)), p);
  for (const f of ["api.js", "auth.js", "shell.js", "map.js", "home.js", "trail.js", "admin.js", "reporter.js", "geo.js"]) {
    assert.ok(!/\.(innerHTML|outerHTML)\b|insertAdjacentHTML/.test(read("js/" + f)), f);
  }
});
