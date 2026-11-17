import Testing
@testable import ASCIIFlashCards

@Suite("單字卡與單字庫輸入驗證規則測試")
struct CardValidationTests {

    // MARK: - 案例 1：正常輸入 (Normal)
    @Test("正常案例：單字與釋義均非空白時應通過驗證")
    func acceptsNormalCardInput() {
        // Given: 輸入有意義的單字與釋義
        let word = "Ephemeral"
        let definition = "短暫的、轉瞬即逝的"

        // When: 執行驗證規則
        let isValid = CardValidation.isValidCard(word: word, definition: definition)

        // Then: 預期通過驗證
        #expect(isValid == true)
    }

    // MARK: - 案例 2：無效輸入 (Invalid)
    @Test("無效案例：單字有輸入但釋義為空字串時應拒絕保存")
    func rejectsEmptyDefinition() {
        // Given: 輸入有效單字，但釋義為空字串
        let word = "Serendipity"
        let definition = ""

        // When: 執行驗證規則
        let isValid = CardValidation.isValidCard(word: word, definition: definition)

        // Then: 預期拒絕保存
        #expect(isValid == false)
    }

    // MARK: - 案例 3：邊界輸入 (Boundary)
    @Test("邊界案例：單字欄位僅包含空白與換行符號時應拒絕保存")
    func rejectsWhitespaceOnlyWord() {
        // Given: 單字欄位僅填入空白、跳格與換行字元
        let word = "   \n\t  "
        let definition = "有效釋義"

        // When: 執行驗證規則
        let isValid = CardValidation.isValidCard(word: word, definition: definition)

        // Then: 去除空白後為空，預期判定為無效
        #expect(isValid == false)
    }

    // MARK: - 案例 4：單字庫名稱邊界測試
    @Test("單字庫名稱：純空白應判定為無效")
    func rejectsWhitespaceOnlyDeckName() {
        // Given
        let deckName = "   "

        // When
        let isValid = CardValidation.isValidDeckName(deckName)

        // Then
        #expect(isValid == false)
    }
}
