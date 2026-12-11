import ActivityKit
import SwiftUI
import WidgetKit

/// Même règle que l'app : français si le téléphone est en français.
private let liveIsFrench = Locale.preferredLanguages.first?.lowercased().hasPrefix("fr") ?? true
private func LA(_ fr: String, _ en: String) -> String { liveIsFrench ? fr : en }

/// Live Activity de la séance guidée : l'exercice en cours, son compte à
/// rebours, la progression de la séance et l'exercice suivant, sur l'écran
/// verrouillé et dans la Dynamic Island. Le compte à rebours avance seul
/// (Text(timerInterval:)), sans réveiller l'app.
@available(iOS 16.2, *)
struct GuidedSessionLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: GuidedSessionAttributes.self) { context in
      VStack(alignment: .leading, spacing: 10) {
        HStack(spacing: 8) {
          LiveBadge(symbol: "figure.equestrian.sports")
          Text(context.attributes.horseName.isEmpty ? "Horsetrack" : context.attributes.horseName)
            .font(.subheadline.weight(.semibold))
          Spacer(minLength: 4)
          Text(LA("Étape \(context.state.step)/\(context.state.total)", "Step \(context.state.step)/\(context.state.total)"))
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
        }
        HStack(alignment: .firstTextBaseline, spacing: 12) {
          Text(context.state.title)
            .font(.headline)
            .lineLimit(2)
          Spacer(minLength: 8)
          GuidedTimer(state: context.state)
            .font(.system(size: 34, weight: .semibold, design: .rounded).monospacedDigit())
            .foregroundStyle(context.state.paused ? Color.secondary : Color.accentColor)
        }
        StepBar(step: context.state.step, total: context.state.total)
        if let next = context.state.next, !next.isEmpty {
          Text(LA("Ensuite : \(next)", "Next: \(next)"))
            .font(.caption)
            .foregroundStyle(.secondary)
            .lineLimit(1)
        }
      }
      .padding(16)
      .activityBackgroundTint(Color("$widgetBackground"))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          LiveBadge(symbol: "figure.equestrian.sports")
        }
        DynamicIslandExpandedRegion(.trailing) {
          GuidedTimer(state: context.state)
            .font(.title2.monospacedDigit().weight(.semibold))
            .foregroundStyle(Color.accentColor)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(LA("Étape \(context.state.step)/\(context.state.total)", "Step \(context.state.step)/\(context.state.total)"))
            .font(.caption.weight(.semibold))
            .foregroundStyle(.secondary)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            Text(context.state.title).font(.subheadline.weight(.semibold)).lineLimit(2)
            StepBar(step: context.state.step, total: context.state.total)
            if let next = context.state.next, !next.isEmpty {
              Text(LA("Ensuite : \(next)", "Next: \(next)")).font(.caption).foregroundStyle(.secondary).lineLimit(1)
            }
          }
        }
      } compactLeading: {
        Image(systemName: "figure.equestrian.sports").foregroundStyle(Color.accentColor)
      } compactTrailing: {
        GuidedTimer(state: context.state).monospacedDigit().frame(maxWidth: 52)
      } minimal: {
        Image(systemName: context.state.paused ? "pause.fill" : "timer").foregroundStyle(Color.accentColor)
      }
    }
  }
}

