import * as data from "./data.js";

const TYPES = { d2: "2D 網頁", d3: "3D 網頁", xr: "WebXR 頭盔", apk: "Quest APK" };
const TAGCLS = { d2: "", d3: "d3", xr: "xr", apk: "apk" };
const $ = s => document.querySelector(s);
const app = $("#app"), hdr = $("#hdr");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hueOf = id => Math.round([...String(id)].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) * 137.508) % 360;
const safeUrl = u => /^https:\/\//.test(u || "") ? u : "";

let games = [], user = null, filter = "all", q = "", loaded = false;

if (data.mode === "demo") {
  $("#mode").hidden = false; $("#mode").textContent = "示範模式";
  $("#foot").textContent = "示範模式：作品、組別、組員皆為假資料；登入與上傳只存在這個瀏覽器。填入 firebase-config.js 後即改用 Firebase。";
}

/* ---------- 封面：有 coverUrl 用圖片，載入失敗或沒有就畫 SVG ---------- */
function art(g, uid) {
  const h = hueOf(g.id), id = "c" + uid;
  const hills = [0, 1, 2].map(i => { const y = 62 + i * 12; return `<path d="M0 ${y} Q 25 ${y - 14 - i * 3} 50 ${y - 4} T 100 ${y - 8} V100 H0Z" fill="hsl(${h} 45% ${18 + i * 8}%)" opacity="${.35 + i * .22}"/>`; }).join("");
  const mark = { d2: '<rect x="44" y="34" width="12" height="12" rx="2" fill="#e5c687"/>', d3: '<path d="M50 28 L62 35 L62 49 L50 56 L38 49 L38 35Z" fill="none" stroke="#e5c687" stroke-width="2"/><path d="M38 35 L50 42 L62 35 M50 42 V56" fill="none" stroke="#e5c687" stroke-width="1.4"/>', xr: '<rect x="36" y="34" width="28" height="15" rx="6" fill="none" stroke="#7fd0d0" stroke-width="2.4"/><circle cx="44" cy="41.5" r="3" fill="#7fd0d0"/><circle cx="56" cy="41.5" r="3" fill="#7fd0d0"/>', apk: '<rect x="40" y="30" width="20" height="26" rx="3" fill="none" stroke="#f0a090" stroke-width="2"/><path d="M50 36 V48 M45 44 L50 49 L55 44" stroke="#f0a090" stroke-width="2" fill="none"/>' }[g.type] || "";
  return `<svg viewBox="0 0 100 62.5" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${id}" cx="70%" cy="10%" r="90%"><stop offset="0" stop-color="hsl(${h} 55% 42%)"/><stop offset="1" stop-color="#071726"/></radialGradient></defs><rect width="100" height="62.5" fill="url(#${id})"/><circle cx="78" cy="14" r="6" fill="hsl(${h} 70% 80%)" opacity=".5"/><g transform="translate(0,-37.5)">${hills}</g>${mark}</svg>`;
}
const cover = (g, uid) => art(g, uid) + (safeUrl(g.coverUrl) ? `<img src="${esc(g.coverUrl)}" alt="" loading="lazy" onerror="this.remove()">` : "");
const tag = t => `<span class="tag ${TAGCLS[t] || ""}">${TYPES[t] || esc(t)}</span>`;

function setNav(k) { document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === k)); }

