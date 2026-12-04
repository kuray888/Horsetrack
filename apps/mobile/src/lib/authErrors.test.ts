import { describe, expect, it } from "vitest";
import { isEmailAlreadyRegisteredError, isEmailNotConfirmedError, translateAuthError } from "@/lib/authErrors";

/**
 * Régression : le bouton "Création..." restait bloqué indéfiniment sur
 * l'inscription (cf. audit du 2026-09-06) — la cause réelle était l'absence
 * de try/catch/finally autour de createAccount(), pas la classification
 * d'erreur elle-même. Mais la correction dépend aussi de distinguer
 * correctement "email pas confirmé" (-> écran de vérification) d'un "email
 * déjà utilisé" (-> message d'erreur classique) : ce test couvre cette
 * distinction pour ne pas régresser silencieusement si le texte d'erreur
 * Supabase change de formulation.
 */
describe("isEmailNotConfirmedError", () => {
  it("détecte le message Supabase réel", () => {
    expect(isEmailNotConfirmedError("Email not confirmed")).toBe(true);
  });

  it("est insensible à la casse", () => {
    expect(isEmailNotConfirmedError("EMAIL NOT CONFIRMED")).toBe(true);
  });

  it("ne confond pas une erreur d'email déjà utilisé avec un email non confirmé", () => {
    expect(isEmailNotConfirmedError("User already registered")).toBe(false);
  });

  it("ne matche pas une erreur réseau générique", () => {
    expect(isEmailNotConfirmedError("Network request failed")).toBe(false);
  });
});

describe("isEmailAlreadyRegisteredError", () => {
  it("détecte le message Supabase réel", () => {
    expect(isEmailAlreadyRegisteredError("User already registered")).toBe(true);
  });

  it("détecte la variante 'already exists'", () => {
    expect(isEmailAlreadyRegisteredError("A user with this email address already exists")).toBe(true);
  });

  it("ne confond pas un email non confirmé avec un compte déjà existant", () => {
    expect(isEmailAlreadyRegisteredError("Email not confirmed")).toBe(false);
  });

  it("ne matche pas une erreur de mot de passe invalide", () => {
    expect(isEmailAlreadyRegisteredError("Password should be at least 6 characters")).toBe(false);
  });
});

/**
 * Un message technique brut (anglais, système) ne doit jamais atteindre
 * l'utilisateur : coupure de réseau, délai dépassé, requête interrompue.
 */
describe("translateAuthError — pannes réseau", () => {
  const connexion = "Connexion impossible. Vérifie ta connexion internet et réessaie.";

  it.each([
    "Network request failed",
    "The Internet connection appears to be offline.",
    "The network connection was lost.",
    "Request timed out",
    "timeout of 15000ms exceeded",
    "Aborted",
    "Load failed",
  ])("« %s » devient un message de connexion", (raw) => {
    expect(translateAuthError(raw)).toBe(connexion);
  });

  it("un message déjà compréhensible est gardé tel quel", () => {
    expect(translateAuthError("La restauration prend plus de temps que prévu.")).toBe(
      "La restauration prend plus de temps que prévu."
    );
  });
});

describe("translateAuthError : connexion Apple interrompue", () => {
  it("remplace l'erreur technique d'Apple par un message clair", () => {
    const raw =
      "RequestUnknownException: The authorization attempt failed for an unknown reason (at ExpoAppleAuthentication/AppleAuthenticationExceptions.swift:61)";
    const msg = translateAuthError(raw);
    expect(msg).not.toContain("Exception");
    expect(msg).toContain("Apple");
  });
});

describe("translateAuthError : panne du serveur d'authentification", () => {
  it("ne montre jamais la réponse brute d'un 500 (envoi de l'e-mail de confirmation en échec)", () => {
    const raw = '{"status":500,"statusText":"internal server error","redirected":false,"url":"https://x.supabase.co/auth/v1/signup"}';
    const msg = translateAuthError(raw);
    expect(msg).not.toContain("{");
    expect(msg).not.toContain("supabase");
    expect(translateAuthError("Error sending confirmation email")).toBe(msg);
  });
});
