# MyCard

以極簡與自然溫潤紙質風格設計的 iOS 單字卡學習 App。

---

## 設計特色

- **和紙暖米白底色**（淺色 `#F7F5F0` / 深色 `#1C1B1A`）：溫潤自然，支援深淺色動態切換，減少視覺疲勞
- **紙質手感單字卡**：柔和微陰影、細緻圓角、90° 中點真實 3D 紙卡翻轉與翻面後左右滑動評分
- **離線多語系自動語音發音**：結合 `NaturalLanguage` 與 `AVSpeechSynthesizer`，自動偵測英、日、韓、中與歐語發音（支援慢速 0.75x 語速）
- **自然草木礦物色彩**：若草綠、柴染黃、鐵紺藍、薄墨灰與經典絳紅
- **間隔重複排程（SRS）**：依熟練度自動排定下次複習時間（1 / 3 / 7 / 14 / 30 天），首頁依單字庫分本列出今日待複習單字，並提供「全部一起」跨庫複習入口
- **本地資料持久化**：採用 iOS 17 原生 SwiftData 資料庫，支援舊版 UserDefaults 資料自動遷移

---

## 主要功能

- **多模式翻卡學習 (Study)** — 支援**標準模式**、**反向測驗**（看釋義想單字）與**聽力模式**（聽發音想拼字）；提供「今日到期 / 待加強 / 全部」範圍切換、不劇透語境提示、上一步（Undo）與錯題重練
- **字卡庫管理 (Decks)** — 依主題或檢定建立、編輯與管理多組字卡庫，支援跨庫搜尋直達並自動展開目標單字、多維度排序與標籤篩選
- **學習統計 (Analytics)** — 視覺化掌握度分佈（Lv.0 ~ Lv.5）、複習正確率、有效連續學習天數（Streak）與成就徽章
- **筆記本式表單 (Forms)** — 簡潔無框輸入體驗，支援連續建卡、多行釋義／例句、試聽發音與中英文逗號自動去重標籤

---

## 技術架構

```
MyCard/
├── MyCard/
│   ├── MyCardApp.swift              # App 入口與 SwiftData ModelContainer 初始化
│   ├── Models/
│   │   └── FlashCard.swift          # SwiftData Models (FlashCard, Deck, StudyStatsRecord) + SRS 排程
│   ├── ViewModels/
│   │   └── DeckStore.swift          # ObservableObject + SwiftData CRUD / SRS / Streak 管理
│   ├── Views/
│   │   ├── ASCIIHelpers.swift       # MUJI 設計系統 + SpeechManager 離線語音引擎
│   │   ├── ContentView.swift        # TabView 根視圖 (首頁 / 單字庫 / 學習統計)
│   │   ├── HomeView.swift           # 今日學習儀表板 + SRS 分單字庫今日到期複習
│   │   ├── DeckListView.swift       # 文具收納盒風格字卡庫清單 + 跨庫搜尋
│   │   ├── DeckDetailView.swift     # 單字卡詳情展開、搜尋排序、標籤篩選與定位捲動
│   │   ├── StudyView.swift          # 紙質單字卡 3D 翻轉 + 標準/反向/聽力三模式學習核心
│   │   ├── AddCardView.swift        # 筆記本式表單 + 可重用 Picker 元件
│   │   └── StatsView.swift          # 學習數據分析與互動式掌握度圖表
│   └── Resources/
│       └── Assets.xcassets          # AppIcon (1024x1024 MUJI 和紙風格)
└── MyCardTests/
    └── MyCardTests.swift            # XCTest 單元測試 (SRS、Streak、標籤解析、提示、語言偵測)
```

---

## 需求環境

- Xcode 15+
- iOS 17.0+
- Swift 5.9+

---

## 執行與測試

```bash
open MyCard/MyCard.xcodeproj
```

在 Xcode 中按 `Cmd + R` 執行 App，或按 `Cmd + U` 執行單元測試（`MyCardTests`）。
