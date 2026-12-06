import { SHEET_CSV_URL, FORM_URL } from "./config.js";

const TYPES = { d2: "2D 網頁", d3: "3D 網頁", xr: "WebXR 頭盔", apk: "Quest APK" };
const TAGCLS = { d2: "", d3: "d3", xr: "xr", apk: "apk" };
const $ = s => document.querySelector(s);
const app = $("#app"), hdr = $("#hdr");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hueOf = id => Math.round([...String(id)].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) * 137.508) % 360;
const httpsUrl = u => /^https:\/\/\S+$/.test(u || "") ? u : "";

// 「展示清單」分頁的欄位標題 → 程式欄位
const COLS = { "組別": "group", "上架": "live", "itch網址": "itchUrl", "嵌入網址": "embedUrl", "封面網址": "coverUrl",
  "作品名稱": "title", "一句話簡介": "tagline", "完整介紹": "desc", "作品形式": "type", "遊戲類型": "genre",
  "標籤": "tags", "畫面尺寸": "view", "操作說明": "controls", "組員": "members", "Unity版本": "unity", "素材授權": "assets" };

// 示範資料（SHEET_CSV_URL 留空時使用）
const SAMPLE = `組別,上架,itch網址,嵌入網址,封面網址,作品名稱,一句話簡介,完整介紹,作品形式,遊戲類型,標籤,畫面尺寸,操作說明,組員,Unity版本,素材授權
第 1 組,TRUE,https://example.itch.io/guishan,,,龜山島守望,駕駛小船繞行龜山島，收集漁獲避開浪花,"2D 橫向卷軸遊戲。玩家駕駛小船繞行龜山島，在浪花與礁石間收集漁獲，挑戰最高分。",2D 網頁,動作 Action,"2D, 宜蘭",960x600,"移動：方向鍵 / WASD
撒網：空白鍵
暫停：Esc",王小明、林怡君、陳柏宇,Unity 6.3,"Kenney 2D 素材（CC0）
自製背景音樂"
第 2 組,TRUE,https://example.itch.io/dongshan,,,冬山河夜遊,夜間划船點亮冬山河的水燈,第三人稱划船探索冬山河，夜間點亮水燈完成任務。,3D 網頁,冒險 Adventure,"3D, 宜蘭",1280x720,"移動：WASD
視角：滑鼠拖曳
互動：E 鍵",張家豪、吳佩珊、黃冠廷、李思妤,Unity 6.3,"Poly Haven 材質（CC0）
Quaternius 模型（CC0）"
第 3 組,TRUE,https://example.itch.io/taipingshan-vr,,,太平山伐木場 VR,在 VR 中體驗太平山林業歷史,在 VR 中操作蹦蹦車與運材索道，體驗太平山林業歷史。,WebXR 頭盔,模擬 Simulation,"VR, WebXR",1280x720,"移動：左搖桿
抓取：握把鍵 Grip
選取：扳機 Trigger",劉宇軒、蔡宜庭、鄭凱文,Unity 6.3 + WebXR Export,"WebXR Export（Apache-2.0）
自製模型"
第 4 組,FALSE,,,,宜大圖書館密室,從圖書館三樓找出線索逃出密室,第一人稱解謎。,3D 網頁,解謎 Puzzle,3D,1280x720,移動：WASD,許雅婷、楊承翰、周子晴,Unity 2022.3 LTS,Unity Asset Store 免費素材
第 6 組,TRUE,https://example.itch.io/mr-archery,,,混合實境射箭場,在自己房間裡架設箭靶的 MR 射箭,利用 Quest 3 透視功能在房間裡架設箭靶的 MR 射箭遊戲。,Quest APK,運動 Sports,"MR, Quest 3",,"拉弓：雙手握把
放箭：放開扳機
選單：Menu 鍵",邱冠宇、郭芷涵、曾柏翰,Unity 6.3 + Meta XR SDK,"Meta XR SDK
自製音效"`;

