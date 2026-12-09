import ActivityKit
import SwiftUI
import WidgetKit

/// Live Activity de la séance guidée : l'exercice en cours et son compte à
/// rebours, sur l'écran verrouillé et dans la Dynamic Island. Le compte à
/// rebours avance seul (Text(timerInterval:)), sans réveiller l'app.
@available(iOS 16.2, *)
struct GuidedSessionLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: GuidedSessionAttributes.self) { context in
      HStack(alignment: .center, spacing: 12) {
        Image(systemName: "figure.equestrian.sports")
          .font(.title2)
          .foregroundStyle(Color.accentColor)
        VStack(alignment: .leading, spacing: 2) {
          Text("\(context.attributes.horseName) · \(context.state.step)/\(context.state.total)")
            .font(.caption)
            .foregroundStyle(.secondary)
          Text(context.state.title)
            .font(.headline)
            .lineLimit(2)
        }
        Spacer(minLength: 8)
        GuidedTimer(state: context.state)
          .font(.title2.monospacedDigit().weight(.semibold))
      }
      .padding(16)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: "figure.equestrian.sports").foregroundStyle(Color.accentColor)
        }
        DynamicIslandExpandedRegion(.trailing) {
          GuidedTimer(state: context.state).font(.title3.monospacedDigit())
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(context.state.title).font(.subheadline).lineLimit(2)
        }
      } compactLeading: {
        Image(systemName: "figure.equestrian.sports").foregroundStyle(Color.accentColor)
      } compactTrailing: {
        GuidedTimer(state: context.state).monospacedDigit().frame(maxWidth: 52)
      } minimal: {
        Image(systemName: "timer").foregroundStyle(Color.accentColor)
      }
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