/* ---------- 列表 ---------- */
function renderHome() {
  setNav("home");
  hdr.innerHTML = `<h1>課堂 Unity 作品展示館</h1><p class="sub">各組的 2D、3D 與 VR 作品都在這裡。網頁版可直接試玩，WebXR 作品用 Quest 瀏覽器開啟即可進入頭盔。</p>`;
  if (!loaded) { app.innerHTML = `<div class="loading">載入作品中…</div>`; return; }
  const n = k => k === "all" ? games.length : games.filter(g => g.type === k).length;
  app.innerHTML = `<div class="bar" role="toolbar" aria-label="篩選">${["all", ...Object.keys(TYPES)].map(k => `<button class="chip" data-f="${k}" aria-pressed="${filter === k}">${k === "all" ? "全部" : TYPES[k]} ${n(k)}</button>`).join("")}<input class="search" id="q" type="search" placeholder="搜尋作品、組別或組員" value="${esc(q)}" aria-label="搜尋"></div><div class="grid" id="grid"></div>`;
  drawGrid();
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { filter = b.dataset.f; renderHome(); });
  $("#q").oninput = e => { q = e.target.value; drawGrid(); };
}
function drawGrid() {
  const k = q.trim().toLowerCase();
  const list = games.filter(g => (filter === "all" || g.type === filter) && (!k || [g.title, g.groupName, ...(g.members || [])].join(" ").toLowerCase().includes(k)));
  $("#grid").innerHTML = list.length ? list.map(g => `<a class="card" href="#game-${esc(g.id)}"><div class="cover">${cover(g, "l" + esc(g.id))}</div><div class="cbody"><b>${esc(g.title)}</b><div class="meta">${esc(g.groupName)}・${esc((g.members || []).join("、"))}</div><div class="tags">${tag(g.type)}</div></div></a>`).join("")
    : `<div class="empty">${games.length ? "沒有符合的作品。換個關鍵字或篩選看看。" : "還沒有任何作品，等各組上傳。"}</div>`;
}

