import XCTest
import SwiftData
@testable import MyCard

@MainActor
final class MyCardTests: XCTestCase {

    private func makeInMemoryStore() throws -> DeckStore {
        let schema = Schema([
            Deck.self,
            FlashCard.self,
            StudyStatsRecord.self
        ])
        let config = ModelConfiguration(schema: schema, isStoredInMemoryOnly: true)
        let container = try ModelContainer(for: schema, configurations: [config])
        let store = DeckStore(modelContainer: container)
        // Start from a clean deck list regardless of UserDefaults seed flag
        for deck in store.decks {
            store.deleteDeck(byId: deck.id)
        }
        return store
    }

    // MARK: - Spaced Repetition (SRS) Tests

    func testReviewIntervalDaysByMasteryLevel() {
        XCTAssertEqual(FlashCard.reviewIntervalDays(for: 0), 0)
        XCTAssertEqual(FlashCard.reviewIntervalDays(for: 1), 1)
        XCTAssertEqual(FlashCard.reviewIntervalDays(for: 2), 3)
        XCTAssertEqual(FlashCard.reviewIntervalDays(for: 3), 7)
        XCTAssertEqual(FlashCard.reviewIntervalDays(for: 4), 14)
        XCTAssertEqual(FlashCard.reviewIntervalDays(for: 5), 30)
    }

