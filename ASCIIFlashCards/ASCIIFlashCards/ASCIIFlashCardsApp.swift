// xcode: set sdk=iOS

import SwiftUI
import SwiftData

// MARK: - Main App Entry
@main
struct ASCIIFlashCardsApp: App {
    let container: ModelContainer
    @StateObject private var deckStore: DeckStore

    init() {
        do {
            let schema = Schema([
                Deck.self,
                FlashCard.self,
                StudyStatsRecord.self
            ])
            let isUITesting = CommandLine.arguments.contains("--uitesting") || CommandLine.arguments.contains("-UITestMode")
            let isFixtureEmpty = CommandLine.arguments.contains("--fixture=empty") || CommandLine.arguments.contains("-UITest_Empty")

            let container: ModelContainer
            if isUITesting {
                // 使用專用測試資料庫名稱 TestStorage，不改動正式使用者資料
                let testConfig = ModelConfiguration("TestStorage", schema: schema, isStoredInMemoryOnly: false)
                container = try ModelContainer(for: schema, configurations: [testConfig])
            } else {
                let config = ModelConfiguration(schema: schema, isStoredInMemoryOnly: false)
                container = try ModelContainer(for: schema, configurations: [config])
            }
            self.container = container

            let store = DeckStore(
                modelContainer: container,
                isUITesting: isUITesting,
                isFixtureEmpty: isFixtureEmpty
            )
            self._deckStore = StateObject(wrappedValue: store)
        } catch {
            fatalError("Failed to initialize SwiftData ModelContainer: \(error)")
        }
    }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(deckStore)
                .modelContainer(container)
        }
    }
}
