// 1. 到 Firebase 主控台 → 專案設定 → 一般 → 你的應用程式（網頁）複製設定，貼到下面。
// 2. 把 SCHOOL_DOMAIN 改成學校信箱的網域（只允許這個網域登入上傳）。
// 留空（firebaseConfig = null）時網站會以「示範模式」運作，資料只存在瀏覽器。
// 這些設定值會公開在網頁上是正常的，真正的保護靠 firestore.rules。

export const firebaseConfig = {
  apiKey: "AIzaSyA2hTdcdrloMqMQhRQOd6IAxGZXS9_Z3AU",
  authDomain: "niu-imlab-showcase.firebaseapp.com",
  projectId: "niu-imlab-showcase",
  storageBucket: "niu-imlab-showcase.firebasestorage.app",
  messagingSenderId: "587494715017",
  appId: "1:587494715017:web:cebd5fa2d2a1ffc0a6e058"
};
/* 範例：
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  appId: "1:1234567890:web:abcdef"
};
*/

export const SCHOOL_DOMAIN = "ems.niu.edu.tw"; // 學校信箱網域

// 組別清單：id 用英數字，name 顯示在網站上
export const GROUPS = [
  { id: "g1", name: "第 1 組" }, { id: "g2", name: "第 2 組" },
  { id: "g3", name: "第 3 組" }, { id: "g4", name: "第 4 組" },
  { id: "g5", name: "第 5 組" }, { id: "g6", name: "第 6 組" },
  { id: "g7", name: "第 7 組" }, { id: "g8", name: "第 8 組" }
];
