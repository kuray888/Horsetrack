/**
 * Sélecteur de contacts d'iOS (expo-contacts, 1.4.0). Module natif : absent
 * d'un ancien build, `contactPickerAvailable()` vaut false et l'app garde la
 * saisie à la main. Le contact choisi n'est lu que pour son nom et ses
 * numéros, rien n'est envoyé.
 */
type Picked = { fullName?: string | null; givenName?: string | null; familyName?: string | null; company?: string | null; phones?: { number?: string | null }[] | null };

type ContactsModule = {
  Contact: { presentPicker: () => Promise<{ getDetails: (fields: readonly string[]) => Promise<Picked> } | null> };
  ContactField: Record<"FULL_NAME" | "GIVEN_NAME" | "FAMILY_NAME" | "COMPANY" | "PHONES", string>;
};

function contacts(): ContactsModule | null {
  try {
    // Le paquet JS est là même sur un build sans le module natif : on vérifie
    // le natif d'abord, sans lever d'erreur (requireOptionalNativeModule).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const core = require("expo-modules-core") as { requireOptionalNativeModule: (name: string) => unknown };
    if (!core.requireOptionalNativeModule("ExpoContactsNext")) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-contacts") as ContactsModule;
    return typeof mod?.Contact?.presentPicker === "function" ? mod : null;
  } catch {
    return null;
  }
}

export function contactPickerAvailable(): boolean {
  return contacts() !== null;
}

export async function pickContact(): Promise<Picked | null> {
  const mod = contacts();
  if (!mod) return null;
  const c = await mod.Contact.presentPicker();
  if (!c) return null;
  const F = mod.ContactField;
  return c.getDetails([F.FULL_NAME, F.GIVEN_NAME, F.FAMILY_NAME, F.COMPANY, F.PHONES]);
}
