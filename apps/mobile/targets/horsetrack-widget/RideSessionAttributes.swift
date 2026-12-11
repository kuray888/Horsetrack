import ActivityKit
import Foundation

/// Séance en direct en cours (Live Activity) : chrono, distance, vitesse.
/// Définition identique dans l'extension du widget (targets/horsetrack-widget)
/// et dans le module (modules/guided-activity) : ActivityKit relie les deux
/// par le nom du type.
@available(iOS 16.1, *)
public struct RideSessionAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /// Début « effectif » (heure actuelle moins le temps actif) : le chrono
    /// avance seul avec Text(timerInterval:), sans réveiller l'app.
    public var startedAt: Date
    public var paused: Bool
    /// Secondes actives, affichées en pause.
    public var elapsed: Double
    /// Distance en km, nil sans GPS.
    public var distanceKm: Double?
    /// Vitesse du moment en km/h, nil sans GPS.
    public var speedKmh: Double?
  }

  public var horseName: String
}