/* ---------- CSV 解析（支援引號、逗號、換行） ---------- */
function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ""));
}
const typeOf = s => { s = (s || "").toLowerCase(); return s.includes("apk") ? "apk" : s.includes("webxr") || s.includes("頭盔") || s.includes("vr") ? "xr" : s.includes("3d") ? "d3" : "d2"; };
// 嵌入網址：可直接貼 iframe 程式碼；只接受 itch.io 的「遊戲」嵌入（embed-upload 或 html-classic.itch.zone）
function embedOf(v) {
  v = (v || "").trim();
  const m = v.match(/src\s*=\s*["']([^"']+)["']/i); if (m) v = m[1];
  v = v.replace(/&amp;/g, "&");
  return /^https:\/\/(itch\.io\/embed-upload\/\d+|html(-classic)?\.itch\.zone\/html\/\d+\/)/.test(v) ? v : "";
}
const lines = s => (s || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean);
function toGames(rows) {
  if (!rows.length) return [];
  const head = rows[0].map(h => COLS[h.replace(/\s+/g, "")] || COLS[h.trim()] || "");
  return rows.slice(1).map((r, i) => {
    const o = {}; head.forEach((k, j) => { if (k) o[k] = (r[j] || "").trim(); });
    const num = (o.group || "").match(/\d+/);
    return {
      id: num ? "g" + num[0] : "r" + (i + 1),
      live: /^(true|✓|v|是|yes|1)$/i.test(o.live || ""),
      groupName: o.group || "", title: o.title || "", tagline: o.tagline || "", desc: o.desc || "",
      type: typeOf(o.type), genre: o.genre || "", unity: o.unity || "",
      itchUrl: httpsUrl(o.itchUrl), embedUrl: embedOf(o.embedUrl),
      coverUrl: /^(https:\/\/\S+|covers\/[\w.-]+)$/.test(o.coverUrl || "") ? o.coverUrl : "",
      members: (o.members || "").split(/[、,，\n]\s*/).map(x => x.trim()).filter(Boolean),
      assets: lines(o.assets),
      controls: lines(o.controls).map(l => { const m = l.match(/^(.+?)[：:]\s*(.+)$/); return m ? { action: m[1].trim(), keys: m[2].trim() } : { action: l, keys: "" }; })
    };
  }).filter(g => g.title && g.live);
}

/* ---------- 畫面 ---------- */
let games = [], filter = "all", q = "", loaded = false, loadErr = "";
const demo = !SHEET_CSV_URL;
if (demo) { $("#mode").hidden = false; $("#mode").textContent = "示範模式"; $("#foot").textContent = "示範模式：以下為假資料。在 config.js 填入試算表的 CSV 網址後即顯示正式作品。"; }
if (httpsUrl(FORM_URL)) { const f = $("#formLink"); f.href = FORM_URL; f.hidden = false; }

function art(g, uid) {
  const h = hueOf(g.id), id = "c" + uid;
  const hills = [0, 1, 2].map(i => { const y = 62 + i * 12; return `<path d="M0 ${y} Q 25 ${y - 14 - i * 3} 50 ${y - 4} T 100 ${y - 8} V100 H0Z" fill="hsl(${h} 45% ${18 + i * 8}%)" opacity="${.35 + i * .22}"/>`; }).join("");
  const mark = { d2: '<rect x="44" y="34" width="12" height="12" rx="2" fill="#e5c687"/>', d3: '<path d="M50 28 L62 35 L62 49 L50 56 L38 49 L38 35Z" fill="none" stroke="#e5c687" stroke-width="2"/><path d="M38 35 L50 42 L62 35 M50 42 V56" fill="none" stroke="#e5c687" stroke-width="1.4"/>', xr: '<rect x="36" y="34" width="28" height="15" rx="6" fill="none" stroke="#7fd0d0" stroke-width="2.4"/><circle cx="44" cy="41.5" r="3" fill="#7fd0d0"/><circle cx="56" cy="41.5" r="3" fill="#7fd0d0"/>', apk: '<rect x="40" y="30" width="20" height="26" rx="3" fill="none" stroke="#f0a090" stroke-width="2"/><path d="M50 36 V48 M45 44 L50 49 L55 44" stroke="#f0a090" stroke-width="2" fill="none"/>' }[g.type] || "";
  return `<svg viewBox="0 0 100 62.5" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${id}" cx="70%" cy="10%" r="90%"><stop offset="0" stop-color="hsl(${h} 55% 42%)"/><stop offset="1" stop-color="#071726"/></radialGradient></defs><rect width="100" height="62.5" fill="url(#${id})"/><circle cx="78" cy="14" r="6" fill="hsl(${h} 70% 80%)" opacity=".5"/><g transform="translate(0,-37.5)">${hills}</g>${mark}</svg>`;
}
const cover = (g, uid) => art(g, uid) + (g.coverUrl ? `<img src="${esc(g.coverUrl)}" alt="" loading="lazy" onerror="this.remove()">` : "");
const tag = t => `<span class="tag ${TAGCLS[t] || ""}">${TYPES[t] || esc(t)}</span>`;

