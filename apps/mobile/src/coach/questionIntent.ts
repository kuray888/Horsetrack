/**
 * Ce que demande une question posée à Gin, quand l'app sait mieux y répondre
 * qu'un texte : un concours (avec sa date si elle est écrite) → son
 * programme de préparation ; un arrêt ou une reprise → « Mon cheval
 * s'arrête ». Calculé sur l'appareil, sans IA (aucun coût), dans les
 * 9 langues de l'app. Jamais de date devinée : absente ou douteuse → null.
 */

export type QuestionIntent = { kind: "competition"; date: Date | null } | { kind: "pause" };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’`]/g, "'");

const COMPETITION =
  /\b(concours|competitions?|compete|competing|horse shows?|concursos?|competicion|competir|turniere?n?|wettkampf|gara|gare|concorso|competizione|wedstrijd(en)?|zawod(y|ach|ow)?|konkurs(ie|u)?|competicao|tavling(ar|en)?|tavla)\b/;

const PAUSE = new RegExp(
  [
    // fr
    "s'arrete depuis", "a l'arret", "en arret", "arret de travail", "arret du travail", "reprise du travail", "reprendre le travail",
    "reprend le travail", "remettre au travail", "remise au travail", "au repos depuis", "en pause", "apres (une |un |sa |son )?(pause|arret|blessure|repos)",
    // en
    "time off", "back to work", "back into work", "after (a |an |his |her )?(break|layoff|injury|rest)", "lay-?off", "rehab",
    // es
    "vuelta al trabajo", "volver a trabajar", "retomar el trabajo", "despues de (una |un )?(pausa|parada|lesion|descanso)", "parado desde",
    // de
    "nach (einer |der )?(pause|verletzung|auszeit|boxenruhe)", "wieder aufbauen", "wiedereinstieg", "aufbautraining", "auszeit",
    // it
    "ripresa del lavoro", "riprendere il lavoro", "dopo (una |la |un )?(pausa|sosta|infortunio)", "fermo da",
    // nl
    "na (een )?(pauze|blessure|rustperiode)", "weer opbouwen", "stilgestaan",
    // pl
    "po przerwie", "po kontuzji", "powrot do pracy", "przerwa w pracy",
    // pt
    "volta ao trabalho", "voltar ao trabalho", "retomar o trabalho", "depois de (uma |um )?(pausa|paragem|lesao)", "parado ha",
    // sv
    "efter (ett |en )?(uppehall|vila|skada)", "tillbaka i arbete", "atergang", "uppehall",
  ].join("|")
);

/** Noms des mois (sans accents) des 9 langues, formes polonaises au génitif comprises. */
const MONTH_NAMES: string[][] = [
  ["janvier", "january", "enero", "januar", "janner", "gennaio", "januari", "styczen", "stycznia", "janeiro"],
  ["fevrier", "february", "febrero", "februar", "febbraio", "februari", "luty", "lutego", "fevereiro"],
  ["mars", "march", "marzo", "marz", "maart", "marzec", "marca", "marco"],
  ["avril", "april", "abril", "aprile", "kwiecien", "kwietnia"],
  ["mai", "may", "mayo", "maggio", "mei", "maj", "maja", "maio"],
  ["juin", "june", "junio", "juni", "giugno", "czerwiec", "czerwca", "junho"],
  ["juillet", "july", "julio", "juli", "luglio", "lipiec", "lipca", "julho"],
  ["aout", "august", "agosto", "augustus", "sierpien", "sierpnia", "augusti"],
  ["septembre", "september", "septiembre", "setiembre", "settembre", "wrzesien", "wrzesnia", "setembro"],
  ["octobre", "october", "octubre", "oktober", "ottobre", "pazdziernik", "pazdziernika", "outubro"],
  ["novembre", "november", "noviembre", "listopad", "listopada", "novembro"],
  ["decembre", "december", "diciembre", "dezember", "dicembre", "grudzien", "grudnia", "dezembro"],
];

function monthOf(word: string): number | null {
  const w = word.replace(/\.$/, "");
  for (let m = 0; m < 12; m++) {
    for (const name of MONTH_NAMES[m]) {
      if (w === name) return m;
      // Abréviation (« déc. », « sept », « Dez ») : 3 ou 4 lettres du début du nom.
      if (w.length >= 3 && w.length <= 4 && name.startsWith(w)) return m;
    }
  }
  return null;
}

function validDate(y: number, m: number, d: number): Date | null {
  const date = new Date(y, m, d);
  return date.getFullYear() === y && date.getMonth() === m && date.getDate() === d ? date : null;
}

/** La date écrite, ou la prochaine occurrence sans année ; entre aujourd'hui et un an. */
function resolve(day: number, month: number, year: number | null, now: Date): Date | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const limit = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
  let date: Date | null;
  if (year !== null) {
    date = validDate(year < 100 ? 2000 + year : year, month, day);
  } else {
    date = validDate(today.getFullYear(), month, day);
    if (date && date < today) date = validDate(today.getFullYear() + 1, month, day);
  }
  return date && date >= today && date <= limit ? date : null;
}

function findDate(q: string, now: Date): Date | null {
  // 18/12, « le 18.12 », 18-12-2026 (jour d'abord ; mois d'abord si le jour est
  // impossible). Le point et le tiret ne comptent que s'ils sont annoncés
  // (« le », « am »…) ou suivis d'une année : « 1.10 », « 1.20 m » (hauteurs
  // d'obstacle) ou « 2-3 séances » ne sont pas des dates.
  for (const m of q.matchAll(/(?:\b(le|am|on|el|il|op|dia|den|dnia|w|po|vom|til)\s+)?\b(\d{1,2})([/.-])(\d{1,2})(?:[/.-](\d{2}|\d{4}))?(?!\d)/g)) {
    const announced = m[1] !== undefined || m[3] === "/" || m[5]?.length === 4;
    if (!announced) continue;
    const a = Number(m[2]);
    const b = Number(m[4]);
    const y = m[5] ? Number(m[5]) : null;
    const date = b <= 12 ? resolve(a, b - 1, y, now) : a <= 12 ? resolve(b, a - 1, y, now) : null;
    if (date) return date;
  }
  // 18 décembre, 18. Dezember, 18 de diciembre, 18th of December.
  for (const m of q.matchAll(/\b(\d{1,2})(?:er|st|nd|rd|th|e)?\.?\s+(?:de |of |di )?([a-z]{3,}\.?)(?:\s+(\d{4}))?/g)) {
    const month = monthOf(m[2]);
    if (month !== null) return resolve(Number(m[1]), month, m[3] ? Number(m[3]) : null, now);
  }
  // December 18th, Dec 18 2026.
  for (const m of q.matchAll(/\b([a-z]{3,}\.?)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?/g)) {
    const month = monthOf(m[1]);
    if (month !== null) return resolve(Number(m[2]), month, m[3] ? Number(m[3]) : null, now);
  }
  return null;
}

export function questionIntent(question: string, now: Date): QuestionIntent | null {
  const q = norm(question);
  if (COMPETITION.test(q)) return { kind: "competition", date: findDate(q, now) };
  if (PAUSE.test(q)) return { kind: "pause" };
  return null;
}
