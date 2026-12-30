# NUKE BENCH 3D

**[直接在瀏覽器開始測試](https://fexaqaq.github.io/nuke-bench-3d/)**　需要 WebGL 2。畫面含強光與震動，建議先用標準負載，可在首頁減弱閃光與震動。

推送至 main 後，GitHub Actions 會自動建置並將 dist 發布到 GitHub Pages。

[開發計畫](3d.md) 視覺與互動原型。使用 Node.js 24、React、TypeScript、Three.js WebGL 2、Rapier WASM。

## 本機開發

在專案目錄使用 PowerShell 執行

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5180
```

開啟 http://127.0.0.1:5180/ 。點選四個等級可切換遊戲用示意模型，外觀和比例經過美術調整。拖曳模型旋轉，滾輪縮放。鍵盤聚焦模型後可用方向鍵旋轉，Home 鍵重設。右上角「預覽城市」可進入場景自由觀看。選擇負載後按「開始測試」。高負載可能增加發熱與耗電，可隨時停止。

## 歷史核試與比例尺

「歷史核試 Top 10」按已引爆試驗的公開當量排序，Mt 代表百萬噸 TNT 當量。名稱包含試驗代號，部分裝置沒有空投型號。模型與飛行鏡頭為遊戲造型，並未重建歷史投放過程。保留經典四款，兩組重疊兩項，共十二個選項。

排名參考 [UNSCEAR 2000 附錄 C](https://moruroa.assemblee.pf/medias/pdf/UNSCEAR%202000%20annexe%20c.pdf#page=50) 與 [Johnston 蘇聯核試資料庫](https://www.johnstonsarchive.net/nuclear/tests/min-ntestsUSSR.html)。Test 174 的紀錄有差異，這裡採 Johnston 的 20 Mt。當量只用於史料顯示與排序。

「預覽城市 → 都會區全景」可查看全區。以每場景單位 3.5 公尺換算，原有市中心寬約 3.36 公里，外圍地形網格約 23.8 × 11.9 公里，含水域與山地。外圍樓群為遠景模型，未逐棟計算碰撞與破壞。比例尺對應煙柱中心軸上自地面向上的 10 公里投影，視角變化會影響長度。

歷史前十的最後一段以縮時方式呈現雲高。啟用減弱動態時可在結算後按「災後巡覽 → 全景」觀看。資料來源與取值如下。

- [Tsar Bomba](https://www.kas.de/en/web/multilateraler-dialog-wien/to-the-third-nuclear-age-a-timeline/detail/-/content/udssr-testet-die-zar-bombe) 約 67 公里。
- [Castle Bravo](https://www.osti.gov/opennet/servlets/purl/16376973-tHM7cx/16376973.pdf#page=7) 採上界 40 公里，[Castle Romeo](https://www.osti.gov/opennet/servlets/purl/16380885-g1vuWf/16380885.pdf#page=263) 約 37.5 公里。
- [Ivy Mike](https://www.energy.gov/sites/default/files/edg/media/NTS_History.pdf#page=95) 採約十分鐘時的 25 英里，約 40.2 公里。
- 另外六項統一使用 40 公里示意高度。各資料的取樣時間不同，雲寬、形狀、成長時間與地面衝擊均為美術演出。四個跑分等級沿用既有演算法。比較分數時也請選相同模型及鏡頭選項。

## 測試方式

首頁可選城市中心、沿海（預設）或海面上。投放位置會寫入報告與 CSV。每輪 17 秒，開場 7 秒後取樣 10 秒。平均 FPS 為 1000 除以平均幀間隔毫秒數，1% Low 以最慢 1% 的平均幀間隔換算。以 requestAnimationFrame 計時，受螢幕刷新率和瀏覽器限制。請固定視角、視窗大小和負載比較。切換分頁或調整視窗會標示無效。四級設定調整水面網格、振幅與粒子數量，僅供視覺展示，無真實災害預測用途。

使用 npm.cmd run build 建置。啟動上述伺服器後在另一個終端機執行 node test.mjs，以 Edge 檢查流程及截圖。手機尺寸預覽無法取代觸控真機測試。

## Blender

可直接編輯 assets/lighthouse.blend，將 glTF Binary 匯出到 public/lighthouse.glb。assets/lighthouse.py 是產生原始模型的腳本，再執行會覆寫兩個檔案。

飛機使用 assets/flyover.blend，對應 public/flyover.glb。assets/flyover.py 可重新產生這兩個檔案。四級暫時共用一種原創機型。

桌面版近岸使用 assets/waterfront.blend 的八種模組。保留物件名稱、原點和尺寸，匯出時套用三角化修改器。每個街廓使用寬版或窄版模組，依剛體姿態放置。混凝土色彩和法線貼圖內嵌於 public/waterfront.glb。撞擊後切換成預製斷面，沿用原有的剛體碰撞盒。市區近處會重用破損模組，遠處和窄螢幕使用簡化模型。

assets/dust.blend 以 Cycles 繪製程序體積材質。遊戲透過三張透明貼圖呈現倒塌揚塵及火場煙霧。主煙柱繼續使用即時光線步進。以下命令會重建並覆寫對應的 Blender 原始檔及網頁資產，手動修改過的檔案請先備份。

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender --background --factory-startup --python-exit-code 1 --python assets/waterfront.py
& $blender --background --factory-startup --python-exit-code 1 --python assets/dust.py
```

## 物理運算

飛機進場與投放佔用前 7 秒預熱。Web Worker 使用每秒 60 步的固定時間間隔處理樓層及車輛碰撞。「衝擊」代表已轉為動態剛體的物件數，「湧浪」代表這些物件中已受第二次推移的數量。結算時若物理進度未達 9.5 秒，成績會標示無效。水面使用著色器，水流推移為簡化動畫規則。

## 影像與聲音

- 使用 3D 雜訊與光線步進繪製煙柱。支援浮點色彩緩衝時使用半精度 HDR，否則採一般色彩緩衝。合成通道加入深度遮蔽、亮部泛光、衝擊折射與環境色調變化。標準模式場景緩衝上限約 300 萬像素。
- 首次載入時視窗寬度小於 760 CSS 像素會降低體積取樣、海面網格與粒子數，並省略建築陰影和部分屋頂。跨尺寸測試前請重新載入頁面。
- 近岸建物使用 Rapier 分段剛體，外圍建物依高度分段傾倒。全圖地表網格、道路、外圍地基和近岸物理碰撞地塊共用下陷曲線，低於海面的部分會被水覆蓋。船隻依船頭、船尾、兩舷及中央波高更新升沉、俯仰、橫搖與進水，船間接觸用船身採樣點分離。這些效果只用於展示與繪圖負載測試。
- 音效由 Web Audio 合成，包含立體聲機艙低鳴、機械解鎖、穿雲風聲、低頻衝擊、破碎與浪聲。可以關閉音效，或選擇減弱閃光並停用自動運鏡和震動。減弱模式仍有明亮火球。
- 四級共用 7 秒預熱和 10 秒計分。結算圖的事件線依落點顯示。城市中心不套用海面湧浪，沿海與海面上則有不同的抵岸時刻。短暫停頓只調整動畫進度，不暫停瀏覽器計時。不同版本的負載有變化，請勿直接比較不同版本的成績。

## 壓測負載與分數

場景等級與渲染負載可獨立選擇。標準模式使用目前繪圖緩衝尺寸並限制像素總量。高負載和極限模式按視窗比例分配約 369 萬及 829 萬像素，每幀分別以 2 和 4 個子像素偏移完整重繪場景後混合。這會增加 GPU 工作量及記憶體用量，可能造成卡頓。極限模式可隨時按停止測試。報告顯示實際內部尺寸。

綜合分數 = 10,000 × (平均 FPS × 0.8 + 1% Low FPS × 0.2) ÷ 60 × 寬 × 高 × 取樣數 ÷ 2,073,600。基準為每幀一次 1920 × 1080 取樣、穩定 60 FPS。這是本專案的渲染吞吐量指標，非 GPU 使用率。請只比較相同版本、場景等級、負載、尺寸及鏡頭設定。無效成績不給分。CSV 每列代表一個計分幀間隔，包含時間、幀間隔、幾何與繪製統計、取樣資訊和有效性。

## 災後巡覽

選「街景」可近距離查看立面與破損樓板。「看原貌」和「看災後」可保留鏡頭位置比對兩個狀態。

結算後按「災後巡覽」可隱藏主煙柱、恢復日照並切換海岸、市區和山脈三個視角。拖曳旋轉、右鍵平移、滾輪縮放。巡覽不計入跑分，按「返回報告」可查看分數。重新開始測試會重建地形與碰撞狀態。天空使用分層雜訊體積取樣。地表採連續高度網格。第一至三級限制影響範圍，第四級涵蓋全圖，包括山區。地表會下陷和裸露岩土，沒有洞穴或懸岩拓撲變化。碰撞地塊只涵蓋近岸剛體區。遠景倒塌、山體滑落與海水運動使用程序動畫，沒有地質力學、結構工程或完整流體模擬。

## 回歸測試

執行 node test-flight.mjs 測試三個投放場景和切鏡。執行 node test-sound.mjs 離線檢查聲道、音量和峰值。

執行 `node test-lobby.mjs` 檢查縮圖載入、四個模型、旋轉與重設、城市預覽以及手機和桌面排版。

本機伺服器啟動後，在另一個 PowerShell 視窗執行以下命令。需要 Microsoft Edge。截圖存入專案目錄，檔名以 test- 開頭。

```powershell
$env:ALL = '1'
node test.mjs
Remove-Item Env:ALL
```

設定 PROFILE 環境變數為 0、1、2 可切換標準、高負載和極限測試。設定 RETRY 為 1 可驗證重跑時改變視窗會使分數失效。測試涵蓋四個級別、結算、重跑、窄螢幕重新載入、中途停止、靜音與減弱閃光。無頭瀏覽器測得的 FPS 僅供回歸參考。