function renderHome() {
  hdr.innerHTML = `<h1>課堂 Unity 作品展示館</h1><p class="sub">各組的 2D、3D 與 VR 作品都在這裡。網頁版可直接試玩，WebXR 作品用 Quest 瀏覽器開啟即可進入頭盔。</p>`;
  if (!loaded) { app.innerHTML = `<div class="loading">載入作品中…</div>`; return; }
  if (loadErr) { app.innerHTML = `<div class="empty">作品清單載入失敗：${esc(loadErr)}<br>請稍後重新整理。</div>`; return; }
  const n = k => k === "all" ? games.length : games.filter(g => g.type === k).length;
  app.innerHTML = `<div class="bar" role="toolbar" aria-label="篩選">${["all", ...Object.keys(TYPES)].map(k => `<button class="chip" data-f="${k}" aria-pressed="${filter === k}">${k === "all" ? "全部" : TYPES[k]} ${n(k)}</button>`).join("")}<input class="search" id="q" type="search" placeholder="搜尋作品、組別或組員" value="${esc(q)}" aria-label="搜尋"></div><div class="grid" id="grid"></div>`;
  drawGrid();
  app.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { filter = b.dataset.f; renderHome(); });
  $("#q").oninput = e => { q = e.target.value; drawGrid(); };
}
function drawGrid() {
  const k = q.trim().toLowerCase();
  const list = games.filter(g => (filter === "all" || g.type === filter) && (!k || [g.title, g.groupName, ...g.members].join(" ").toLowerCase().includes(k)));
  $("#grid").innerHTML = list.length ? list.map(g => `<a class="card" href="#game-${esc(g.id)}"><div class="cover">${cover(g, "l" + esc(g.id))}</div><div class="cbody"><b>${esc(g.title)}</b><div class="meta">${esc(g.groupName)}・${esc(g.members.join("、"))}</div><div class="tags">${tag(g.type)}</div></div></a>`).join("")
    : `<div class="empty">${games.length ? "沒有符合的作品。換個關鍵字或篩選看看。" : "作品陸續上架中。"}</div>`;
}

