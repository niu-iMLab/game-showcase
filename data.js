// 資料層：有 firebaseConfig 時用 Firebase（Auth + Firestore，免費 Spark 方案即可），
// 否則用瀏覽器 localStorage 的示範模式。app.js 只呼叫這裡匯出的函式。
import { firebaseConfig, SCHOOL_DOMAIN, GROUPS } from "./firebase-config.js";

const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
export const mode = firebaseConfig ? "firebase" : "demo";
export { GROUPS, SCHOOL_DOMAIN };
export const groupName = id => (GROUPS.find(g => g.id === id) || {}).name || id;

const ALLOWED = ["group", "groupName", "title", "desc", "type", "itchUrl", "embedUrl", "coverUrl",
  "members", "unity", "assets", "controls", "updatedAt", "updatedBy"];
function clean(g) { const o = {}; for (const k of ALLOWED) if (g[k] !== undefined) o[k] = g[k]; return o; }

/* ---------------- Firebase ---------------- */
let fb = null;
async function loadFb() {
  if (fb) return fb;
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js")]);
  const app = initializeApp(firebaseConfig);
  fb = { auth, fs, a: auth.getAuth(app), db: fs.getFirestore(app) };
  return fb;
}
async function rosterOf(email) {
  const { fs, db } = await loadFb();
  const snap = await fs.getDoc(fs.doc(db, "roster", email.toLowerCase()));
  return snap.exists() ? snap.data() : null;
}

/* ---------------- Demo（localStorage） ---------------- */
const LS = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const SET = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const SEED = [
  { id: "g1", type: "d2", title: "龜山島守望", desc: "駕駛小船繞行龜山島，避開浪花、收集漁獲的 2D 橫向卷軸遊戲。", members: ["王小明", "林怡君", "陳柏宇"], itchUrl: "https://example.itch.io/guishan", controls: [["移動", "方向鍵 / WASD"], ["撒網", "空白鍵"], ["暫停", "Esc"]], assets: ["Kenney 2D 素材（CC0）", "自製背景音樂"], unity: "Unity 6.3" },
  { id: "g2", type: "d3", title: "冬山河夜遊", desc: "第三人稱划船探索冬山河，夜間點亮水燈完成任務。", members: ["張家豪", "吳佩珊", "黃冠廷", "李思妤"], itchUrl: "https://example.itch.io/dongshan", controls: [["移動", "WASD"], ["視角", "滑鼠拖曳"], ["互動", "E 鍵"]], assets: ["Poly Haven 材質（CC0）", "Quaternius 模型（CC0）"], unity: "Unity 6.3" },
  { id: "g3", type: "xr", title: "太平山伐木場 VR", desc: "在 VR 中操作蹦蹦車與運材索道，體驗太平山林業歷史。", members: ["劉宇軒", "蔡宜庭", "鄭凱文"], itchUrl: "https://example.itch.io/taipingshan-vr", controls: [["移動", "左搖桿"], ["抓取", "握把鍵 Grip"], ["選取", "扳機 Trigger"]], assets: ["WebXR Export（Apache-2.0）", "自製模型"], unity: "Unity 6.3 + WebXR Export" },
  { id: "g4", type: "d3", title: "宜大圖書館密室", desc: "第一人稱解謎，從圖書館三樓找出線索逃出密室。", members: ["許雅婷", "楊承翰", "周子晴"], itchUrl: "https://example.itch.io/niu-library", controls: [["移動", "WASD"], ["拿取", "滑鼠左鍵"], ["背包", "Tab"]], assets: ["Unity Asset Store 免費素材"], unity: "Unity 2022.3 LTS" },
  { id: "g5", type: "d2", title: "噶瑪蘭戰棋", desc: "以宜蘭在地文化為主題的回合制戰棋，指揮角色守護聚落。", members: ["謝孟哲", "洪詩涵"], itchUrl: "https://example.itch.io/kavalan-tactics", controls: [["選角", "滑鼠左鍵"], ["取消", "滑鼠右鍵"], ["結束回合", "Enter"]], assets: ["自製像素美術"], unity: "Unity 6.3" },
  { id: "g6", type: "apk", title: "混合實境射箭場", desc: "利用 Quest 3 透視功能在房間裡架設箭靶的 MR 射箭遊戲。", members: ["邱冠宇", "郭芷涵", "曾柏翰"], itchUrl: "https://example.itch.io/mr-archery", controls: [["拉弓", "雙手握把"], ["放箭", "放開扳機"], ["選單", "Menu 鍵"]], assets: ["Meta XR SDK", "自製音效"], unity: "Unity 6.3 + Meta XR SDK" }
].map(g => ({ ...g, group: g.id, groupName: groupName(g.id), coverUrl: "", embedUrl: "" }));
const demoGames = () => LS("sc-games") || SEED;
let demoUser = LS("sc-user");
const authCbs = [];

