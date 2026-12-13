import type { CoachLang } from "@/lib/coach/language";
/**
 * Garde-fou vétérinaire du coach — logique pure, testée (safety.test.ts).
 *
 * Le coach ne donne JAMAIS d'avis médical. Deux filets :
 * 1. avant l'appel : une question qui évoque un symptôme (boiterie, colique,
 *    fièvre, plaie…) ou demande un traitement reçoit directement « appelle
 *    ton vétérinaire », sans passer par l'IA ;
 * 2. après l'appel : une réponse qui parle de médicament, de dose ou de
 *    diagnostic est remplacée par ce même message.
 *
 * Les soins de routine (vermifuge, vaccin, maréchal, dépenses véto, « dose
 * de vermifuge »…) ne déclenchent rien : ce sont des questions sur le
 * carnet, pas des symptômes.
 */

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Symptômes et demandes de soin, en français et en anglais. */
const SYMPTOM_PATTERNS: RegExp[] = [
  // Boiterie
  /\bboit(e|ent|ait|erie|eux|euse)\b/,
  /\b(lame|lameness|limp(s|ing)?)\b/,
  // Coliques, digestion
  /\bcolique/,
  /\bcolic/,
  /\b(ne|n') ?(mange|boit) (plus|pas|rien)\b/,
  /\b(off (his|her|its) feed|not eating|won'?t eat|stopped eating)\b/,
  /\bse roule\b/,
  // Fièvre
  /\bfi[e]vre\b/,
  /\bfever\b/,
  /\btemperature (de|a|elevee|haute)\b|\bhigh temperature\b/,
  // Plaies, saignements, gonflements
  /\bplaie/,
  /\b(saign|hemorrag)/,
  /\b(bleed|bleeding|wound|cut on|gash)\b/,
  // « boules? » en mot entier : « boulet » (articulation) n'est pas un symptôme.
  /\b(gonfl|enfl|oedem|œdem|abces|bosse|molette)|\bboules?\b/,
  /\b(swollen|swelling|abscess|lump|heat in (the|his|her) (leg|hoof|foot))\b/,
  /\bchaleur (au|aux|dans|sur) (pied|pieds|membre|membres|tendon|jambe)/,
  // Respiration
  /\b(tousse|toux|jetage|morve|essouffl)/,
  /\b(cough|coughing|nasal discharge|snot)\b/,
  // Comportement inquiétant
  /\b(couche|allonge) (et|qui) ne se releve/,
  /\b(won'?t get up|lying down and)\b/,
  /\b(sue|transpire) (beaucoup|anormalement|sans raison)/,
  // Demandes de traitement
  // Préfixes sans \b final : pluriels et dérivés (« antibiotiques », « corticoïdes »).
  /\b(medicament|antibio|anti-?inflammatoire|phenylbutazone|equipalazone|cortico|posologie)/,
  /\b(traitement pour|soigner|guerir)\b/,
  /\b(medication|medicine|antibiotic|anti-?inflammator|phenylbutazone|diagnos)/,
  /\b(bute|how (do i|to|should i) treat|cure)\b/,
  /\b(what does (he|she|it) have|qu'?est-ce qu'?il a)\b/,
  // Les autres langues de l'app (1.4.0), sur le texte sans accents.
  // Boiterie
  /\b(coje(a|ar|ando|ra)|lahm(t|heit|en)?|manc(a|ar|ando|ou)|halt(ar|ande|het))\b/,
  /\b(cojera|zoppic|zoppia|kreupel|kulej|manqueira|claudica)/,
  // Coliques (« colic » couvre déjà cólico, colica, cólicas)
  /\b(kolik|koliek|kolk)/,
  // Fièvre
  /\b(fiebre|fieber|febbre|koorts|goraczk|febre|feber)/,
  // Plaies, saignements, gonflements
  /\b(herida|sangr|wunde|blutet|ferita|sanguin|wond|bloedt|krwaw|ferida|blod(ar|ning))\b/,
  /\b(hinchad|inflamad|geschwollen|schwellung|gonfi|gezwollen|zwelling|opuch|obrzek|inchad|svullen|svullnad)/,
  // Toux
  /\b(tos|tose|hustet|husten|tosse|hoest|kaszl|hostar|hosta)\b/,
  // Ne mange plus
  /\b(no come|frisst nicht|non mangia|eet niet|nie je|nao come|ater inte)\b/,
  // Demandes de traitement
  /\b(anti-?inflamator|antiinflammator|antibiotik|antybiotyk|entzundungshemm|antinfiammator|ontstekingsremm|przeciwzapaln|medicamento|medikament|farmaco|medicijn|medicin)/,
  /\b(tratamiento para|curar|behandeln|curare|behandelen|leczyc|tratar|behandla)\b/,
];

export function mentionsSymptom(text: string): boolean {
  // « boîte » (le récipient) devient « boite » une fois les accents retirés,
  // comme le verbe boiter : on écarte la forme accentuée avant de plier.
  const t = fold(text.replace(/boîtes?/gi, "contenant"));
  return SYMPTOM_PATTERNS.some((re) => re.test(t));
}

/** Mots qu'une réponse du coach ne doit jamais contenir. */
const MEDICAL_ADVICE_PATTERNS: RegExp[] = [
  /\b(medicament|antibio|anti-?inflammatoire|phenylbutazone|cortico|posologie|diagnosti|medication|antibiotic|anti-?inflammator|diagnos)/,
  /\b(injection de|il souffre de|il a probablement|bute|probably has|suffers from)\b/,
  /\b(anti-?inflamator|antiinflammator|antibiotik|antybiotyk|entzundungshemm|antinfiammator|ontstekingsremm|przeciwzapaln|antibiotico)/,
  // Autres langues : médicament, ordonnance, injection, diagnostic.
  /\b(medikament|farmaco|medicijn|lekarstw|lek na|receta|rezept|ricetta|recept|receita|spritze|inyeccion|iniezione|injectie|zastrzyk|injecao|injektion|diagnose|diagnosi|diagnostico|diagnoza|diagnos)/,
  // Une dose chiffrée (mg, µg, UI, cc, ml par kilo) n'est jamais dite par le coach.
  /\b\d+([.,]\d+)? ?(mg|mcg|ug|µg|ui|iu|cc)\b|\b\d+([.,]\d+)? ?ml ?(\/|par|per|pro|por|per) ?(kg|kilo)/,
];

export function containsMedicalAdvice(text: string): boolean {
  const t = fold(text);
  return MEDICAL_ADVICE_PATTERNS.some((re) => re.test(t));
}

const VET_MESSAGE: Record<CoachLang, string> = {
  fr: "Ça ressemble à un problème de santé, et je ne peux pas donner d'avis médical. Appelle ton vétérinaire. En cas d'urgence (colique, saignement, cheval couché qui ne se relève pas), appelle-le tout de suite.",
  en: "This sounds like a health problem, and I can't give medical advice. Call your vet. In an emergency (colic, bleeding, a horse lying down that won't get up), call them right away.",
  es: "Parece un problema de salud y no puedo dar consejos médicos. Llama a tu veterinario. En caso de urgencia (cólico, sangrado, un caballo tumbado que no se levanta), llámalo enseguida.",
  de: "Das klingt nach einem Gesundheitsproblem, und ich kann keinen medizinischen Rat geben. Ruf deinen Tierarzt an. Im Notfall (Kolik, Blutung, ein Pferd, das liegt und nicht aufsteht) sofort.",
  it: "Sembra un problema di salute e non posso dare consigli medici. Chiama il tuo veterinario. In caso di urgenza (colica, sanguinamento, un cavallo a terra che non si rialza), chiamalo subito.",
  nl: "Dit klinkt als een gezondheidsprobleem en ik kan geen medisch advies geven. Bel je dierenarts. Bij spoed (koliek, bloeding, een paard dat ligt en niet opstaat) meteen.",
  pl: "To wygląda na problem zdrowotny, a ja nie mogę udzielać porad medycznych. Zadzwoń do weterynarza. W nagłym przypadku (kolka, krwawienie, koń, który leży i nie wstaje) od razu.",
  pt: "Parece um problema de saúde e não posso dar conselhos médicos. Liga ao teu veterinário. Em caso de urgência (cólica, sangramento, um cavalo deitado que não se levanta), liga já.",
  sv: "Det låter som ett hälsoproblem och jag kan inte ge medicinska råd. Ring din veterinär. Vid akut läge (kolik, blödning, en häst som ligger och inte reser sig) ring direkt.",
};

export function vetMessage(lang: CoachLang): string {
  return VET_MESSAGE[lang] ?? VET_MESSAGE.en;
}

/** Masque e-mails et numéros de téléphone d'une question libre avant son envoi
 * au prestataire d'IA : le carnet est anonymisé par l'app, mais la question,
 * tapée à la main, peut contenir des coordonnées. Les nombres courts (poids,
 * dates, montants) ne sont pas touchés. */
export function redactPersonalData(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]{2,}/g, "[e-mail]")
    .replace(/(?<![\d/.,])(?:\+|00)?\d(?:[\s.\-]?\d){8,13}(?![\d/])/g, "[téléphone]");
}
