import Foundation

/// 單字庫與單字卡之輸入驗證規則
public struct CardValidation {
    /// 檢查單字庫名稱是否有效（不可為純空白）
    public static func isValidDeckName(_ name: String) -> Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    /// 檢查單字卡內容是否有效（單字與釋義皆不可為純空白）
    public static func isValidCard(word: String, definition: String) -> Bool {
        let cleanWord = word.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanDef = definition.trimmingCharacters(in: .whitespacesAndNewlines)
        return !cleanWord.isEmpty && !cleanDef.isEmpty
    }
}