/// Séance en direct (GPS) : chrono, distance et vitesse, sur l'écran
/// verrouillé et dans la Dynamic Island. Le chrono avance seul.
@available(iOS 16.2, *)
struct RideSessionLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RideSessionAttributes.self) { context in
      VStack(alignment: .leading, spacing: 12) {
        HStack(spacing: 8) {
          LiveBadge(symbol: context.state.paused ? "pause.fill" : "location.fill")
          Text(context.attributes.horseName.isEmpty ? "Horsetrack" : context.attributes.horseName)
            .font(.subheadline.weight(.semibold))
          Spacer(minLength: 4)
          Text(context.state.paused ? LA("En pause", "Paused") : LA("Séance en direct", "Live session"))
            .font(.caption.weight(.semibold))
            .foregroundStyle(context.state.paused ? Color.secondary : Color.accentColor)
        }
        if context.isStale {
          Text(LA("Plus de nouvelles de la séance : ouvre Horsetrack pour la reprendre.", "No news from the session: open Horsetrack to resume it."))
            .font(.caption)
            .foregroundStyle(.secondary)
        }
        HStack(alignment: .bottom) {
          RideStat(label: LA("Temps", "Time")) {
            RideTimer(state: context.state)
          }
          Spacer(minLength: 8)
          RideStat(label: LA("Distance (km)", "Distance (km)")) {
            Text(km(context.state.distanceKm))
          }
          Spacer(minLength: 8)
          RideStat(label: LA("Vitesse (km/h)", "Speed (km/h)")) {
            Text(speed(context.state.speedKmh))
          }
        }
      }
      .padding(16)
      .activityBackgroundTint(Color("$widgetBackground"))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          RideStat(label: LA("Temps", "Time")) { RideTimer(state: context.state) }
        }
        DynamicIslandExpandedRegion(.trailing) {
          RideStat(label: "km") { Text(km(context.state.distanceKm)) }
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack {
            Image(systemName: "figure.equestrian.sports").foregroundStyle(Color.accentColor)
            Text(context.attributes.horseName).font(.caption.weight(.semibold))
            Spacer()
            Text("\(speed(context.state.speedKmh)) km/h").font(.caption.monospacedDigit()).foregroundStyle(.secondary)
          }
        }
      } compactLeading: {
        Image(systemName: context.state.paused ? "pause.fill" : "figure.equestrian.sports").foregroundStyle(Color.accentColor)
      } compactTrailing: {
        if let d = context.state.distanceKm {
          Text("\(km(d)) km").monospacedDigit().font(.caption.weight(.semibold))
        } else {
          RideTimer(state: context.state).monospacedDigit().frame(maxWidth: 56)
        }
      } minimal: {
        Image(systemName: "figure.equestrian.sports").foregroundStyle(Color.accentColor)
      }
    }
  }
}

// MARK: - Éléments

private func km(_ v: Double?) -> String {
  guard let v else { return "–" }
  return String(format: liveIsFrench ? "%.1f" : "%.1f", v).replacingOccurrences(of: ".", with: liveIsFrench ? "," : ".")
}

private func speed(_ v: Double?) -> String {
  guard let v else { return "–" }
  return String(format: "%.0f", max(0, v))
}

@available(iOS 16.2, *)
private struct LiveBadge: View {
  let symbol: String
  var body: some View {
    Image(systemName: symbol)
      .font(.caption.weight(.bold))
      .foregroundStyle(.white)
      .frame(width: 26, height: 26)
      .background(Circle().fill(Color.accentColor))
  }
}

@available(iOS 16.2, *)
private struct StepBar: View {
  let step: Int
  let total: Int
  var body: some View {
    HStack(spacing: 3) {
      ForEach(0..<max(1, total), id: \.self) { i in
        Capsule()
          .fill(i < step ? Color.accentColor : Color.secondary.opacity(0.25))
          .frame(height: 4)
      }
    }
  }
}

@available(iOS 16.2, *)
private struct RideStat<Value: View>: View {
  let label: String
  @ViewBuilder let value: () -> Value
  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      value()
        .font(.system(size: 26, weight: .semibold, design: .rounded).monospacedDigit())
      Text(label.uppercased())
        .font(.caption2.weight(.semibold))
        .foregroundStyle(.secondary)
    }
  }
}

@available(iOS 16.2, *)
private struct RideTimer: View {
  let state: RideSessionAttributes.ContentState
  var body: some View {
    if state.paused {
      let s = Int(state.elapsed)
      Text(s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60) : String(format: "%d:%02d", s / 60, s % 60))
    } else {
      Text(timerInterval: state.startedAt...Date.distantFuture, countsDown: false)
    }
  }
}

@available(iOS 16.2, *)
private struct GuidedTimer: View {
  let state: GuidedSessionAttributes.ContentState
  var body: some View {
    if state.paused {
      let s = Int(state.remaining)
      Text(String(format: "%d:%02d", s / 60, s % 60))
    } else {
      Text(timerInterval: Date()...max(Date(), state.endsAt), countsDown: true)
    }
  }
}
