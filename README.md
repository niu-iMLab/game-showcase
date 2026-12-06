# 課堂 Unity 作品展示館（Google 表單版）

各組用 Google 表單繳交作品資料、封面、截圖與 Build 檔；管理員上架到課程 itch.io 帳號後，
在試算表「展示清單」分頁勾選「上架」，網站就會讀取該分頁（發布為 CSV）自動顯示。
不需要登入，也不需要 Firebase。

```
index.html   頁面骨架
style.css    樣式
app.js       讀取 CSV、作品列表、播放頁
config.js    ← 要填：SHEET_CSV_URL（展示清單發布的 CSV 網址）、FORM_URL（表單網址）
qrcode.js    WebXR 作品的 QR code
covers/      （選用）放封面圖，展示清單 E 欄可填 covers/g3.jpg
```

表單題目、試算表公式、上架流程請見「管理員設定手冊」頁面。

從舊版（Firebase 版）升級：上傳本資料夾的檔案後，可刪除 repo 裡的 data.js、firebase-config.js、firestore.rules。
