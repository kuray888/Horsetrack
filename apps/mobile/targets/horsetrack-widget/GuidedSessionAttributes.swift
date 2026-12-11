import ActivityKit
import Foundation

/// Séance guidée en cours (Live Activity). Définition identique dans
/// l'extension du widget (targets/horsetrack-widget) : ActivityKit relie
/// les deux par le nom du type.
@available(iOS 16.1, *)
public struct GuidedSessionAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    public var title: String
    public var step: Int
    public var total: Int
    /// Fin de l'étape en cours (le compte à rebours tourne sans l'app).
    public var endsAt: Date
    public var paused: Bool
    /// Secondes restantes, affichées quand la séance est en pause.
    public var remaining: Double
    /// L'exercice suivant (« Ensuite : … »), absent à la dernière étape ou
    /// depuis un ancien build.
    public var next: String?
  }

  public var horseName: String
}
