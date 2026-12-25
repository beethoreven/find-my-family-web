// 後台(只有管理員):家人名單、移出成員的資料、操作紀錄與登入紀錄。
// 這一頁的限制只是畫面;真正擋人的是後端每一支管理員 API 的權限檢查。
import { call } from "./api.js";
import { signOut } from "./auth.js";
import { dateTimeText, el, mountShell } from "./shell.js";

const $ = (id) => document.getElementById(id);

const ANDROID = "android";
const LOGIN_RESULTS = { ok: "成功", not_member: "不在名單", removed: "已移出", account_mismatch: "Google 帳號不符" };
const ACTIONS = {
  add_member: "新增家人", update_member: "修改家人", delete_locations: "刪除位置資料",
  revoke_member_passes: "登出所有裝置", export_locations: "下載位置資料", list_members: "查看名單", audit_page: "查看操作紀錄", login_page: "查看登入紀錄",
  update_app_version: "設定 App 版本", list_app_versions: "查看 App 版本",
};

function flash(text, isError = false) {
  const box = $("flash");
  box.textContent = text;
  box.className = "flash" + (isError ? " error" : "");
  box.hidden = !text;
}

async function guarded(fn) {
  try {
    await fn();
  } catch (e) {
    flash(e.message, true);
  }
}

