# Jay Chou Quiz｜周杰倫猜歌遊戲

這是一個可部署到 GitHub Pages 的單頁網頁遊戲，包含：
- 單人猜歌、答題計分、公布答案、下一題
- 多人房間、6 位數房間代碼、即時玩家清單與排行榜
- 匯入 JSON 歌詞資料
- 從 GitHub Raw URL 載入自己的 JSON 資料

> 注意：程式不內建周杰倫完整歌詞，也不會擅自爬取未授權歌詞。請只匯入你有權使用或已取得授權的歌詞資料。

## 1. 歌詞資料格式

建立 `songs.json`：

```json
[
  {
    "song": "歌曲名稱",
    "line": "你有權使用的一句歌詞",
    "difficulty": "easy"
  },
  {
    "song": "另一首歌曲",
    "line": "另一句歌詞",
    "difficulty": "medium"
  }
]
```

`difficulty` 可用 `easy`、`medium`、`hard`。每筆資料至少需要 `song` 和 `line`。

你可以在遊戲首頁上傳 JSON，或把 JSON 放進自己的 GitHub 儲存庫，使用檔案的 Raw URL 載入。請確認該資料的授權允許這樣使用。

## 2. 啟用多人模式（Firebase）

單人模式不需要 Firebase。多人模式需要一個 Firebase 專案：

1. 到 https://console.firebase.google.com/ 建立專案。
2. 在專案設定中新增 Web App，複製 Firebase config。
3. Authentication → Sign-in method → 啟用 **Anonymous**。
4. Realtime Database → 建立資料庫。
5. 將 `index.html` 中 `firebaseConfig` 的 `YOUR_...` 欄位替換成自己的設定。
6. 將資料庫規則設為以下內容（適合朋友間測試的簡易規則）：

```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        ".read": "auth != null",
        ".write": "auth != null && (!data.exists() || data.child('hostUid').val() === auth.uid)",
        "players": {
          "$uid": {
            ".write": "auth != null && auth.uid === $uid"
          }
        },
        "answers": {
          "$uid": {
            ".write": "auth != null && auth.uid === $uid"
          }
        }
      }
    }
  }
}
```

多人模式的房主負責出題與公布答案；每位玩家只能寫入自己的玩家資料與答案。這是朋友間遊玩的 MVP 規則，不是高安全性競賽系統。答案資料在即時資料庫中可被有權加入房間的玩家讀取，正式公開服務前應改成由可信任後端驗證答案，避免作弊。

## 3. 部署到 GitHub Pages

1. 在 GitHub 建立一個新的 **Public** repository，例如 `jaychou-quiz`。
2. 上傳 `index.html`（以及你自己的 `songs.json`，如有需要）。
3. Repository → Settings → Pages。
4. Build and deployment 選 `Deploy from a branch`。
5. Branch 選 `main`、資料夾選 `/ (root)`，按 Save。
6. 等待 GitHub Pages 部署完成，使用頁面提供的網址開啟遊戲。

## 4. 使用方式

- 單人：首頁按「單人挑戰」。
- 多人：所有玩家先載入相同歌詞資料；房主建立房間，其他玩家輸入 6 位數代碼加入。
- 房主按「下一題」出題、按「公布答案」結束該題。
- 玩家每題可作答一次，答對加 1 分。

## 5. 已知限制

- 多人模式需要你自己的 Firebase 設定；目前的範本不包含任何私人金鑰或專案設定。
- 所有玩家必須載入相同歌詞資料，避免題目不一致。
- 目前是朋友間遊玩的簡易版本；尚未加入帳號系統、反作弊機制、房間自動清理或斷線重連保護。
