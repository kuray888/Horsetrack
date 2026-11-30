//
//  HorsetrackDesignSystem.swift
//  Charte « Indigo Lin » — voir Design/DESIGN.md
//
//  Polices à embarquer (Google Fonts, licence OFL) et à déclarer dans Info.plist > UIAppFonts :
//  Fraunces (SemiBold, SemiBold Italic) · DM Sans (Regular, Medium, SemiBold, Bold)
//  Vérifier les noms PostScript exacts après import (ils peuvent varier selon les fichiers).
//

import SwiftUI
import UIKit

// MARK: - Couleurs

extension Color {
    // Marque
    static let htBackground     = Color(light: 0xFAF6F2, dark: 0x161311)
    static let htSurface        = Color(light: 0xFFFFFF, dark: 0x221D1A)
    static let htBorder         = Color(light: 0xF0E4D8, dark: 0x352E29)
    static let htPrimary        = Color(light: 0x231B6B, dark: 0xA39BFF)
    static let htOnPrimary      = Color(light: 0xFFFFFF, dark: 0x161311)
    static let htAccent         = Color(light: 0xD96B43, dark: 0xEB8A62)
    static let htText           = Color(light: 0x2D3A3A, dark: 0xF3EDE6)
    static let htTextSecondary  = Color(light: 0x8A8178, dark: 0xA89E93)
    static let htTrack          = Color(light: 0xF3E9DF, dark: 0x2C2622)

    // Jauge « Bien-être du jour » + couleurs de catégorie
    static let htGaugeSession   = Color(light: 0x5E9E6E, dark: 0x74B985)
    static let htGaugeCare      = Color(light: 0x3D6FD1, dark: 0x6E95EA)
    static let htGaugeJournal   = Color(light: 0xE3B341, dark: 0xEDC45E)
    static let htGaugeRest      = Color(light: 0xA99BE0, dark: 0xBBAEF0)
    static let htGaugePlanning  = Color(light: 0xE58A4E, dark: 0xF09D63)

    init(light: UInt32, dark: UInt32) {
        self.init(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: dark) : UIColor(hex: light) })
    }
}

extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1) {
        self.init(red: CGFloat((hex >> 16) & 0xFF) / 255,
                  green: CGFloat((hex >> 8) & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255,
                  alpha: alpha)
    }
}

/// Catégories partagées par la jauge, le planning, le journal et les filtres.
enum HTCategory: CaseIterable {
    case session, care, journal, rest, planning

    var color: Color {
        switch self {
        case .session:  return .htGaugeSession
        case .care:     return .htGaugeCare
        case .journal:  return .htGaugeJournal
        case .rest:     return .htGaugeRest
        case .planning: return .htGaugePlanning
        }
    }

    var label: String {
        switch self {
        case .session:  return "Séance"
        case .care:     return "Soin"
        case .journal:  return "Journal"
        case .rest:     return "Repos"
        case .planning: return "Planning"
        }
    }
}

// MARK: - Typographie (Dynamic Type)

enum HTFontName {
    static let serif         = "Fraunces-SemiBold"
    static let serifItalic   = "Fraunces-SemiBoldItalic"
    static let sansRegular   = "DMSans-Regular"
    static let sansMedium    = "DMSans-Medium"
    static let sansSemiBold  = "DMSans-SemiBold"
    static let sansBold      = "DMSans-Bold"
}

extension Font {
    static let htLargeTitle = Font.custom(HTFontName.serif, size: 30, relativeTo: .largeTitle)
    static let htTitle      = Font.custom(HTFontName.serif, size: 25, relativeTo: .title)
    static let htTitle2     = Font.custom(HTFontName.serif, size: 20, relativeTo: .title2)
    static let htHeadline   = Font.custom(HTFontName.sansBold, size: 15, relativeTo: .headline)
    static let htBody       = Font.custom(HTFontName.sansRegular, size: 15, relativeTo: .body)
    static let htCallout    = Font.custom(HTFontName.sansMedium, size: 14, relativeTo: .callout)
    static let htCaption    = Font.custom(HTFontName.sansMedium, size: 12, relativeTo: .caption)
    static let htOverline   = Font.custom(HTFontName.sansBold, size: 11, relativeTo: .caption2)
    static let htMetric     = Font.custom(HTFontName.serif, size: 26, relativeTo: .title).monospacedDigit()

    static func htSerifItalic(_ size: CGFloat, relativeTo style: Font.TextStyle = .title) -> Font {
        .custom(HTFontName.serifItalic, size: size, relativeTo: style)
    }
}

// MARK: - Espacements, rayons, ombres

enum HTSpacing {
    static let xxs: CGFloat = 4
    static let xs:  CGFloat = 8
    static let s:   CGFloat = 12
    static let m:   CGFloat = 16
    static let l:   CGFloat = 20
    static let xl:  CGFloat = 24
    static let xxl: CGFloat = 32

    static let screen: CGFloat = 16      // marges d'écran
    static let cardGap: CGFloat = 12     // entre deux cartes
    static let cardPadding: CGFloat = 14 // padding interne
}

enum HTRadius {
    static let card: CGFloat = 26
    static let chip: CGFloat = 14
    static let small: CGFloat = 10
}

enum HTSize {
    static let primaryButtonHeight: CGFloat = 54
    static let fab: CGFloat = 56
    static let iconChip: CGFloat = 38
}