function download(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function memberRow(m, me, reload) {
  const name = el("input", { value: m.display_name, maxlength: "20", "aria-label": "名字" });
  const color = el("input", { type: "color", value: m.color, "aria-label": "代表色" });
  const admin = el("input", { type: "checkbox", "aria-label": "管理員" });
  admin.checked = m.is_admin;
  admin.disabled = m.is_first_admin;

  const save = el("button", { class: "btn small primary", text: "儲存" });
  save.onclick = () => guarded(async () => {
    await call("PATCH", `/api/v1/admin/members/${m.id}`,
      { display_name: name.value, color: color.value, is_admin: admin.checked });
    flash(`已儲存 ${name.value}`);
    await reload();
  });

  const actions = el("div", { class: "actions" }, save);
  if (m.status === "active") {
    if (!m.is_first_admin) {
      const remove = el("button", { class: "btn small danger", text: "移出" });
      remove.onclick = () => guarded(async () => {
        if (!confirm(`把「${m.display_name}」移出家人名單？\n\n他的所有裝置會立刻登出，不能登入、不能看地圖。他的位置資料會保留，之後由管理員決定是否刪除。`)) return;
        await call("PATCH", `/api/v1/admin/members/${m.id}`, { status: "removed" });
        flash(`已移出 ${m.display_name}`);
        await reload();
      });
      actions.append(remove);
    }
  } else {
    const restore = el("button", { class: "btn small", text: "恢復" });
    restore.onclick = () => guarded(async () => {
      await call("PATCH", `/api/v1/admin/members/${m.id}`, { status: "active" });
      flash(`已恢復 ${m.display_name}。他要重新登入才能使用。`);
      await reload();
    });
    actions.append(restore);
  }
  if (m.status === "active" && m.signed_in_before) {
    const revoke = el("button", { class: "btn small danger", text: "登出他的所有裝置" });
    revoke.onclick = () => guarded(async () => {
      if (!confirm(`登出「${m.display_name}」的所有裝置？\n\n手機掉了時使用。他的手機會停止回報位置，地圖上的位置不會再更新，直到他重新登入。`)) return;
      await call("POST", `/api/v1/admin/members/${m.id}/revoke-passes`);
      if (m.id === me.id) return signOut(); // 登出的是自己:這個瀏覽器的通行證也失效了
      flash(`已登出 ${m.display_name} 的所有裝置。請他重新登入，手機才會繼續回報位置。`);
    });
    actions.append(revoke);
  }
  const exportBtn = el("button", { class: "btn small", text: "下載位置資料" });
  exportBtn.onclick = () => guarded(async () => {
    const data = await call("GET", `/api/v1/admin/members/${m.id}/locations`);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    download(`find-my-family-${m.id}-${stamp}.json`, data);
  });
  actions.append(exportBtn);
  if (m.status === "removed" && m.stored_points > 0) {
    const del = el("button", { class: "btn small danger", text: "刪除位置資料" });
    del.onclick = () => guarded(async () => {
      if (!confirm(`永久刪除「${m.display_name}」的 ${m.stored_points} 筆位置資料？\n\n刪除後無法復原。需要保存的話，先按「下載位置資料」。`)) return;
      const r = await call("DELETE", `/api/v1/admin/members/${m.id}/locations`);
      flash(`已刪除 ${r.deleted} 筆位置資料`);
      await reload();
    });
    actions.append(del);
  }

  if (m.status === "active" && m.signed_in_before) {
    actions.append(el("div", { class: "muted small note", text: "登出所有裝置後，他的手機會停止回報位置，重新登入後才恢復。" }));
  }

  const status = m.status === "active"
    ? (m.signed_in_before ? "使用中" : "還沒登入過")
    : `已移出（${dateTimeText(m.removed_at_ms)}）`;
  return el("tr", { class: m.status === "removed" ? "removed" : "" },
    el("td", {}, name, el("div", { class: "muted small", text: m.email })),
    el("td", {}, color),
    el("td", {}, admin, m.is_first_admin ? el("div", { class: "muted small", text: "第一位管理員" }) : null),
    el("td", { text: status }),
    el("td", { text: String(m.stored_points) }),
    el("td", {}, actions));
}

mountShell({
  adminOnly: true,
  onReady(me) {
    async function loadMembers() {
      const data = await call("GET", "/api/v1/admin/members");
      $("members").replaceChildren(...data.members.map((m) => memberRow(m, me, loadMembers)));
    }

    async function loadAudit() {
      const data = await call("GET", "/api/v1/admin/audit");
      $("audit").replaceChildren(...data.rows.map((r) => {
        const action = ACTIONS[r.action.split(".").pop()] || r.action;
        const result = { ok: "成功", denied: "被拒絕", failed: "失敗" }[r.result] || r.result;
        return el("tr", {}, el("td", { text: dateTimeText(Date.parse(r.at)) }), el("td", { text: r.actor }),
          el("td", { text: action }), el("td", { text: r.target }), el("td", { text: result }));
      }));
    }

    async function loadLogins() {
      const data = await call("GET", "/api/v1/admin/logins");
      $("logins").replaceChildren(...data.rows.map((r) => el("tr", {},
        el("td", { text: dateTimeText(r.at_ms) }), el("td", { text: r.email }),
        el("td", { text: LOGIN_RESULTS[r.result] || r.result }))));
    }

    async function loadVersions() {
      const data = await call("GET", "/api/v1/admin/app-versions");
      const row = data.platforms.find((p) => p.platform === ANDROID);
      const f = $("version-form");
      f.min_version.value = row.min_version;
      f.force_reason.value = row.force_reason;
      f.update_url.value = row.update_url;
      f.update_url.placeholder = row.default_update_url;
      const latest = data.latest_android ? `GitHub 上最新的版本：${data.latest_android}。` : "查不到 GitHub 上的最新版本。";
      const by = row.updated_by ? `上次由 ${row.updated_by} 在 ${dateTimeText(row.updated_at_ms)} 修改。` : "";
      $("version-info").textContent = latest + by;
    }

    $("version-form").onsubmit = (ev) => {
      ev.preventDefault();
      guarded(async () => {
        const f = ev.target;
        await call("PUT", `/api/v1/admin/app-versions/${ANDROID}`, {
          min_version: f.min_version.value.trim(), force_reason: f.force_reason.value, update_url: f.update_url.value.trim(),
        });
        flash(`已儲存：${f.min_version.value.trim()} 以前的 Android App 會被要求更新`);
        await loadVersions();
      });
    };

    $("add").onsubmit = (ev) => {
      ev.preventDefault();
      guarded(async () => {
        const f = ev.target;
        await call("POST", "/api/v1/admin/members", {
          email: f.email.value, display_name: f.display_name.value, color: f.color.value, is_admin: f.is_admin.checked,
        });
        flash(`已新增 ${f.display_name.value}。請他用 ${f.email.value} 的 Google 帳號登入。`);
        f.reset();
        await loadMembers();
      });
    };

    const tabs = { members: loadMembers, audit: loadAudit, logins: loadLogins, versions: loadVersions };
    function show(tab) {
      if (!tabs[tab]) tab = "members";
      for (const b of document.querySelectorAll("#tabs button")) b.classList.toggle("active", b.dataset.tab === tab);
      for (const name of Object.keys(tabs)) $(`tab-${name}`).hidden = name !== tab;
      history.replaceState(null, "", `?tab=${tab}`);
      guarded(tabs[tab]);
    }
    $("tabs").onclick = (ev) => {
      const b = ev.target.closest("button");
      if (b) show(b.dataset.tab);
    };
    show(new URLSearchParams(location.search).get("tab"));
  },
});
