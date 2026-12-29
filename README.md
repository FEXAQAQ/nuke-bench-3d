# NUKE BENCH 3D

[開發計畫](3d.md) 第二階段原型。使用 Node.js 24、React、TypeScript、Three.js WebGL 2、Rapier WASM。

## 本機開發

在專案目錄使用 PowerShell 執行

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5180
```

開啟 http://127.0.0.1:5180/ 。拖曳旋轉，滾輪或雙指縮放。選擇負載後按「開始測試」。高負載可能增加發熱與耗電，可隨時停止。

## 測試方式

預熱 4 秒後取樣 10 秒。平均 FPS 為 1000 除以平均幀間隔毫秒數，1% Low 以最慢 1% 的平均幀間隔換算。以 requestAnimationFrame 計時，受螢幕刷新率和瀏覽器限制。請固定視角、視窗大小和負載比較。切換分頁或調整視窗會標示無效。四級設定調整水面網格、振幅與粒子數量，僅供視覺展示，無真實災害預測用途。

使用 npm.cmd run build 建置。啟動上述伺服器後在另一個終端機執行 node test.mjs，以 Edge 檢查流程及截圖。手機尺寸預覽無法取代觸控真機測試。

## Blender

可直接編輯 assets/lighthouse.blend，將 glTF Binary 匯出到 public/lighthouse.glb。assets/lighthouse.py 是產生原始模型的腳本，再執行會覆寫兩個檔案。

飛機使用 assets/flyover.blend，對應 public/flyover.glb。assets/flyover.py 可重新產生這兩個檔案。四級暫時共用一種原創機型。

## 物理運算

飛機進場與投放佔用前 4 秒預熱。Web Worker 使用每秒 60 步的固定時間間隔處理樓層及車輛碰撞。「衝擊」代表已轉為動態剛體的物件數，「湧浪」代表這些物件中已受第二次推移的數量。結算時若物理進度未達 9.5 秒，成績會標示無效。水面使用著色器，水流推移為簡化動畫規則。

後續項目包含 WebGPU、細碎建材、機型分級、展示台、音效及跨裝置校準。