    func testIsDueForReviewAndDescription() {
        let calendar = Calendar.current
        let baseDate = calendar.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 12))!

        let newCard = FlashCard(word: "ephemeral", definition: "短暫的")
        XCTAssertTrue(newCard.isDueForReview(asOf: baseDate))
        XCTAssertEqual(newCard.nextReviewDescription(asOf: baseDate, calendar: calendar), "今日待複習")

        let tomorrow = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: baseDate))!
        let tomorrowCard = FlashCard(word: "eloquent", definition: "雄辯的", nextReviewDate: tomorrow)
        XCTAssertFalse(tomorrowCard.isDueForReview(asOf: baseDate))
        XCTAssertEqual(tomorrowCard.nextReviewDescription(asOf: baseDate, calendar: calendar), "明天複習")

        let inSevenDays = calendar.date(byAdding: .day, value: 7, to: calendar.startOfDay(for: baseDate))!
        let futureCard = FlashCard(word: "pragmatic", definition: "務實的", nextReviewDate: inSevenDays)
        XCTAssertFalse(futureCard.isDueForReview(asOf: baseDate))
        XCTAssertEqual(futureCard.nextReviewDescription(asOf: baseDate, calendar: calendar), "7 天後複習")
    }

    func testRecordReviewCorrectSchedulesNextReviewAndUpdatesStats() throws {
        let store = try makeInMemoryStore()
        let calendar = Calendar.current
        let day1 = calendar.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 21))!

        let card = FlashCard(word: "meticulous", definition: "一絲不苟的", masteryLevel: 1)
        let deck = Deck(name: "Test Deck", cards: [card])
        store.addDeck(deck)

        store.recordReview(cardId: card.id, deckId: deck.id, correct: true, now: day1, calendar: calendar)

        let updatedCard = try XCTUnwrap(store.decks.first?.cards.first)
        XCTAssertEqual(updatedCard.masteryLevel, 2)
        XCTAssertEqual(updatedCard.reviewCount, 1)
        XCTAssertEqual(updatedCard.lastReviewed, day1)

        // Lv.2 -> 3 days after startOfDay(day1)
        let expectedDue = calendar.date(byAdding: .day, value: 3, to: calendar.startOfDay(for: day1))!
        XCTAssertEqual(updatedCard.nextReviewDate, expectedDue)
        XCTAssertFalse(updatedCard.isDueForReview(asOf: day1))
        XCTAssertTrue(updatedCard.isDueForReview(asOf: expectedDue))

        XCTAssertEqual(store.studyStats.totalReviews, 1)
        XCTAssertEqual(store.studyStats.correctCount, 1)
        XCTAssertEqual(store.studyStats.currentStreak, 1)
    }

    func testRecordReviewIncorrectDropsMasteryAndKeepsCardDue() throws {
        let store = try makeInMemoryStore()
        let calendar = Calendar.current
        let now = calendar.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 15))!

        let card = FlashCard(word: "ubiquitous", definition: "無所不在的", masteryLevel: 2)
        let deck = Deck(name: "Test Deck", cards: [card])
        store.addDeck(deck)

        store.recordReview(cardId: card.id, deckId: deck.id, correct: false, now: now, calendar: calendar)

        let updatedCard = try XCTUnwrap(store.decks.first?.cards.first)
        XCTAssertEqual(updatedCard.masteryLevel, 1)
        XCTAssertTrue(updatedCard.isDueForReview(asOf: now))
        XCTAssertEqual(store.studyStats.incorrectCount, 1)
    }

    func testUndoReviewRestoresCardAndStreakState() throws {
        let store = try makeInMemoryStore()
        let calendar = Calendar.current
        let now = calendar.date(from: DateComponents(year: 2026, month: 6, day: 10, hour: 10))!

        let card = FlashCard(word: "serendipity", definition: "意外發現珍奇事物的運氣", masteryLevel: 2)
        let deck = Deck(name: "Test Deck", cards: [card])
        store.addDeck(deck)

        let prevMastery = card.masteryLevel
        let prevCount = card.reviewCount
        let prevLastReviewed = card.lastReviewed
        let prevNextReview = card.nextReviewDate
        let prevStreak = store.studyStats.currentStreak
        let prevLastStudied = store.studyStats.lastStudied

        store.recordReview(cardId: card.id, deckId: deck.id, correct: true, now: now, calendar: calendar)
        XCTAssertEqual(store.studyStats.currentStreak, 1)
        XCTAssertEqual(store.studyStats.totalReviews, 1)

        store.undoReview(
            cardId: card.id,
            deckId: deck.id,
            wasCorrect: true,
            previousMastery: prevMastery,
            previousReviewCount: prevCount,
            previousLastReviewed: prevLastReviewed,
            previousNextReviewDate: prevNextReview,
            previousStreak: prevStreak,
            previousLastStudied: prevLastStudied
        )

        let restored = try XCTUnwrap(store.decks.first?.cards.first)
        XCTAssertEqual(restored.masteryLevel, 2)
        XCTAssertEqual(restored.reviewCount, 0)
        XCTAssertNil(restored.lastReviewed)
        XCTAssertNil(restored.nextReviewDate)
        XCTAssertEqual(store.studyStats.totalReviews, 0)
        XCTAssertEqual(store.studyStats.correctCount, 0)
        XCTAssertEqual(store.studyStats.currentStreak, 0)
        XCTAssertNil(store.studyStats.lastStudied)
    }

    // MARK: - Daily Streak Tests

    func testStreakAcrossConsecutiveAndMissedDays() throws {
        let store = try makeInMemoryStore()
        let calendar = Calendar.current
        let day1 = calendar.date(from: DateComponents(year: 2026, month: 6, day: 1, hour: 9))!
        let day1Evening = calendar.date(from: DateComponents(year: 2026, month: 6, day: 1, hour: 20))!
        let day2 = calendar.date(from: DateComponents(year: 2026, month: 6, day: 2, hour: 10))!
        let day5 = calendar.date(from: DateComponents(year: 2026, month: 6, day: 5, hour: 10))!

        let card = FlashCard(word: "persevere", definition: "堅持不懈")
        let deck = Deck(name: "Streak Deck", cards: [card])
        store.addDeck(deck)

        store.recordReview(cardId: card.id, deckId: deck.id, correct: true, now: day1, calendar: calendar)
        XCTAssertEqual(store.studyStats.effectiveStreak(asOf: day1, calendar: calendar), 1)

        // Same day review should not double increment
        store.recordReview(cardId: card.id, deckId: deck.id, correct: true, now: day1Evening, calendar: calendar)
        XCTAssertEqual(store.studyStats.effectiveStreak(asOf: day1Evening, calendar: calendar), 1)

        // Next day increments streak to 2
        store.recordReview(cardId: card.id, deckId: deck.id, correct: true, now: day2, calendar: calendar)
        XCTAssertEqual(store.studyStats.effectiveStreak(asOf: day2, calendar: calendar), 2)

        // Before reviewing on day5, effectiveStreak should already report 0 (broken streak)
        XCTAssertEqual(store.studyStats.effectiveStreak(asOf: day5, calendar: calendar), 0)

        // Reviewing on day5 starts a new streak of 1
        store.recordReview(cardId: card.id, deckId: deck.id, correct: true, now: day5, calendar: calendar)
        XCTAssertEqual(store.studyStats.effectiveStreak(asOf: day5, calendar: calendar), 1)
    }

    // MARK: - Tag Parsing Tests

    func testParseTagsSupportsFullWidthSeparatorsAndDeduplicates() {
        let input = "進階， 托福、進階,  TOEIC , toeic, 哲學，"
        let tags = FlashCard.parseTags(from: input)
        XCTAssertEqual(tags, ["進階", "托福", "TOEIC", "哲學"])
    }

    // MARK: - Smart Hint Tests

    func testSmartHintStandardClozeHidesTargetWord() {
        let hint = StudyView.buildSmartHint(
            word: "ephemeral",
            definition: "短暫的、轉瞬即逝的",
            example: "The ephemeral beauty of cherry blossoms.",
            mode: .standard
        )
        XCTAssertTrue(hint.contains("_____"))
        XCTAssertFalse(hint.localizedCaseInsensitiveContains("ephemeral"))
        XCTAssertFalse(hint.contains("短暫的、轉瞬即逝的"))
    }

    func testSmartHintWithoutExampleMasksDefinition() {
        let hint = StudyView.buildSmartHint(
            word: "eloquent",
            definition: "雄辯的、有說服力的",
            example: "",
            mode: .standard
        )
        XCTAssertTrue(hint.contains("○"))
        XCTAssertFalse(hint.contains("雄辯的、有說服力的"))
    }

    func testSmartHintReverseModeGivesFirstLetterAndLength() {
        let hint = StudyView.buildSmartHint(
            word: "serendipity",
            definition: "意外的幸運",
            example: "It was serendipity that we met.",
            mode: .reverse
        )
        XCTAssertTrue(hint.contains("s________"))
        XCTAssertTrue(hint.contains("共 11 字"))
        XCTAssertFalse(hint.localizedCaseInsensitiveContains("serendipity"))
    }

    // MARK: - Language Detection Tests

    func testSpeechManagerLanguageDetection() {
        let speech = SpeechManager.shared

        XCTAssertEqual(speech.detectLanguage(for: "ephemeral"), "en-US")
        XCTAssertEqual(speech.detectLanguage(for: "ありがとう"), "ja-JP")
        XCTAssertEqual(speech.detectLanguage(for: "経験", contextText: "仕事の経験が大切です。"), "ja-JP")
        XCTAssertEqual(speech.detectLanguage(for: "안녕하세요"), "ko-KR")
        XCTAssertEqual(speech.detectLanguage(for: "學習單字"), "zh-TW")
    }
}