/* ---------------- 對外 API ---------------- */
// 作品資料用 controls: [{action, keys}] 存進 Firestore（Firestore 不支援巢狀陣列）
const toCtl = c => (c || []).map(x => Array.isArray(x) ? { action: x[0], keys: x[1] } : x);

export async function listGames() {
  if (mode === "demo") return demoGames().map(g => ({ ...g, controls: toCtl(g.controls) }));
  const { fs, db } = await loadFb();
  const snap = await fs.getDocs(fs.collection(db, "games"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}

// cb(user)：user = null | {email, group, groupName, role} | {email, error}
export function onAuth(cb) {
  authCbs.push(cb);
  if (mode === "demo") { cb(demoUser); return; }
  loadFb().then(({ auth, a }) => auth.onAuthStateChanged(a, async u => {
    if (!u) return cb(null);
    const email = (u.email || "").toLowerCase();
    if (SCHOOL_DOMAIN && !email.endsWith("@" + SCHOOL_DOMAIN)) return cb({ email, error: `請改用 @${SCHOOL_DOMAIN} 的學校帳號登入。` });
    try {
      const r = await rosterOf(email);
      if (!r) return cb({ email, error: "你的帳號還不在組別名單中，請聯絡管理員加入。" });
      cb({ email, group: r.group, groupName: groupName(r.group), role: r.role || "student" });
    } catch (e) { cb({ email, error: "讀取名單失敗：" + e.message }); }
  })).catch(e => cb({ email: "", error: "Firebase 載入失敗：" + e.message }));
}

export async function signIn(demoPick) {
  if (mode === "demo") {
    demoUser = demoPick === "admin"
      ? { email: "admin@demo", group: "", groupName: "管理員", role: "admin" }
      : { email: "student@demo", group: demoPick, groupName: groupName(demoPick), role: "student" };
    SET("sc-user", demoUser); authCbs.forEach(f => f(demoUser)); return;
  }
  const { auth, a } = await loadFb();
  const p = new auth.GoogleAuthProvider();
  if (SCHOOL_DOMAIN) p.setCustomParameters({ hd: SCHOOL_DOMAIN, prompt: "select_account" });
  await auth.signInWithPopup(a, p);
}

export async function signOut() {
  if (mode === "demo") { demoUser = null; try { localStorage.removeItem("sc-user"); } catch (e) {} authCbs.forEach(f => f(null)); return; }
  const { auth, a } = await loadFb(); await auth.signOut(a);
}

// 學生只能寫自己組別（文件 id = 組別 id）；管理員可指定 id
export async function saveGame(id, data, user) {
  const g = clean({ ...data, group: id, groupName: groupName(id), controls: toCtl(data.controls), updatedBy: user.email });
  if (mode === "demo") {
    const list = demoGames(); const i = list.findIndex(x => x.id === id);
    const doc = { id, ...g, updatedAt: new Date().toISOString() };
    if (i >= 0) list[i] = doc; else list.push(doc);
    SET("sc-games", list); return;
  }
  const { fs, db } = await loadFb();
  await fs.setDoc(fs.doc(db, "games", id), { ...g, updatedAt: fs.serverTimestamp() });
}

export async function deleteGame(id) {
  if (mode === "demo") { SET("sc-games", demoGames().filter(g => g.id !== id)); return; }
  const { fs, db } = await loadFb(); await fs.deleteDoc(fs.doc(db, "games", id));
}

// rows: [{email, group, role}]
export async function importRoster(rows) {
  if (mode === "demo") { SET("sc-roster", rows); return rows.length; }
  const { fs, db } = await loadFb();
  const batch = fs.writeBatch(db);
  rows.forEach(r => batch.set(fs.doc(db, "roster", r.email.toLowerCase()), { group: r.group, role: r.role || "student" }));
  await batch.commit(); return rows.length;
}