function qrSvg(text) {
  try { const qr = qrcode(0, "M"); qr.addData(text); qr.make(); return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  catch (e) { return '<span style="color:#071726;font-size:12px">QR 無法產生</span>'; }
}
function renderGame(id) {
  if (!loaded) { app.innerHTML = `<div class="loading">載入中…</div>`; return; }
  const g = games.find(x => x.id === id); if (!g) { location.hash = "home"; return; }
  const itch = g.itchUrl, embed = g.embedUrl;
  hdr.innerHTML = `<div class="hrow"><div><h1>${esc(g.title)}</h1><p class="sub">${esc(g.groupName)}｜${esc(g.tagline || g.desc)}</p></div><div class="acts"><a class="btn b-dark" href="#home">← 返回作品列表</a>${g.type !== "apk" && itch ? `<a class="btn b-gold" href="${esc(itch)}" target="_blank" rel="noopener">全螢幕開啟 ↗</a>` : ""}${g.type === "xr" && itch ? `<a class="btn b-xr" href="#game-${esc(g.id)}" id="jump">在頭盔中開啟</a>` : ""}</div></div>`;
  let stage;
  if (g.type === "apk") stage = `<div class="inner"><div class="big">Quest 原生 APK 作品</div><p>這個作品無法在網頁上執行。請到 itch.io 下載 APK，用 SideQuest 或開發者模式安裝到頭盔。</p>${itch ? `<a class="btn b-gold" href="${esc(itch)}" target="_blank" rel="noopener">前往 itch.io 下載 ↗</a>` : ""}</div>`;
  else if (embed && g.type !== "xr") stage = `<iframe src="${esc(embed)}" title="${esc(g.title)}" allow="autoplay; fullscreen; xr-spatial-tracking; gamepad" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>`;
  else {
    const xr = g.type === "xr" && itch ? `<div class="xrbox" id="xr"><div class="qr">${qrSvg(itch)}</div><div><b>戴上頭盔掃描或輸入網址</b><p class="note" style="color:#b9c8d6;margin:4px 0">用 Meta Quest 瀏覽器開啟後，按畫面上的「進入 VR」。</p><div class="url">${esc(itch)}</div></div></div>` : "";
    stage = `<div class="inner"><div class="big">${g.type === "xr" ? "WebXR 頭盔作品" : "按下方按鈕開始遊玩"}</div><p>${g.type === "xr" ? "VR 作品直接在 itch.io 頁面開啟最穩定。電腦上也能先預覽 3D 畫面。" : "請到 itch.io 遊玩。"}</p>${xr}${itch ? `<a class="btn b-gold" href="${esc(itch)}" target="_blank" rel="noopener">前往 itch.io 遊玩 ↗</a>` : ""}</div>`;
  }
  const ctrl = g.controls.slice(0, 4);
  const showArt = !(embed && g.type !== "xr" && g.type !== "apk");
  app.innerHTML = `<div class="guide">${ctrl.length ? ctrl.map((c, i) => `<div class="gi"><div class="n">0${i + 1}</div><b>${esc(c.action)}</b><span>${esc(c.keys)}</span></div>`).join("") : '<div class="gi"><div class="n">01</div><b>尚未填寫操作說明</b><span></span></div>'}</div>
  <div class="stage">${showArt ? `<svg class="bgart" viewBox="0 0 100 62.5" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art(g, "s" + esc(g.id)).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>` : ""}${stage}</div>
  ${g.desc ? `<div class="descbox"><h3>作品介紹</h3><p>${esc(g.desc).replace(/\n/g, "<br>")}</p></div>` : ""}
  <div class="info"><section><h3>組員</h3><ul>${g.members.map(m => `<li>${esc(m)}</li>`).join("") || "<li>未填寫</li>"}</ul></section><section><h3>素材與授權</h3><ul>${g.assets.map(m => `<li>${esc(m)}</li>`).join("") || "<li>未填寫</li>"}</ul></section><section><h3>技術資訊</h3><ul><li>類型：${TYPES[g.type]}</li>${g.genre ? `<li>遊戲類型：${esc(g.genre)}</li>` : ""}<li>引擎：${esc(g.unity || "未填寫")}</li>${itch ? `<li><a href="${esc(itch)}" target="_blank" rel="noopener">itch.io 頁面 ↗</a></li>` : ""}</ul></section></div>`;
  const j = $("#jump"); if (j) j.onclick = e => { e.preventDefault(); const t = $("#xr"); if (t) t.scrollIntoView({ behavior: "smooth", block: "center" }); };
}

function route() {
  const h = location.hash.slice(1);
  if (h.startsWith("game-")) renderGame(h.slice(5)); else renderHome();
}
async function load() {
  try {
    let text = SAMPLE;
    if (!demo) { const r = await fetch(SHEET_CSV_URL, { cache: "no-store" }); if (!r.ok) throw new Error("HTTP " + r.status); text = await r.text(); }
    games = toGames(parseCSV(text)).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  } catch (e) { loadErr = e.message; }
  loaded = true; route();
}
window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
route(); load();
