import SwiftUI

// MARK: - Home View (MUJI Minimalist Style)
struct HomeView: View {
    @EnvironmentObject var store: DeckStore
    @Binding var selectedTab: Int

    private struct StudyLaunchRequest: Identifiable {
        let id = UUID()
        let deck: Deck?
        let scope: StudyScope?
    }

    @State private var studyRequest: StudyLaunchRequest? = nil
    @State private var showAddDeck: Bool = false

    init(selectedTab: Binding<Int> = .constant(0)) {
        self._selectedTab = selectedTab
    }

    private static let dateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "zh_TW")
        formatter.dateFormat = "M月d日 EEEE"
        return formatter
    }()

    private var formattedDate: String {
        Self.dateFormatter.string(from: Date())
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Color.mujiBackground.ignoresSafeArea()

                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        // ── Minimalist Header ──
                        headerSection

                        // ── Daily Learning Focus Card ──
                        dailyFocusCard

                        // ── SRS Daily Due Review Banner ──
                        if store.totalCards > 0 {
                            dailyDueCard
                        }

                        // ── Quick Study Section ──
                        quickStudySection

                        Spacer(minLength: 40)
                    }
                    .padding(.horizontal, 18)
                    .padding(.top, 16)
                    .padding(.bottom, 24)
                }
            }
            .navigationBarHidden(true)
            .sheet(item: $studyRequest) { request in
                StudyView(deck: request.deck, initialScope: request.scope)
            }
            .sheet(isPresented: $showAddDeck) {
                AddDeckView()
            }
        }
    }

    // MARK: - Header Section
    var headerSection: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .bottom) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(formattedDate)
                        .font(.mujiCaption)
                        .foregroundColor(.mujiTextSecondary)
                    Text("今日學習")
                        .font(.system(size: 26, weight: .light, design: .default))
                        .foregroundColor(.mujiTextPrimary)
                }

                Spacer()

                let streak = store.studyStats.effectiveStreak
                if streak > 0 {
                    HStack(spacing: 4) {
                        Image(systemName: "flame.fill")
                            .font(.system(size: 11))
                        Text("連續 \(streak) 天")
                            .font(.system(size: 11, weight: .medium))
                    }
                    .foregroundColor(.mujiOchre)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(Color.mujiOchre.opacity(0.12))
                    .clipShape(Capsule())
                }
            }

            Rectangle()
                .fill(Color.mujiBorder)
                .frame(height: 0.75)
                .padding(.top, 6)
        }
    }

    // MARK: - Daily Focus Card
    var dailyFocusCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text("學習進度")
                    .font(.mujiHeadline)
                    .foregroundColor(.mujiTextPrimary)
                Spacer()
                Text("\(store.totalMastered) / \(store.totalCards) 張")
                    .font(.mujiCallout)
                    .foregroundColor(.mujiTextSecondary)
            }

            // Smooth Native Progress Bar
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule()
                        .fill(Color.mujiSecondarySurface)
                        .frame(height: 6)

                    let ratio = store.totalCards > 0 ? CGFloat(store.totalMastered) / CGFloat(store.totalCards) : 0
                    Capsule()
                        .fill(Color.mujiCrimson)
                        .frame(width: max(0, min(geo.size.width * ratio, geo.size.width)), height: 6)
                }
            }
            .frame(height: 6)

            // Metrics Grid
            HStack(spacing: 0) {
                metricColumn(title: "單字庫", value: "\(store.decks.count)")
                Divider()
                    .frame(height: 28)
                    .background(Color.mujiBorder)
                metricColumn(title: "總卡片數", value: "\(store.totalCards)")
                Divider()
                    .frame(height: 28)
                    .background(Color.mujiBorder)
                metricColumn(title: "掌握率", value: "\(String(format: "%.0f", store.overallProgress))%")
                Divider()
                    .frame(height: 28)
                    .background(Color.mujiBorder)
                metricColumn(title: "正確率", value: "\(String(format: "%.0f", store.studyStats.accuracy))%")
            }
            .padding(.top, 4)
        }
        .mujiCard(cornerRadius: 12, padding: 18)
    }

    // MARK: - SRS Daily Due Card
    var dailyDueCard: some View {
        let dueCount = store.totalDueCards
        let dueDecks = store.decks
            .filter { $0.dueCount > 0 }
            .sorted { $0.dueCount > $1.dueCount }

        let subtitleText: String = {
            if dueDecks.count == 1, let onlyDeck = dueDecks.first {
                return "「\(onlyDeck.name)」有 \(dueCount) 張已達複習時點"
            } else if dueDecks.count > 1 {
                return "共 \(dueDecks.count) 本單字庫、\(dueCount) 張單字待複習"
            } else {
                return "所有單字皆在記憶有效期內"
            }
        }()

        return VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 14) {
                Image(systemName: dueCount > 0 ? "clock.badge.exclamationmark" : "checkmark.seal.fill")
                    .font(.system(size: 20, weight: .light))
                    .foregroundColor(dueCount > 0 ? .mujiCrimson : .mujiSage)
                    .frame(width: 36, height: 36)
                    .background((dueCount > 0 ? Color.mujiCrimson : Color.mujiSage).opacity(0.1))
                    .clipShape(Circle())

                VStack(alignment: .leading, spacing: 3) {
                    Text(dueCount > 0 ? "今日到期複習" : "今日複習目標已完成")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundColor(.mujiTextPrimary)

                    Text(subtitleText)
                        .font(.mujiCaption)
                        .foregroundColor(.mujiTextSecondary)
                        .lineLimit(2)
                }

                Spacer()

                if dueDecks.count == 1, let singleDeck = dueDecks.first {
                    Button {
                        Haptics.light()
                        studyRequest = StudyLaunchRequest(deck: singleDeck, scope: .due)
                    } label: {
                        Text("開始")
                            .font(.system(size: 13, weight: .medium))
                            .foregroundColor(.mujiButtonText)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 7)
                            .background(Color.mujiTextPrimary)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(MujiPressableButtonStyle())
                } else if dueDecks.count > 1 {
                    Button {
                        Haptics.light()
                        studyRequest = StudyLaunchRequest(deck: nil, scope: .due)
                    } label: {
                        Text("全部一起")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(.mujiTextSecondary)
                            .padding(.horizontal, 11)
                            .padding(.vertical, 6)
                            .background(Color.mujiSecondarySurface)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(MujiPressableButtonStyle())
                    .layoutPriority(1)
                }
            }

            if dueDecks.count > 1 {
                Rectangle()
                    .fill(Color.mujiBorder.opacity(0.6))
                    .frame(height: 1)

                VStack(spacing: 8) {
                    ForEach(dueDecks) { deck in
                        let accent = Color.terminalColor(for: deck.colorTheme)
                        Button {
                            Haptics.light()
                            studyRequest = StudyLaunchRequest(deck: deck, scope: .due)
                        } label: {
                            HStack(spacing: 10) {
                                RoundedRectangle(cornerRadius: 1.5)
                                    .fill(accent)
                                    .frame(width: 3, height: 18)

                                Text(deck.name)
                                    .font(.system(size: 13, weight: .medium))
                                    .foregroundColor(.mujiTextPrimary)
                                    .lineLimit(1)

                                Spacer()

                                Text("\(deck.dueCount) 張")
                                    .font(.system(size: 12, weight: .medium))
                                    .foregroundColor(.mujiCrimson)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background(Color.mujiCrimson.opacity(0.08))
                                    .clipShape(Capsule())

                                Image(systemName: "chevron.right")
                                    .font(.system(size: 10, weight: .semibold))
                                    .foregroundColor(.mujiTextMuted)
                            }
                            .padding(.vertical, 7)
                            .padding(.horizontal, 10)
                            .background(Color.mujiSecondarySurface.opacity(0.65))
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                        }
                        .buttonStyle(MujiCardButtonStyle())
                    }
                }
            }
        }
        .mujiCard(cornerRadius: 12, padding: 14)
    }

    func metricColumn(title: String, value: String) -> some View {
        VStack(spacing: 3) {
            Text(value)
                .font(.system(size: 16, weight: .semibold))
                .foregroundColor(.mujiTextPrimary)
            Text(title)
                .font(.system(size: 11))
                .foregroundColor(.mujiTextSecondary)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: - Quick Study Section
    var quickStudySection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("快速複習")
                    .font(.mujiHeadline)
                    .foregroundColor(.mujiTextPrimary)
                Spacer()
                if store.decks.count > 3 {
                    Button {
                        Haptics.selection()
                        selectedTab = 1
                    } label: {
                        HStack(spacing: 3) {
                            Text("查看全部 (\(store.decks.count))")
                                .font(.system(size: 12, weight: .medium))
                            Image(systemName: "chevron.right")
                                .font(.system(size: 10, weight: .semibold))
                        }
                        .foregroundColor(.mujiTextSecondary)
                    }
                    .buttonStyle(.plain)
                }
            }

            if store.decks.isEmpty {
                VStack(spacing: 12) {
                    Image(systemName: "rectangle.stack")
                        .font(.system(size: 28, weight: .light))
                        .foregroundColor(.mujiTextMuted)

                    Text("尚未建立任何單字庫")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundColor(.mujiTextSecondary)

                    HStack(spacing: 10) {
                        Button {
                            Haptics.light()
                            showAddDeck = true
                        } label: {
                            Text("建立單字庫")
                                .font(.system(size: 13, weight: .medium))
                                .foregroundColor(.mujiButtonText)
                                .padding(.horizontal, 16)
                                .padding(.vertical, 8)
                                .background(Color.mujiTextPrimary)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(MujiPressableButtonStyle())

                        Button {
                            Haptics.light()
                            store.restoreSampleDecks()
                        } label: {
                            Text("載入範例字卡庫")
                                .font(.system(size: 13, weight: .medium))
                                .foregroundColor(.mujiTextPrimary)
                                .padding(.horizontal, 16)
                                .padding(.vertical, 8)
                                .background(Color.mujiSecondarySurface)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(MujiPressableButtonStyle())
                    }
                }
                .frame(maxWidth: .infinity)
                .mujiCard(cornerRadius: 12, padding: 24)
            } else {
                ForEach(store.decks.prefix(3)) { deck in
                    quickStudyCard(deck: deck)
                }
            }
        }
    }

    func quickStudyCard(deck: Deck) -> some View {
        let accent = Color.terminalColor(for: deck.colorTheme)

        return Button {
            Haptics.light()
            studyRequest = StudyLaunchRequest(deck: deck, scope: nil)
        } label: {
            HStack(spacing: 14) {
                // Subtle colored vertical bar indicating deck theme
                RoundedRectangle(cornerRadius: 2)
                    .fill(accent)
                    .frame(width: 3.5, height: 38)

                VStack(alignment: .leading, spacing: 4) {
                    Text(deck.name)
                        .font(.system(size: 15, weight: .medium))
                        .foregroundColor(.mujiTextPrimary)
                        .lineLimit(1)

                    HStack(spacing: 8) {
                        Text("\(deck.cards.count) 張單字")
                            .font(.mujiCaption)
                            .foregroundColor(.mujiTextSecondary)

                        Text("•")
                            .font(.mujiCaption)
                            .foregroundColor(.mujiBorder)

                        Text("已掌握 \(String(format: "%.0f", deck.progressPercent))%")
                            .font(.mujiCaption)
                            .foregroundColor(deck.progressPercent >= 80 ? .mujiSage : .mujiTextSecondary)

                        if deck.dueCount > 0 {
                            Text("待複習 \(deck.dueCount)")
                                .font(.system(size: 10, weight: .medium))
                                .foregroundColor(.mujiCrimson)
                                .padding(.horizontal, 6)
                                .padding(.vertical, 1.5)
                                .background(Color.mujiCrimson.opacity(0.08))
                                .clipShape(Capsule())
                        }
                    }
                }

                Spacer()

                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(.mujiTextMuted)
            }
            .mujiCard(cornerRadius: 12, padding: 14)
        }
        .buttonStyle(MujiCardButtonStyle())
    }
}

#Preview {
    HomeView()
        .environmentObject(DeckStore())
        .preferredColorScheme(.light)
}