// MARK: - Composants

/// Carte standard : surface, bordure fine, ombre douce (mode clair uniquement).
struct HTCard<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    var padding: CGFloat = HTSpacing.cardPadding
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.htSurface, in: RoundedRectangle(cornerRadius: HTRadius.card, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: HTRadius.card, style: .continuous).stroke(Color.htBorder, lineWidth: 1))
            .shadow(color: scheme == .dark ? .clear : Color(hex: 0x231B6B).opacity(0.12), radius: 20, x: 0, y: 10)
    }
}

private extension Color {
    init(hex: UInt32) { self.init(UIColor(hex: hex)) }
}

/// Bouton principal : pilule indigo pleine largeur.
struct HTPrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.htHeadline)
            .foregroundStyle(Color.htOnPrimary)
            .frame(maxWidth: .infinity, minHeight: HTSize.primaryButtonHeight)
            .background(Color.htPrimary, in: Capsule())
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

/// Bouton secondaire : pilule surface avec bordure.
struct HTSecondaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.htHeadline)
            .foregroundStyle(Color.htText)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(Color.htSurface, in: Capsule())
            .overlay(Capsule().stroke(Color.htBorder, lineWidth: 1))
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

extension ButtonStyle where Self == HTPrimaryButtonStyle { static var htPrimary: HTPrimaryButtonStyle { .init() } }
extension ButtonStyle where Self == HTSecondaryButtonStyle { static var htSecondary: HTSecondaryButtonStyle { .init() } }

/// Icône de catégorie dans une pastille teintée à 15 %.
struct HTIconChip: View {
    let systemName: String
    var color: Color = .htPrimary
    var size: CGFloat = HTSize.iconChip

    var body: some View {
        Image(systemName: systemName)
            .font(.system(size: size * 0.46, weight: .semibold))
            .foregroundStyle(color)
            .frame(width: size, height: size)
            .background(color.opacity(0.15), in: RoundedRectangle(cornerRadius: HTRadius.chip, style: .continuous))
            .accessibilityHidden(true)
    }
}

/// En-tête de section en majuscules.
struct HTSectionHeader: View {
    let title: String
    var body: some View {
        Text(title.uppercased())
            .font(.htOverline)
            .tracking(1)
            .foregroundStyle(Color.htTextSecondary)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Titre Fraunces avec un mot clé en italique terracotta : HTAccentTitle("Bonsoir", accent: "Camille")
struct HTAccentTitle: View {
    let prefix: String
    let accent: String
    var suffix: String = ""
    var size: CGFloat = 25

    var body: some View {
        (Text(prefix + " ").font(.custom(HTFontName.serif, size: size, relativeTo: .title))
         + Text(accent).font(.htSerifItalic(size)).foregroundColor(.htAccent)
         + Text(suffix).font(.custom(HTFontName.serif, size: size, relativeTo: .title)))
            .foregroundStyle(Color.htText)
            .accessibilityElement(children: .combine)
    }
}

/// Jauge segmentée « Bien-être du jour ». Les parts sont des fractions de 0 à 1 dont la somme est ≤ 1.
struct HTGaugeBar: View {
    let parts: [(HTCategory, Double)]
    var height: CGFloat = 12

    var body: some View {
        GeometryReader { geo in
            HStack(spacing: 2) {
                ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
                    Rectangle().fill(part.0.color)
                        .frame(width: max(0, geo.size.width * part.1 - 2))
                }
                Spacer(minLength: 0)
            }
        }
        .frame(height: height)
        .background(Color.htTrack)
        .clipShape(Capsule())
        .accessibilityElement()
        .accessibilityLabel("Bien-être du jour")
        .accessibilityValue("\(Int(parts.reduce(0) { $0 + $1.1 } * 100)) pour cent")
    }
}

/// Option sélectionnable (onboarding, choix d'un plan).
struct HTSelectableRow<Leading: View>: View {
    let title: String
    var subtitle: String? = nil
    let isSelected: Bool
    @ViewBuilder var leading: Leading
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: HTSpacing.s) {
                leading
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.htHeadline).foregroundStyle(Color.htText)
                    if let subtitle { Text(subtitle).font(.htCaption).foregroundStyle(Color.htTextSecondary) }
                }
                Spacer()
                ZStack {
                    Circle().stroke(isSelected ? Color.htPrimary : Color.htBorder, lineWidth: 2)
                    if isSelected {
                        Circle().fill(Color.htPrimary)
                        Image(systemName: "checkmark").font(.system(size: 11, weight: .heavy)).foregroundStyle(Color.htOnPrimary)
                    }
                }
                .frame(width: 24, height: 24)
            }
            .padding(HTSpacing.cardPadding)
            .background(isSelected ? Color.htPrimary.opacity(0.07) : Color.htSurface,
                        in: RoundedRectangle(cornerRadius: HTRadius.card, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: HTRadius.card, style: .continuous)
                .stroke(isSelected ? Color.htPrimary : Color.htBorder, lineWidth: isSelected ? 2 : 1.5))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

// MARK: - Fond d'écran standard

extension View {
    /// Fond lin de tous les écrans.
    func htScreenBackground() -> some View {
        background(Color.htBackground.ignoresSafeArea())
    }
}
