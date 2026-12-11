import SwiftUI
import WidgetKit

// MARK: - Données (miroir de src/lib/widgetData.ts)

private let appGroup = "group.com.horsetrack.app"
private let widgetKey = "widgetData"

/// Même règle que l'app (src/i18n) : français si le téléphone est en
/// français, anglais pour toutes les autres langues.
private let isFrench = Locale.preferredLanguages.first?.lowercased().hasPrefix("fr") ?? true

private func L(_ fr: String, _ en: String) -> String { isFrench ? fr : en }

/// Champs ajoutés après la première version : optionnels, pour relire sans
/// erreur ce qu'une ancienne version de l'app a écrit.
struct WidgetData: Codable {
    let day: String?
    let horseName: String
    let todaySessionTitle: String?
    let todaySessionDurationMin: Int?
    let todaySessionTime: String?
    let todaySessionDone: Bool?
    let weeklyDone: Int
    let weeklyTotal: Int
    let nextEventTitle: String?
    let nextEventDay: String?
    let nextEventTime: String?
    let alertsCount: Int?
    /// Cheval vivant (widget « Mon cheval ») : absents tant que la
    /// fonctionnalité est éteinte dans l'app.
    let mood: String?
    let coat: String?
    let streakWeeks: Int?
    let lastActivityDay: String?
    /// Bloc de programme en cours (widget « Son programme ») : absents sans
    /// bloc, ou depuis une version de l'app d'avant le widget.
    var programTitle: String? = nil
    var programWeek: Int? = nil
    var programTotalWeeks: Int? = nil
    var programDone: Int? = nil
    var programPlanned: Int? = nil
    var programNextDay: String? = nil
    var programNextTitle: String? = nil

    /// Aperçu de la galerie de widgets uniquement — jamais affiché à la place
    /// de vraies données (cf. `HorsetrackEntry.data == nil`).
    static let preview = WidgetData(
        day: dayString(Date()),
        horseName: "Éclair",
        todaySessionTitle: "Dressage",
        todaySessionDurationMin: 45,
        todaySessionTime: "18:00",
        todaySessionDone: false,
        weeklyDone: 2,
        weeklyTotal: 4,
        nextEventTitle: "Maréchal",
        nextEventDay: dayString(Calendar.current.date(byAdding: .day, value: 2, to: Date()) ?? Date()),
        nextEventTime: nil,
        alertsCount: 0,
        mood: "rayonnant",
        coat: "bai",
        streakWeeks: 5,
        lastActivityDay: dayString(Date()),
        programTitle: L("Progresser : le plat", "Progress: flatwork"),
        programWeek: 2,
        programTotalWeeks: 6,
        programDone: 4,
        programPlanned: 18,
        programNextDay: dayString(Date()),
        programNextTitle: L("Assouplissements", "Suppling")
    )
}

private func dayString(_ date: Date) -> String {
    let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
}

private func parseDay(_ value: String?) -> Date? {
    guard let value else { return nil }
    let parts = value.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    return Calendar.current.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
}

/// « Aujourd'hui », « Demain », sinon « jeu. 30 oct. » — calculé à
/// l'affichage, jamais figé au moment où l'app a écrit les données.
private func whenLabel(day: String?, time: String?, now: Date) -> String? {
    guard let date = parseDay(day) else { return nil }
    let cal = Calendar.current
    var label: String
    if cal.isDate(date, inSameDayAs: now) {
        label = L("Aujourd'hui", "Today")
    } else if let tomorrow = cal.date(byAdding: .day, value: 1, to: now), cal.isDate(date, inSameDayAs: tomorrow) {
        label = L("Demain", "Tomorrow")
    } else {
        let f = DateFormatter()
        f.locale = Locale(identifier: isFrench ? "fr_FR" : "en_GB")
        f.setLocalizedDateFormatFromTemplate("EEEdMMM")
        label = f.string(from: date)
    }
    if let time, !time.isEmpty { label += " · \(time)" }
    return label
}

// MARK: - Timeline

struct HorsetrackEntry: TimelineEntry {
    let date: Date
    /// nil tant que l'app n'a jamais écrit : on invite alors à l'ouvrir.
    let data: WidgetData?

    /// Les données décrivent-elles bien le jour affiché ? Après minuit, sans
    /// réouverture de l'app, la séance « du jour » serait celle de la veille.
    var isCurrentDay: Bool {
        guard let data, let day = parseDay(data.day) else { return false }
        return Calendar.current.isDate(day, inSameDayAs: date)
    }

