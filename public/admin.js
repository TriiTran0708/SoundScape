/*
 * SoundScape - ADMIN CRUD
 * ----------------------------------------------------------------------------
 * File này được THÊM MỚI, không sửa code cũ. Nó được nạp bằng 1 thẻ
 * <script src="/admin.js"> đặt sau script chính của index.html.
 *
 * - Admin duy nhất: tductri1@gmail.com
 * - Đăng nhập bằng Google OAuth hoặc email + mật khẩu (dùng modal đăng nhập có
 *   sẵn). Cả hai cách đều tạo phiên Supabase có cùng email nên đều được nhận là admin.
 * - Dùng lại Supabase client `sb` do script chính tạo (biến const toàn cục).
 * - Quyền thật sự được Supabase kiểm tra bằng RLS trong supabase/admin.sql
 *   (hàm is_soundscape_admin). Ẩn/hiện giao diện ở đây chỉ là lớp UI.
 *
 * CRUD:
 *   1. songs              : Thêm / Xem / Sửa / Xóa bài hát do admin quản lý.
 *   2. favorites          : Xem / Sửa / Xóa bài yêu thích của mọi user.
 *   3. listening_history  : Xem / Sửa / Xóa lịch sử nghe của mọi user.
 */
(() => {
  "use strict";

  const ADMIN_EMAIL = "tductri1@gmail.com";
  const client = typeof sb !== "undefined" && sb ? sb : null;
  if (!client) {
    console.warn("[admin] Supabase client is not available; admin panel disabled.");
    return;
  }

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmtDate = (v) => {
    if (!v) return "";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? esc(v) : d.toLocaleString();
  };
  const shortId = (v) => (v ? `${String(v).slice(0, 8)}…` : "");

  const admin = {
    user: null,
    isAdmin: false,
    serverVerified: null, // true/false sau khi gọi RPC; null = chưa kiểm tra được
    tab: "songs",
    rows: [],
    editing: null,
    filter: "",
  };

  /* ── STYLE (chỉ áp dụng cho các phần tử có tiền tố .adm-) ── */
  const style = document.createElement("style");
  style.textContent = `
  .adm-hidden{display:none!important}
  .adm-backdrop{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
  .adm-panel{width:min(1100px,100%);max-height:92vh;display:flex;flex-direction:column;background:var(--s1,#151515);color:var(--fg,#eee);border:1px solid var(--ol,#333);border-radius:24px;box-shadow:0 20px 60px rgba(0,0,0,.45);overflow:hidden;font-family:var(--font-b,inherit)}
  .adm-head{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid var(--ol,#333);flex-wrap:wrap}
  .adm-head h2{margin:0;font-size:20px;font-family:var(--font-d,inherit)}
  .adm-badge{font-size:11px;padding:3px 8px;border-radius:999px;background:var(--pri,#7c5cff);color:var(--on-pri,#fff);font-weight:700}
  .adm-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
  .adm-btn{border:1px solid var(--ol,#333);background:var(--s3,#222);color:inherit;border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer}
  .adm-btn:hover{background:var(--s4,#2a2a2a)}
  .adm-btn.on,.adm-btn.pri{background:var(--pri,#7c5cff);color:var(--on-pri,#fff);border-color:transparent}
  .adm-btn.danger{background:#e11d48;color:#fff;border-color:transparent}
  .adm-btn:disabled{opacity:.5;cursor:not-allowed}
  .adm-body{padding:16px 20px;overflow:auto;display:flex;flex-direction:column;gap:14px}
  .adm-msg{font-size:13px;min-height:18px;color:var(--mut,#aaa)}
  .adm-msg.err{color:#fb7185}.adm-msg.ok{color:#34d399}
  .adm-warn{font-size:13px;padding:10px 12px;border-radius:12px;background:rgba(251,191,36,.12);color:#fbbf24;border:1px solid rgba(251,191,36,.35)}
  .adm-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;padding:14px;border:1px solid var(--ol,#333);border-radius:16px;background:var(--s2,#1b1b1b)}
  .adm-form label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--mut,#aaa)}
  .adm-form input{background:var(--bg,#0f0f0f);color:var(--fg,#eee);border:1px solid var(--ol,#333);border-radius:10px;padding:9px 10px;font:inherit;font-size:14px}
  .adm-form .adm-actions{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap}
  .adm-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .adm-toolbar input{flex:1;min-width:180px;background:var(--bg,#0f0f0f);color:var(--fg,#eee);border:1px solid var(--ol,#333);border-radius:999px;padding:9px 14px;font:inherit;font-size:14px}
  .adm-table-wrap{overflow:auto;border:1px solid var(--ol,#333);border-radius:16px}
  .adm-table{width:100%;border-collapse:collapse;font-size:13px}
  .adm-table th,.adm-table td{padding:9px 10px;text-align:left;border-bottom:1px solid var(--ol,#333);vertical-align:middle}
  .adm-table th{position:sticky;top:0;background:var(--s3,#222);font-weight:600;z-index:1}
  .adm-table td img{width:40px;height:40px;object-fit:cover;border-radius:8px;display:block}
  .adm-table td.adm-row-actions{white-space:nowrap;display:flex;gap:6px}
  .adm-empty{padding:24px;text-align:center;color:var(--mut,#aaa)}
  .adm-mono{font-family:ui-monospace,monospace;font-size:12px;color:var(--mut,#aaa)}
  `;
  document.head.appendChild(style);

  /* ── ENTRY POINTS (chỉ hiện với admin) ── */
  const ICON_SHIELD =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.id = "adminMenuBtn";
  menuBtn.className = "adm-hidden";
  menuBtn.innerHTML = `${ICON_SHIELD} Admin panel`;
  document.getElementById("profileMenu")?.appendChild(menuBtn);

  const navBtn = document.createElement("button");
  navBtn.type = "button";
  navBtn.id = "adminNavBtn";
  navBtn.className = "adm-hidden";
  navBtn.setAttribute("aria-label", "Admin panel");
  navBtn.title = "Admin panel";
  navBtn.innerHTML = `${ICON_SHIELD.replace('width="16" height="16" ', "").replace('stroke-width="2"', 'stroke-width="1.8"')}<span>Admin</span>`;
  document.querySelector(".personal-nav")?.appendChild(navBtn);

  [menuBtn, navBtn].forEach((b) =>
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      document.getElementById("profileMenu")?.classList.remove("open");
      openPanel();
    }),
  );

  /* ── PANEL ── */
  const backdrop = document.createElement("div");
  backdrop.className = "adm-backdrop adm-hidden";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-label", "Admin panel");
  backdrop.innerHTML = `
    <div class="adm-panel">
      <div class="adm-head">
        <h2>Admin panel</h2><span class="adm-badge" id="admEmail"></span>
        <div class="adm-tabs">
          <button class="adm-btn" data-adm-tab="songs">Songs</button>
          <button class="adm-btn" data-adm-tab="favorites">Favorites</button>
          <button class="adm-btn" data-adm-tab="history">Listening history</button>
          <button class="adm-btn" data-adm-close aria-label="Close admin panel">✕</button>
        </div>
      </div>
      <div class="adm-body" id="admBody"></div>
    </div>`;
  document.body.appendChild(backdrop);
  const body = backdrop.querySelector("#admBody");

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop || e.target.closest("[data-adm-close]")) closePanel();
    const tab = e.target.closest("[data-adm-tab]");
    if (tab) switchTab(tab.dataset.admTab);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !backdrop.classList.contains("adm-hidden")) closePanel();
  });

  /* ── CẤU HÌNH TỪNG BẢNG ── */
  const TABLES = {
    songs: {
      table: "songs",
      title: "Songs",
      canCreate: true,
      select: "*",
      fields: [
        { key: "title", label: "Title *", required: true },
        { key: "artist", label: "Artist" },
        { key: "album", label: "Album" },
        { key: "mood", label: "Mood (chill / focus / hype…)" },
        { key: "artwork_url", label: "Artwork URL", type: "url" },
        { key: "preview_url", label: "Audio / preview URL", type: "url" },
      ],
      read: (r) => ({ ...r }),
      write: (vals) => ({ ...vals, updated_at: new Date().toISOString() }),
      key: (r) => ({ id: r.id }),
      columns: [
        { h: "", v: (r) => (r.artwork_url ? `<img src="${esc(r.artwork_url)}" alt="">` : "") },
        { h: "Title", v: (r) => esc(r.title) },
        { h: "Artist", v: (r) => esc(r.artist) },
        { h: "Album", v: (r) => esc(r.album) },
        { h: "Mood", v: (r) => esc(r.mood) },
        { h: "Preview", v: (r) => (r.preview_url ? `<a href="${esc(r.preview_url)}" target="_blank" rel="noopener">Open</a>` : "") },
        { h: "Updated", v: (r) => fmtDate(r.updated_at || r.created_at) },
      ],
      search: (r) => `${r.title} ${r.artist} ${r.album} ${r.mood}`,
    },
    favorites: {
      table: "favorites",
      title: "Favorites",
      canCreate: false,
      select: "*",
      jsonCol: "track",
      fields: [
        { key: "title", label: "Track title *", required: true },
        { key: "artist", label: "Artist" },
        { key: "artwork", label: "Artwork URL", type: "url" },
        { key: "preview", label: "Preview URL", type: "url" },
      ],
      read: (r) => ({ ...(r.track || {}) }),
      write: (vals, r) => ({ track: { ...(r.track || {}), ...vals } }),
      key: (r) => (r.id != null ? { id: r.id } : { user_id: r.user_id, track_id: r.track_id }),
      columns: [
        { h: "", v: (r) => (r.track?.artwork ? `<img src="${esc(r.track.artwork)}" alt="">` : "") },
        { h: "Track", v: (r) => esc(r.track?.title) },
        { h: "Artist", v: (r) => esc(r.track?.artist) },
        { h: "User", v: (r) => `<span class="adm-mono" title="${esc(r.user_id)}">${esc(shortId(r.user_id))}</span>` },
        { h: "Track ID", v: (r) => `<span class="adm-mono">${esc(r.track_id)}</span>` },
        { h: "Added", v: (r) => fmtDate(r.created_at) },
      ],
      search: (r) => `${r.track?.title} ${r.track?.artist} ${r.user_id} ${r.track_id}`,
    },
    history: {
      table: "listening_history",
      title: "Listening history",
      canCreate: false,
      select: "*",
      jsonCol: "track_data",
      fields: [
        { key: "title", label: "Track title *", required: true },
        { key: "artist", label: "Artist" },
        { key: "artwork", label: "Artwork URL", type: "url" },
        { key: "preview", label: "Preview URL", type: "url" },
      ],
      read: (r) => ({ ...(r.track_data || {}) }),
      write: (vals, r) => ({ track_data: { ...(r.track_data || {}), ...vals } }),
      key: (r) => {
        if (r.id != null) return { id: r.id };
        const k = { user_id: r.user_id, track_id: r.track_id };
        if (r.created_at) k.created_at = r.created_at;
        return k;
      },
      columns: [
        { h: "", v: (r) => (r.track_data?.artwork ? `<img src="${esc(r.track_data.artwork)}" alt="">` : "") },
        { h: "Track", v: (r) => esc(r.track_data?.title) },
        { h: "Artist", v: (r) => esc(r.track_data?.artist) },
        { h: "User", v: (r) => `<span class="adm-mono" title="${esc(r.user_id)}">${esc(shortId(r.user_id))}</span>` },
        { h: "Track ID", v: (r) => `<span class="adm-mono">${esc(r.track_id)}</span>` },
        { h: "Played", v: (r) => fmtDate(r.created_at) },
      ],
      search: (r) => `${r.track_data?.title} ${r.track_data?.artist} ${r.user_id} ${r.track_id}`,
    },
  };

  /* ── RENDER ── */
  function setMsg(text, kind = "") {
    const el = body.querySelector("#admMsg");
    if (!el) return;
    el.textContent = text || "";
    el.className = `adm-msg ${kind}`;
  }

  function renderForm(cfg) {
    const editing = admin.editing;
    if (!editing && !cfg.canCreate) return "";
    const vals = editing ? cfg.read(editing) : {};
    return `
      <form class="adm-form" id="admForm" novalidate>
        ${cfg.fields
          .map(
            (f) => `<label>${esc(f.label)}<input name="${esc(f.key)}" type="${f.type || "text"}" value="${esc(vals[f.key] ?? "")}" ${f.required ? "required" : ""} autocomplete="off"></label>`,
          )
          .join("")}
        <div class="adm-actions">
          <button class="adm-btn pri" type="submit">${editing ? "Save changes" : `Add ${cfg.title === "Songs" ? "song" : "row"}`}</button>
          ${editing ? '<button class="adm-btn" type="button" data-adm-cancel>Cancel</button>' : ""}
        </div>
      </form>`;
  }

  function renderTable(cfg) {
    const q = admin.filter.trim().toLowerCase();
    const rows = q ? admin.rows.filter((r) => String(cfg.search(r)).toLowerCase().includes(q)) : admin.rows;
    if (!rows.length) return `<div class="adm-table-wrap"><div class="adm-empty">${admin.rows.length ? "No rows match your search." : "No data yet."}</div></div>`;
    return `
      <div class="adm-table-wrap"><table class="adm-table">
        <thead><tr>${cfg.columns.map((c) => `<th>${esc(c.h)}</th>`).join("")}<th>Actions</th></tr></thead>
        <tbody>${rows
          .map((r) => {
            const idx = admin.rows.indexOf(r);
            return `<tr>${cfg.columns.map((c) => `<td>${c.v(r)}</td>`).join("")}
              <td class="adm-row-actions">
                <button class="adm-btn" type="button" data-adm-edit="${idx}">Edit</button>
                <button class="adm-btn danger" type="button" data-adm-del="${idx}">Delete</button>
              </td></tr>`;
          })
          .join("")}</tbody>
      </table></div>`;
  }

  function render() {
    const cfg = TABLES[admin.tab];
    backdrop.querySelectorAll("[data-adm-tab]").forEach((b) => b.classList.toggle("on", b.dataset.admTab === admin.tab));
    backdrop.querySelector("#admEmail").textContent = admin.user?.email || "";
    const warn =
      admin.serverVerified === false
        ? `<div class="adm-warn">Supabase chưa xác nhận quyền admin. Hãy chạy file <b>supabase/admin.sql</b> trong Supabase SQL Editor (và đảm bảo email đã được xác nhận), nếu không các thao tác sẽ bị RLS chặn.</div>`
        : "";
    body.innerHTML = `
      ${warn}
      ${renderForm(cfg)}
      <div class="adm-toolbar">
        <input id="admSearch" type="search" placeholder="Search ${esc(cfg.title.toLowerCase())}…" value="${esc(admin.filter)}">
        <button class="adm-btn" type="button" data-adm-reload>Reload</button>
        <span class="adm-mono">${admin.rows.length} rows</span>
      </div>
      <div class="adm-msg" id="admMsg"></div>
      ${renderTable(cfg)}`;
  }

  /* ── DATA ── */
  async function loadRows() {
    const cfg = TABLES[admin.tab];
    setMsg("Loading…");
    let res = await client.from(cfg.table).select(cfg.select).order("created_at", { ascending: false }).limit(500);
    if (res.error && /created_at/i.test(res.error.message || "")) {
      res = await client.from(cfg.table).select(cfg.select).limit(500);
    }
    if (res.error) {
      admin.rows = [];
      render();
      setMsg(`Load failed: ${res.error.message}`, "err");
      return;
    }
    admin.rows = res.data || [];
    render();
  }

  async function saveForm(form) {
    const cfg = TABLES[admin.tab];
    const vals = {};
    for (const f of cfg.fields) vals[f.key] = String(form.elements[f.key]?.value ?? "").trim();
    const missing = cfg.fields.find((f) => f.required && !vals[f.key]);
    if (missing) {
      setMsg(`${missing.label.replace(" *", "")} is required.`, "err");
      return;
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      let res;
      if (admin.editing) {
        res = await client.from(cfg.table).update(cfg.write(vals, admin.editing)).match(cfg.key(admin.editing)).select();
      } else {
        res = await client.from(cfg.table).insert(cfg.write(vals, {})).select();
      }
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw new Error("No row was changed (blocked by Row Level Security?).");
      const wasEditing = !!admin.editing;
      admin.editing = null;
      await loadRows();
      setMsg(wasEditing ? "Saved." : "Added.", "ok");
    } catch (e) {
      setMsg(`Save failed: ${e?.message || e}`, "err");
    } finally {
      submit.disabled = false;
    }
  }

  async function deleteRow(row) {
    const cfg = TABLES[admin.tab];
    const label = cfg.read(row).title || "this row";
    if (!confirm(`Delete "${label}"? This cannot be undone.`)) return;
    const res = await client.from(cfg.table).delete().match(cfg.key(row)).select();
    if (res.error) {
      setMsg(`Delete failed: ${res.error.message}`, "err");
      return;
    }
    if (!res.data || !res.data.length) {
      setMsg("Nothing was deleted (blocked by Row Level Security?).", "err");
      return;
    }
    if (admin.editing === row) admin.editing = null;
    await loadRows();
    setMsg("Deleted.", "ok");
  }

  body.addEventListener("submit", (e) => {
    if (e.target.id !== "admForm") return;
    e.preventDefault();
    saveForm(e.target);
  });
  body.addEventListener("click", (e) => {
    const edit = e.target.closest("[data-adm-edit]");
    if (edit) {
      admin.editing = admin.rows[Number(edit.dataset.admEdit)] || null;
      render();
      body.querySelector("#admForm input")?.focus();
      return;
    }
    const del = e.target.closest("[data-adm-del]");
    if (del) {
      const row = admin.rows[Number(del.dataset.admDel)];
      if (row) deleteRow(row);
      return;
    }
    if (e.target.closest("[data-adm-cancel]")) {
      admin.editing = null;
      render();
      return;
    }
    if (e.target.closest("[data-adm-reload]")) loadRows();
  });
  body.addEventListener("input", (e) => {
    if (e.target.id !== "admSearch") return;
    admin.filter = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const input = body.querySelector("#admSearch");
    input.focus();
    try { input.setSelectionRange(pos, pos); } catch {}
  });

  function switchTab(tab) {
    if (!TABLES[tab]) return;
    admin.tab = tab;
    admin.editing = null;
    admin.filter = "";
    admin.rows = [];
    render();
    loadRows();
  }

  function openPanel() {
    if (!admin.isAdmin) return;
    backdrop.classList.remove("adm-hidden");
    switchTab(admin.tab);
  }
  function closePanel() {
    backdrop.classList.add("adm-hidden");
  }

  /* ── NHẬN DIỆN ADMIN (Google OAuth hoặc email/mật khẩu) ── */
  async function applyUser(user) {
    admin.user = user;
    admin.isAdmin = !!user && String(user.email || "").toLowerCase() === ADMIN_EMAIL;
    admin.serverVerified = null;
    menuBtn.classList.toggle("adm-hidden", !admin.isAdmin);
    navBtn.classList.toggle("adm-hidden", !admin.isAdmin);
    if (!admin.isAdmin) {
      closePanel();
      return;
    }
    try {
      const { data, error } = await client.rpc("is_soundscape_admin");
      admin.serverVerified = error ? false : data === true;
    } catch {
      admin.serverVerified = false;
    }
    if (!backdrop.classList.contains("adm-hidden")) render();
  }

  client.auth.getSession().then(({ data }) => applyUser(data?.session?.user ?? null));
  // setTimeout: tránh gọi Supabase (rpc) ngay trong callback onAuthStateChange (có thể gây deadlock).
  client.auth.onAuthStateChange((_event, session) => {
    const user = session?.user ?? null;
    setTimeout(() => applyUser(user), 0);
  });
})();
