import XCTest

/// 核心 E2E 流程驗證：起始空白資料 -> 新增單字庫 -> 清單顯示 -> 重啟 App -> 資料仍留存
final class DeckPersistenceE2ETests: XCTestCase {

    func testCreateDeckSurvivesRelaunch() {
        continueAfterFailure = false
        let app = XCUIApplication()

        // ── 步驟 1：第一次啟動，帶自訂參數建立空白測試儲存 ──
        app.launchArguments = ["--uitesting", "--fixture=empty"]
        app.launch()

        // ── 步驟 2：點擊「建立單字庫」入口按鈕 ──
        let addButton = app.buttons["deck.add"]
        XCTAssertTrue(addButton.waitForExistence(timeout: 5), "建立單字庫按鈕未在 5 秒內出現")
        addButton.tap()

        // ── 步驟 3：在表單輸入單字庫名稱 ──
        let nameField = app.textFields["deck.name.input"]
        XCTAssertTrue(nameField.waitForExistence(timeout: 5), "單字庫名稱輸入框未在 5 秒內出現")
        nameField.tap()
        nameField.typeText("E2E 日常單字庫")

        // ── 步驟 4：點擊「建立」按鈕提交表單 ──
        let saveButton = app.buttons["deck.save"]
        XCTAssertTrue(saveButton.waitForExistence(timeout: 5), "建立按鈕未在 5 秒內出現")
        saveButton.tap()

        // ── 步驟 5：斷言清單中出現新建之單字庫 ──
        let createdItem = app.staticTexts["E2E 日常單字庫"]
        XCTAssertTrue(createdItem.waitForExistence(timeout: 5), "建立後未在清單看見新單字庫")

        // ── 步驟 6：保存第 1 張具名截圖附件 ──
        let createdAttachment = XCTAttachment(screenshot: app.screenshot())
        createdAttachment.name = "01-item-created"
        createdAttachment.lifetime = .keepAlways
        add(createdAttachment)

        // ── 步驟 7：關閉 App ──
        app.terminate()

        // ── 步驟 8：第二次啟動，僅保留 --uitesting（不可清空 fixture）驗證持久化 ──
        app.launchArguments = ["--uitesting"]
        app.launch()

        // ── 步驟 9：斷言重新啟動後，單字庫資料仍然完好保存 ──
        let restoredItem = app.staticTexts["E2E 日常單字庫"]
        XCTAssertTrue(restoredItem.waitForExistence(timeout: 5), "重新開啟後未保留先前建立的單字庫")

        // ── 步驟 10：保存第 2 張具名截圖附件 ──
        let restoredAttachment = XCTAttachment(screenshot: app.screenshot())
        restoredAttachment.name = "02-item-after-relaunch"
        restoredAttachment.lifetime = .keepAlways
        add(restoredAttachment)
    }
}