    /// Humeur à la date affichée : celle écrite par l'app, ajustée si l'app
    /// n'a pas été rouverte depuis (mêmes seuils que src/horses/livingHorse.ts :
    /// « il t'attend » à 5 jours sans rien, plus de « bonne humeur » après 2).
    var livingMood: String? {
        guard let data, let mood = data.mood else { return nil }
        guard let last = parseDay(data.lastActivityDay) else { return mood }
        let days = Calendar.current.dateComponents([.day], from: last, to: Calendar.current.startOfDay(for: date)).day ?? 0
        if days >= 5 { return "attend" }
        if days > 2 && (mood == "content" || mood == "rayonnant") { return "calme" }
        return mood
    }

    /// Prochain événement encore à venir à la date affichée.
    var nextEventLabel: String? {
        guard let data, let title = data.nextEventTitle, let day = parseDay(data.nextEventDay) else { return nil }
        guard day >= Calendar.current.startOfDay(for: date) else { return nil }
        guard let when = whenLabel(day: data.nextEventDay, time: data.nextEventTime, now: date) else { return nil }
        return "\(title) · \(when)"
    }
}

struct HorsetrackProvider: TimelineProvider {
    func placeholder(in context: Context) -> HorsetrackEntry {
        HorsetrackEntry(date: .now, data: .preview)
    }

    func getSnapshot(in context: Context, completion: @escaping (HorsetrackEntry) -> Void) {
        // Galerie de widgets : un aperçu parlant si l'app n'a encore rien écrit.
        let data = load() ?? (context.isPreview ? .preview : nil)
        completion(HorsetrackEntry(date: .now, data: data))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HorsetrackEntry>) -> Void) {
        let data = load()
        let now = Date()
        // Une entrée maintenant, une autre à minuit : le libellé « Demain »
        // devient « Aujourd'hui » et la séance de la veille disparaît, même si
        // l'app n'est pas rouverte. L'app redemande un rendu à chaque changement.
        let midnight = Calendar.current.startOfDay(for: Calendar.current.date(byAdding: .day, value: 1, to: now) ?? now)
        let entries = [HorsetrackEntry(date: now, data: data), HorsetrackEntry(date: midnight, data: data)]
        completion(Timeline(entries: entries, policy: .after(midnight.addingTimeInterval(60))))
    }

    private func load() -> WidgetData? {
        guard
            let defaults = UserDefaults(suiteName: appGroup),
            let json = defaults.string(forKey: widgetKey),
            let jsonData = json.data(using: .utf8)
        else { return nil }
        return try? JSONDecoder().decode(WidgetData.self, from: jsonData)
    }
}

// MARK: - Éléments communs

private struct WeekProgress: View {
    let done: Int
    let total: Int

    private var progress: Double {
        guard total > 0 else { return 0 }
        return min(1, Double(done) / Double(total))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(.secondary.opacity(0.2)).frame(height: 4)
                    Capsule().fill(Color.accentColor).frame(width: geo.size.width * progress, height: 4)
                }
            }
            .frame(height: 4)
            Text(
                total > 0
                    ? L("\(done)/\(total) séance\(total > 1 ? "s" : "") cette semaine", "\(done)/\(total) session\(total > 1 ? "s" : "") this week")
                    : L("Aucune séance cette semaine", "No sessions this week")
            )
                .font(.system(size: 10))
                .foregroundStyle(.secondary)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
    }
}

private struct TodayBlock: View {
    let entry: HorsetrackEntry
    let titleSize: CGFloat

    var body: some View {
        if let data = entry.data, entry.isCurrentDay, let title = data.todaySessionTitle {
            HStack(spacing: 4) {
                if data.todaySessionDone == true {
                    Image(systemName: "checkmark.circle.fill").foregroundStyle(.green)
                }
                Text(title)
                    .font(.system(size: titleSize, weight: .bold))
                    .lineLimit(2)
                    .strikethrough(data.todaySessionDone == true, color: .secondary)
            }
            let details = [data.todaySessionTime, data.todaySessionDurationMin.map { "\($0) min" }]
                .compactMap { $0 }
                .joined(separator: " · ")
            if !details.isEmpty {
                Text(details).font(.system(size: 11)).foregroundStyle(.secondary)
            }
        } else {
            Text(L("Pas de séance prévue", "No session planned"))
                .font(.system(size: titleSize - 1, weight: .semibold))
                .foregroundStyle(.secondary)
                .lineLimit(2)
        }
    }
}