/* ---------- 播放頁 ---------- */
function qrSvg(text) {
  try { const qr = qrcode(0, "M"); qr.addData(text); qr.make(); return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  catch (e) { return '<span style="color:#071726;font-size:12px">QR 無法產生</span>'; }
}
function renderGame(id) {
  setNav("home");
  if (!loaded) { app.innerHTML = `<div class="loading">載入中…</div>`; return; }
  const g = games.find(x => x.id === id); if (!g) { location.hash = "home"; return; }
  const itch = safeUrl(g.itchUrl), embed = /^https:\/\/itch\.io\/embed-upload\/\d+/.test(g.embedUrl || "") ? g.embedUrl : "";
  hdr.innerHTML = `<div class="hrow"><div><h1>${esc(g.title)}</h1><p class="sub">${esc(g.groupName)}｜${esc(g.desc)}</p></div><div class="acts"><a class="btn b-dark" href="#home">← 返回作品列表</a>${g.type !== "apk" && itch ? `<a class="btn b-gold" href="${esc(itch)}" target="_blank" rel="noopener">全螢幕開啟 ↗</a>` : ""}${g.type === "xr" ? `<a class="btn b-xr" href="#game-${esc(g.id)}" id="jump">在頭盔中開啟</a>` : ""}</div></div>`;
  let stage;
  if (g.type === "apk") {
    stage = `<div class="inner"><div class="big">Quest 原生 APK 作品</div><p>這個作品無法在網頁上執行。請到 itch.io 下載 APK，用 SideQuest 或開發者模式安裝到頭盔。</p>${itch ? `<a class="btn b-gold" href="${esc(itch)}" target="_blank" rel="noopener">前往 itch.io 下載 ↗</a>` : ""}</div>`;
  } else if (embed && g.type !== "xr") {
    stage = `<iframe src="${esc(embed)}" title="${esc(g.title)}" allow="autoplay; fullscreen; xr-spatial-tracking; gamepad" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>`;
  } else {
    const xr = g.type === "xr" && itch ? `<div class="xrbox" id="xr"><div class="qr">${qrSvg(itch)}</div><div><b>戴上頭盔掃描或輸入網址</b><p class="note" style="color:#b9c8d6;margin:4px 0">用 Meta Quest 瀏覽器開啟後，按畫面上的「進入 VR」。</p><div class="url">${esc(itch)}</div></div></div>` : "";
    stage = `<div class="inner"><div class="big">${g.type === "xr" ? "WebXR 頭盔作品" : "按下方按鈕開始遊玩"}</div><p>${g.type === "xr" ? "VR 作品直接在 itch.io 頁面開啟最穩定（避免多層嵌入擋掉頭盔權限）。電腦上也能先預覽 3D 畫面。" : "這組尚未提供 itch.io 嵌入網址，請用「全螢幕開啟」到 itch.io 遊玩。"}</p>${xr}${itch ? `<a class="btn b-gold" href="${esc(itch)}" target="_blank" rel="noopener">前往 itch.io 遊玩 ↗</a>` : ""}</div>`;
  }
  const ctrl = (g.controls || []).slice(0, 4);
  app.innerHTML = `<div class="guide">${ctrl.length ? ctrl.map((c, i) => `<div class="gi"><div class="n">0${i + 1}</div><b>${esc(c.action)}</b><span>${esc(c.keys)}</span></div>`).join("") : '<div class="gi"><div class="n">01</div><b>尚未填寫操作說明</b><span>請該組補上。</span></div>'}</div>
  <div class="stage">${embed && g.type !== "xr" && g.type !== "apk" ? "" : `<svg class="bgart" viewBox="0 0 100 62.5" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art(g, "s" + esc(g.id)).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>`}${stage}</div>
  <div class="info"><section><h3>組員</h3><ul>${(g.members || []).map(m => `<li>${esc(m)}</li>`).join("") || "<li>未填寫</li>"}</ul></section><section><h3>素材與授權</h3><ul>${(g.assets || []).map(m => `<li>${esc(m)}</li>`).join("") || "<li>未填寫</li>"}</ul></section><section><h3>技術資訊</h3><ul><li>類型：${TYPES[g.type] || esc(g.type)}</li><li>引擎：${esc(g.unity || "未填寫")}</li>${itch ? `<li><a href="${esc(itch)}" target="_blank" rel="noopener">itch.io 頁面 ↗</a></li>` : ""}</ul></section></div>`;
  const j = $("#jump"); if (j) j.onclick = e => { e.preventDefault(); const t = $("#xr"); if (t) t.scrollIntoView({ behavior: "smooth", block: "center" }); };
}

/* ---------- 上傳 ---------- */
function renderUpload() {
  setNav("upload");
  hdr.innerHTML = `<h1>組別作品上傳</h1><p class="sub">用學校帳號登入後填寫作品資料，送出即出現在作品列表。遊戲本體請先上傳到 itch.io，再貼上連結。</p>`;
  if (!user) {
    const demo = data.mode === "demo";
    app.innerHTML = `<div class="form"><div class="login"><h2>登入</h2>${demo
      ? `<p class="note">示範模式：選擇身分模擬登入。正式版會用 @${esc(data.SCHOOL_DOMAIN)} 的 Google 帳號登入，系統依名單自動對應組別。</p><label>身分<select id="grp">${data.GROUPS.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}<option value="admin">管理員</option></select></label>`
      : `<p class="note">請使用 @${esc(data.SCHOOL_DOMAIN)} 學校 Google 帳號登入，系統會依名單自動對應你的組別。</p>`}
      <button class="btn b-gold" id="login">以學校 Google 帳號登入</button><div class="err" id="err" role="alert"></div></div></div>`;
    $("#login").onclick = async () => { try { await data.signIn(demo ? $("#grp").value : undefined); } catch (e) { $("#err").textContent = "登入失敗：" + (e.code || e.message); } };
    return;
  }
  if (user.error) {
    app.innerHTML = `<div class="form"><div class="login"><h2>無法上傳</h2><p>${esc(user.email)}</p><div class="err">${esc(user.error)}</div><button class="btn b-ghost" id="out">登出換帳號</button></div></div>`;
    $("#out").onclick = () => data.signOut(); return;
  }
  const admin = user.role === "admin";
  const editId = admin ? (sessionStorage.getItem("sc-edit") || data.GROUPS[0].id) : user.group;
  const mine = games.find(g => g.id === editId) || {};
  const c = (mine.controls && mine.controls.length ? mine.controls : [{ action: "", keys: "" }, { action: "", keys: "" }]);
  app.innerHTML = `<form class="form" id="f" novalidate>
   <div class="who"><span>已登入：<b>${esc(user.email)}</b>（${esc(admin ? "管理員" : user.groupName)}）</span><button type="button" class="btn b-ghost" id="out">登出</button></div>
   ${admin ? `<label>編輯哪一組<select id="edit">${data.GROUPS.map(g => `<option value="${esc(g.id)}" ${g.id === editId ? "selected" : ""}>${esc(g.name)}${games.some(x => x.id === g.id) ? "（已上傳）" : ""}</option>`).join("")}</select></label>` : ""}
   ${mine.title ? `<p class="note">這組已有作品，送出會更新原本的資料。</p>` : ""}
   <label>作品名稱<input type="text" id="title" maxlength="60" value="${esc(mine.title || "")}" required></label>
   <label>簡介 <small>一兩句話，會顯示在頁首（300 字內）</small><textarea id="desc" maxlength="300">${esc(mine.desc || "")}</textarea></label>
   <div><div style="font-weight:500;margin-bottom:6px">作品類型</div><div class="radios">${Object.keys(TYPES).map(k => `<label><input type="radio" name="type" value="${k}" ${(mine.type || "d2") === k ? "checked" : ""}>${TYPES[k]}</label>`).join("")}</div></div>
   <label>itch.io 作品網址 <small>APK 作品填下載頁；WebXR 作品會自動產生頭盔用 QR code</small><input type="url" id="itch" placeholder="https://帳號.itch.io/遊戲名稱" value="${esc(mine.itchUrl || "")}"></label>
   <label>itch.io 嵌入網址（選填，2D / 3D 網頁版用） <small>itch.io 作品頁 → Edit game → Distribute → Embed game，複製 iframe 裡 https://itch.io/embed-upload/… 那段</small><input type="url" id="embed" placeholder="https://itch.io/embed-upload/1234567" value="${esc(mine.embedUrl || "")}"></label>
   <div class="row2"><label>封面圖片網址（選填） <small>在 itch.io 作品頁封面圖按右鍵「複製圖片網址」</small><input type="url" id="cover" placeholder="https://img.itch.zone/…" value="${esc(mine.coverUrl || "")}"></label><div class="coverprev" id="cprev"></div></div>
   <div class="row2"><label>組員 <small>用頓號或逗號分隔</small><input type="text" id="members" value="${esc((mine.members || []).join("、"))}"></label><label>Unity 版本<input type="text" id="unity" value="${esc(mine.unity || "")}" placeholder="例如 Unity 6.3"></label></div>
   <div class="ctl"><div style="font-weight:500">操作說明 <small style="font-weight:400;color:var(--mute)">最多 4 項，會變成播放頁的 01–04</small></div><div id="ctls">${c.map(ctlRow).join("")}</div><button type="button" class="btn b-ghost" id="addc" style="justify-self:start">＋ 新增一項</button></div>
   <label>素材與授權 <small>一行一項</small><textarea id="assets">${esc((mine.assets || []).join("\n"))}</textarea></label>
   <div class="err" id="err" role="alert"></div>
   <div class="acts"><button class="btn b-gold" type="submit" id="send">送出作品</button>${mine.title ? `<a class="btn b-ghost" href="#game-${esc(editId)}">查看目前頁面</a>` : ""}${admin && mine.title ? `<button type="button" class="btn b-ghost" id="del">刪除這組作品</button>` : ""}</div>
   ${admin ? adminPanel() : ""}
  </form>`;
  $("#out").onclick = () => data.signOut();
  if (admin) {
    $("#edit").onchange = e => { sessionStorage.setItem("sc-edit", e.target.value); renderUpload(); };
    $("#imp").onclick = doImport;
    const d = $("#del"); if (d) d.onclick = () => { if (d.dataset.ok) { data.deleteGame(editId).then(refresh).then(() => toast("已刪除")); } else { d.dataset.ok = 1; d.textContent = "再按一次確認刪除"; } };
  }
  const prev = () => { const fake = { id: editId, type: app.querySelector("input[name=type]:checked").value, coverUrl: $("#cover").value.trim() }; $("#cprev").innerHTML = cover(fake, "p"); };
  $("#cover").oninput = prev; app.querySelectorAll("input[name=type]").forEach(r => r.onchange = prev); prev();
  const bindX = () => app.querySelectorAll(".x").forEach(b => b.onclick = () => { b.parentElement.remove(); toggleAdd(); });
  const toggleAdd = () => { $("#addc").hidden = $("#ctls").children.length >= 4; };
  $("#addc").onclick = () => { $("#ctls").insertAdjacentHTML("beforeend", ctlRow({ action: "", keys: "" })); bindX(); toggleAdd(); };
  bindX(); toggleAdd();
  $("#f").onsubmit = async e => {
    e.preventDefault();
    const err = $("#err"), v = id => $(id).value.trim();
    const title = v("#title"), itch = v("#itch"), embed = v("#embed"), cov = v("#cover");
    if (!title) { err.textContent = "請填寫作品名稱。"; $("#title").focus(); return; }
    if (!/^https:\/\/[a-z0-9-]+\.itch\.io\/\S+/i.test(itch)) { err.textContent = "請貼上 itch.io 的作品網址（https://帳號.itch.io/遊戲名稱）。"; $("#itch").focus(); return; }
    if (embed && !/^https:\/\/itch\.io\/embed-upload\/\d+/.test(embed)) { err.textContent = "嵌入網址格式應為 https://itch.io/embed-upload/數字。"; $("#embed").focus(); return; }
    if (cov && !/^https:\/\//.test(cov)) { err.textContent = "封面圖片網址要以 https:// 開頭。"; $("#cover").focus(); return; }
    const payload = {
      title, desc: v("#desc"), type: app.querySelector("input[name=type]:checked").value,
      itchUrl: itch.toLowerCase().startsWith("https://") ? itch.replace(/^https:\/\/([^/]+)/i, (m, h) => "https://" + h.toLowerCase()) : itch,
      embedUrl: embed, coverUrl: cov,
      members: v("#members").split(/[、,，]\s*/).map(s => s.trim()).filter(Boolean).slice(0, 10),
      unity: v("#unity"),
      assets: v("#assets").split("\n").map(s => s.trim()).filter(Boolean).slice(0, 20),
      controls: [...app.querySelectorAll(".ctlrow")].map(r => { const [a, b] = r.querySelectorAll("input"); return { action: a.value.trim(), keys: b.value.trim() }; }).filter(r => r.action).slice(0, 4)
    };
    $("#send").disabled = true; err.textContent = "";
    try { await data.saveGame(editId, payload, user); await refresh(); toast("已送出，作品列表已更新"); location.hash = "game-" + editId; }
    catch (ex) { err.textContent = "送出失敗：" + (ex.code === "permission-denied" ? "沒有權限（只能編輯自己的組別，或資料格式不符）。" : ex.message); $("#send").disabled = false; }
  };
}
const ctlRow = r => `<div class="ctlrow"><input type="text" placeholder="動作，例如 移動" value="${esc(r.action)}" aria-label="動作" maxlength="20"><input type="text" placeholder="按鍵，例如 WASD / 左搖桿" value="${esc(r.keys)}" aria-label="按鍵" maxlength="40"><button type="button" class="x" aria-label="移除這項">✕</button></div>`;

function adminPanel() {
  return `<div class="admin"><b>管理員：匯入組別名單</b><p class="note" style="margin:0">一行一位，格式：<code>email,組別id</code>，要設管理員就在後面加 <code>,admin</code>。組別 id：${data.GROUPS.map(g => esc(g.id) + "=" + esc(g.name)).join("、")}</p><textarea id="roster" placeholder="b1234567@${esc(data.SCHOOL_DOMAIN)},g1&#10;b7654321@${esc(data.SCHOOL_DOMAIN)},g2"></textarea><div class="acts"><button type="button" class="btn b-dark" id="imp">匯入名單</button></div><div class="note" id="impmsg"></div></div>`;
}
async function doImport() {
  const ids = new Set(data.GROUPS.map(g => g.id)), bad = [], rows = [];
  $("#roster").value.split("\n").map(s => s.trim()).filter(Boolean).forEach((line, i) => {
    const [email, group, role] = line.split(/\s*,\s*/);
    if (!/^[^@\s]+@[^@\s]+$/.test(email || "") || !ids.has(group)) bad.push(i + 1);
    else rows.push({ email: email.toLowerCase(), group, role: role === "admin" ? "admin" : "student" });
  });
  if (bad.length) { $("#impmsg").textContent = `第 ${bad.join("、")} 行格式不對，請修正後再匯入。`; return; }
  if (!rows.length) { $("#impmsg").textContent = "沒有可匯入的資料。"; return; }
  try { const n = await data.importRoster(rows); $("#impmsg").textContent = `已匯入 ${n} 位。`; } catch (e) { $("#impmsg").textContent = "匯入失敗：" + e.message; }
}

let tt; function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2200); }

function route() {
  const h = location.hash.slice(1);
  if (h === "upload") renderUpload();
  else if (h.startsWith("game-")) renderGame(h.slice(5));
  else renderHome();
}
async function refresh() {
  try { games = await data.listGames(); } catch (e) { app.innerHTML = `<div class="empty">作品載入失敗：${esc(e.message)}</div>`; return; }
  loaded = true;
}
window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
data.onAuth(u => { user = u; if (location.hash === "#upload") route(); });
route();
refresh().then(route);