private struct EmptyStateView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Image(systemName: "figure.equestrian.sports")
                .font(.system(size: 22))
                .foregroundStyle(Color.accentColor)
            Text(L("Ouvre Horsetrack pour afficher ta journée", "Open Horsetrack to see your day"))
                .font(.system(size: 13, weight: .semibold))
                .lineLimit(3)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

// MARK: - Petit widget

struct SmallView: View {
    let entry: HorsetrackEntry

    var body: some View {
        if let data = entry.data {
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 4) {
                    Text(data.horseName)
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                    Spacer(minLength: 0)
                    if let alerts = data.alertsCount, alerts > 0 {
                        Label("\(alerts)", systemImage: "exclamationmark.triangle.fill")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(.orange)
                            .labelStyle(.titleAndIcon)
                    }
                }
                Spacer(minLength: 4)
                TodayBlock(entry: entry, titleSize: 14)
                Spacer(minLength: 6)
                WeekProgress(done: entry.isCurrentDay ? data.weeklyDone : 0, total: entry.isCurrentDay ? data.weeklyTotal : 0)
            }
        } else {
            EmptyStateView()
        }
    }
}

// MARK: - Widget moyen

struct MediumView: View {
    let entry: HorsetrackEntry

    var body: some View {
        if let data = entry.data {
            HStack(alignment: .top, spacing: 14) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(L("AUJOURD'HUI", "TODAY"))
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundStyle(.secondary)
                        .kerning(0.5)
                    Text(data.horseName)
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                    Spacer(minLength: 4)
                    TodayBlock(entry: entry, titleSize: 15)
                    Spacer(minLength: 6)
                    WeekProgress(done: entry.isCurrentDay ? data.weeklyDone : 0, total: entry.isCurrentDay ? data.weeklyTotal : 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                Rectangle().fill(.secondary.opacity(0.2)).frame(width: 1)

                VStack(alignment: .leading, spacing: 4) {
                    Text(L("ENSUITE", "NEXT"))
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundStyle(.secondary)
                        .kerning(0.5)
                    if let next = entry.nextEventLabel {
                        Text(next)
                            .font(.system(size: 13, weight: .semibold))
                            .lineLimit(3)
                    } else {
                        Text(L("Rien de prévu", "Nothing planned"))
                            .font(.system(size: 13))
                            .foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 4)
                    if let alerts = data.alertsCount, alerts > 0 {
                        Label(
                            L("\(alerts) point\(alerts > 1 ? "s" : "") à surveiller", "\(alerts) thing\(alerts > 1 ? "s" : "") to watch"),
                            systemImage: "exclamationmark.triangle.fill"
                        )
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(.orange)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        } else {
            EmptyStateView()
        }
    }
}

// MARK: - Écran verrouillé

/// Séance du jour en une ligne (« Dressage · 18:00 »), ou rien de prévu.
private func todayLine(_ entry: HorsetrackEntry) -> String {
    guard let data = entry.data, entry.isCurrentDay, let title = data.todaySessionTitle else {
        return L("Pas de séance prévue", "No session planned")
    }
    let prefix = data.todaySessionDone == true ? "✓ " : ""
    return [prefix + title, data.todaySessionTime].compactMap { $0 }.joined(separator: " · ")
}

struct RectangularView: View {
    let entry: HorsetrackEntry

    var body: some View {
        if let data = entry.data {
            VStack(alignment: .leading, spacing: 1) {
                Label(data.horseName, systemImage: "figure.equestrian.sports")
                    .font(.system(size: 12, weight: .semibold))
                    .lineLimit(1)
                Text(todayLine(entry))
                    .font(.system(size: 14, weight: .bold))
                    .lineLimit(1)
                if let next = entry.nextEventLabel {
                    Text(next).font(.system(size: 12)).lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            Text(L("Ouvre Horsetrack", "Open Horsetrack")).font(.system(size: 13, weight: .semibold))
        }
    }
}

struct InlineView: View {
    let entry: HorsetrackEntry

    var body: some View {
        Label(entry.data == nil ? "Horsetrack" : todayLine(entry), systemImage: "figure.equestrian.sports")
    }
}

/// Jauge des séances faites cette semaine.
struct CircularView: View {
    let entry: HorsetrackEntry

    var body: some View {
        let done = entry.isCurrentDay ? entry.data?.weeklyDone ?? 0 : 0
        let total = entry.isCurrentDay ? entry.data?.weeklyTotal ?? 0 : 0
        Gauge(value: Double(min(done, max(total, 1))), in: 0...Double(max(total, 1))) {
            Image(systemName: "figure.equestrian.sports")
        } currentValueLabel: {
            Text("\(done)/\(total)")
        }
        .gaugeStyle(.accessoryCircularCapacity)
    }
}

// MARK: - Mon cheval (cheval vivant)

private let knownCoats: Set<String> = ["bai", "bai_brun", "alezan", "noir", "gris", "isabelle", "palomino"]

private func moodTitle(_ mood: String, _ name: String) -> String {
    switch mood {
    case "rayonnant": return L("\(name) rayonne", "\(name) is glowing")
    case "content": return L("\(name) est de bonne humeur", "\(name) is in a good mood")
    case "attend": return L("\(name) t'attend", "\(name) is waiting for you")
    default: return L("\(name) profite du calme", "\(name) is enjoying the quiet")
    }
}

struct HorseView: View {
    let entry: HorsetrackEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        if let data = entry.data, let mood = entry.livingMood {
            let coat = knownCoats.contains(data.coat ?? "") ? data.coat! : "bai"
            let image = Image("horse_\(mood)_\(coat)").resizable().scaledToFit()
            let streak = data.streakWeeks ?? 0
            if family == .systemSmall {
                VStack(spacing: 2) {
                    ZStack {
                        Circle().fill(Color(red: 0.953, green: 0.914, blue: 0.875))
                        image.padding(6)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    Text(moodTitle(mood, data.horseName))
                        .font(.system(size: 12, weight: .bold))
                        .lineLimit(2)
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.8)
                }
            } else {
                HStack(spacing: 14) {
                    ZStack {
                        Circle().fill(Color(red: 0.953, green: 0.914, blue: 0.875))
                        image.padding(8)
                    }
                    .aspectRatio(1, contentMode: .fit)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(moodTitle(mood, data.horseName))
                            .font(.system(size: 16, weight: .bold))
                            .lineLimit(2)
                        if streak >= 2 {
                            Label(L("\(streak) semaines d'affilée", "\(streak) weeks in a row"), systemImage: "flame.fill")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(Color.accentColor)
                        }
                        Spacer(minLength: 2)
                        Text(L("Ouvre Horsetrack pour noter ta séance", "Open Horsetrack to log your session"))
                            .font(.system(size: 11))
                            .foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        } else {
            EmptyStateView()
        }
    }
}

struct HorsetrackHorseWidget: Widget {
    let kind = "HorsetrackHorseWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HorsetrackProvider()) { entry in
            HorseView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName(L("Mon cheval", "My horse"))
        .description(L("Ton cheval et son humeur de la semaine.", "Your horse and its mood this week."))
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Choix de la vue selon la taille

struct HorsetrackWidgetEntryView: View {
    let entry: HorsetrackEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        switch family {
        case .systemSmall:
            SmallView(entry: entry)
        case .accessoryRectangular:
            RectangularView(entry: entry)
        case .accessoryInline:
            InlineView(entry: entry)
        case .accessoryCircular:
            CircularView(entry: entry)
        default:
            MediumView(entry: entry)
        }
    }
}

// MARK: - Déclaration

@main
struct HorsetrackWidgets: WidgetBundle {
    var body: some Widget {
        HorsetrackWidget()
        HorsetrackHorseWidget()
        GuidedSessionLiveActivity()
        RideSessionLiveActivity()
        HorsetrackProgramWidget()
    }
}

struct HorsetrackWidget: Widget {
    let kind = "HorsetrackWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HorsetrackProvider()) { entry in
            HorsetrackWidgetEntryView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("Horsetrack")
        .description(L("Ta séance du jour, ta semaine et ce qui arrive ensuite.", "Today's session, your week and what's next."))
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline, .accessoryCircular])
    }
}

// MARK: - Aperçus Xcode

#Preview("Petit", as: .systemSmall) {
    HorsetrackWidget()
} timeline: {
    HorsetrackEntry(date: .now, data: .preview)
    HorsetrackEntry(date: .now, data: nil)
}

#Preview("Moyen", as: .systemMedium) {
    HorsetrackWidget()
} timeline: {
    HorsetrackEntry(date: .now, data: .preview)
    HorsetrackEntry(date: .now, data: nil)
}

#Preview("Mon cheval", as: .systemMedium) {
    HorsetrackHorseWidget()
} timeline: {
    HorsetrackEntry(date: .now, data: .preview)
}

// MARK: - Son programme

/// Prochaine séance du bloc encore à venir à la date affichée.
private func programNext(_ data: WidgetData, now: Date) -> String? {
    guard let title = data.programNextTitle, let day = parseDay(data.programNextDay) else { return nil }
    guard day >= Calendar.current.startOfDay(for: now) else { return nil }
    guard let when = whenLabel(day: data.programNextDay, time: nil, now: now) else { return nil }
    return "\(title) · \(when)"
}

/// Une case par semaine du bloc : faite, en cours, à venir.
private struct ProgramWeeks: View {
    let week: Int
    let total: Int
    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<max(1, total), id: \.self) { i in
                Capsule()
                    .fill(i < week ? Color.accentColor : Color.secondary.opacity(0.25))
                    .frame(height: 5)
            }
        }
    }
}

struct ProgramView: View {
    let entry: HorsetrackEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        if let data = entry.data, let title = data.programTitle, let week = data.programWeek, let total = data.programTotalWeeks {
            let next = programNext(data, now: entry.date)
            let weekLabel = L("Semaine \(week) sur \(total)", "Week \(week) of \(total)")
            switch family {
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.headline).lineLimit(1)
                    Text(weekLabel).font(.caption)
                    if let next { Text(next).font(.caption2).lineLimit(1) }
                }
            case .systemMedium:
                HStack(alignment: .top, spacing: 14) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(L("SON PROGRAMME", "THE PROGRAMME")).font(.system(size: 11, weight: .bold)).foregroundStyle(Color.accentColor)
                        Text(title).font(.system(size: 16, weight: .bold)).lineLimit(2)
                        Spacer(minLength: 2)
                        Text(weekLabel).font(.system(size: 12, weight: .semibold))
                        ProgramWeeks(week: week, total: total)
                        if let done = data.programDone, let planned = data.programPlanned, planned > 0 {
                            Text(L("\(done) séances faites sur \(planned)", "\(done) of \(planned) sessions done"))
                                .font(.system(size: 11)).foregroundStyle(.secondary)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(L("Prochaine séance", "Next session")).font(.system(size: 11, weight: .semibold)).foregroundStyle(.secondary)
                        Text(next ?? L("Rien de prévu", "Nothing planned")).font(.system(size: 14, weight: .semibold)).lineLimit(3)
                        Spacer(minLength: 2)
                        Image(systemName: "figure.equestrian.sports").font(.title2).foregroundStyle(Color.accentColor)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            default:
                VStack(alignment: .leading, spacing: 6) {
                    Text(L("SON PROGRAMME", "THE PROGRAMME")).font(.system(size: 10, weight: .bold)).foregroundStyle(Color.accentColor)
                    Text(title).font(.system(size: 14, weight: .bold)).lineLimit(2).minimumScaleFactor(0.85)
                    Spacer(minLength: 2)
                    Text(weekLabel).font(.system(size: 11, weight: .semibold))
                    ProgramWeeks(week: week, total: total)
                    if let next { Text(next).font(.system(size: 11)).foregroundStyle(.secondary).lineLimit(2) }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        } else if entry.data != nil {
            VStack(alignment: .leading, spacing: 6) {
                Image(systemName: "figure.equestrian.sports").font(.title3).foregroundStyle(Color.accentColor)
                Text(L("Pas de programme en cours", "No programme running")).font(.system(size: 13, weight: .bold))
                Text(L("Choisis-en un dans l'onglet Coach.", "Pick one in the Coach tab.")).font(.system(size: 11)).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        } else {
            EmptyStateView()
        }
    }
}

struct HorsetrackProgramWidget: Widget {
    let kind = "HorsetrackProgramWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HorsetrackProvider()) { entry in
            ProgramView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
                .widgetURL(URL(string: "horsetrack://coaching"))
        }
        .configurationDisplayName(L("Son programme", "The programme"))
        .description(L("Le programme de ton cheval : la semaine et la prochaine séance.", "Your horse's programme: the week and the next session."))
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
    }
}

#Preview("Son programme", as: .systemMedium) {
    HorsetrackProgramWidget()
} timeline: {
    HorsetrackEntry(date: .now, data: .preview)
}
