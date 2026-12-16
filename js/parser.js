// Stash – Texterkennung: macht aus "6 Bier, Milch und Shampoo ist fast leer"
// einzelne Einträge. Läuft komplett im Gerät, ohne externen Dienst.

export const CATEGORIES = [
  { id: 'kuehl', label: 'Kühlschrank', color: '#0A84FF' },
  { id: 'tiefkuehl', label: 'Tiefkühler', color: '#32ADE6' },
  { id: 'vorrat', label: 'Vorrat', color: '#C77C02' },
  { id: 'getraenke', label: 'Getränke', color: '#30B0C7' },
  { id: 'bad', label: 'Bad', color: '#FF2D55' },
  { id: 'haushalt', label: 'Haushalt', color: '#34C759' },
];

// Einheiten. "level" = Füllstand (voll/halb/knapp/leer) statt Menge.
export const UNITS = [
  { id: 'stk', label: 'Stück', short: 'Stk' },
  { id: 'pkg', label: 'Packung', short: 'Pkg' },
  { id: 'fl', label: 'Flasche', short: 'Fl' },
  { id: 'dose', label: 'Dose', short: 'Dose' },
  { id: 'kiste', label: 'Kiste', short: 'Kiste' },
  { id: 'g', label: 'Gramm', short: 'g' },
  { id: 'kg', label: 'Kilo', short: 'kg' },
  { id: 'ml', label: 'Milliliter', short: 'ml' },
  { id: 'l', label: 'Liter', short: 'l' },
  { id: 'level', label: 'Füllstand', short: '' },
];

export const LEVELS = ['Leer', 'Knapp', 'Halb', 'Voll'];

// Verbrauchsmittel bekommen standardmäßig einen Füllstand, alles andere eine Menge.
export function defaultUnit(category) {
  return category === 'bad' || category === 'haushalt' ? 'level' : 'stk';
}

// Stichwörter je Kategorie. Deutsche Komposita enden meist auf das Grundwort
// ("Vollmilch", "Mineralwasser"), daher prüfen wir das Wortende.
// "=" am Anfang heißt: nur als ganzes Wort.
const KEYWORDS = {
  getraenke: ['bier', 'wasser', 'sprudel', 'saft', 'cola', 'limo', 'limonade', 'wein', 'sekt', 'prosecco',
    'eistee', 'spezi', 'radler', 'energy', '=mate', 'schorle', '=gin', 'vodka', 'wodka', '=rum', 'whisky',
    'aperol', 'tonic', 'fanta', 'sprite', 'redbull', 'smoothie', 'likör', 'helles', 'pils', 'weizen'],
  tiefkuehl: ['=eis', 'eiscreme', 'pizza', 'pommes', 'fischstäbchen', 'eiswürfel', 'rahmspinat',
    'gemüsepfanne', '=tk', 'tiefkühl', 'kroketten', 'lasagne'],
  kuehl: ['milch', 'joghurt', 'jogurt', 'butter', 'käse', 'kaese', 'quark', 'sahne', 'wurst', 'schinken',
    'salami', '=ei', '=eier', 'mozzarella', 'feta', 'hack', 'hackfleisch', 'fleisch', 'hähnchen', 'haehnchen',
    'lachs', 'aufschnitt', 'margarine', 'schmand', 'fraiche', 'pesto', 'tofu', 'salat', 'gurke', 'tomate',
    'paprika', 'zucchini', 'brokkoli', 'blumenkohl', 'spinat', 'champignons', 'pilze', 'karotte', 'möhre', 'skyr', 'pudding', 'senf', 'ketchup', 'mayo', 'mayonnaise',
    'aufstrich', 'hummus', 'speck', 'würstchen', 'steak', 'burrata', 'parmesan', 'gouda', 'frischkäse'],
  bad: ['shampoo', 'duschgel', 'spülung', 'conditioner', 'zahnpasta', 'zahncreme', 'zahnbürste', 'deo',
    'seife', 'creme', 'lotion', 'rasierer', 'rasierschaum', 'klingen', 'wattepads', 'wattestäbchen',
    'tampons', 'binden', 'haargel', 'haarspray', 'parfum', 'parfüm', 'mundspülung', 'zahnseide',
    'bodylotion', 'sonnencreme', 'abschminktücher', 'make-up', 'nagellack', 'pflaster', 'kondome'],
  haushalt: ['spülmittel', 'spüli', 'waschmittel', 'weichspüler', 'müllbeutel', 'muellbeutel', 'mülltüten',
    'küchenrolle', 'kuechenrolle', 'klopapier', 'toilettenpapier', 'schwamm', 'schwämme', 'putzmittel',
    'reiniger', 'tabs', 'alufolie', 'frischhaltefolie', 'backpapier', 'batterien', 'taschentücher',
    'servietten', 'kerzen', 'entkalker', 'feuchttücher', 'gefrierbeutel', 'glühbirne'],
};
const CAT_ORDER = ['getraenke', 'tiefkuehl', 'kuehl', 'bad', 'haushalt'];

export function normKey(name) {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}

// sehr einfache Singularform, nur für Vergleiche ("Joghurts" ~ "Joghurt", "Tomaten" ~ "Tomate")
function stem(word) {
  if (word.length > 4) return word.replace(/(en|n|s|e)$/, '');
  return word;
}

export function sameItem(a, b) {
  const x = normKey(a), y = normKey(b);
  return x === y || stem(x) === stem(y);
}

export function guessCategory(name) {
  const words = normKey(name).split(/[\s-]+/).filter(Boolean);
  for (const cat of CAT_ORDER) {
    for (const kw of KEYWORDS[cat]) {
      const exact = kw.startsWith('=');
      const k = exact ? kw.slice(1) : kw;
      for (const w of words) {
        if (exact ? w === k : (w.endsWith(k) || stem(w).endsWith(stem(k)))) return cat;
      }
    }
  }
  return 'vorrat';
}

const NUMBER_WORDS = {
  ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, fuenf: 5,
  sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwoelf: 12, zwanzig: 20,
  dreißig: 30, vierzig: 40, fünfzig: 50, hundert: 100, halbe: 0.5, halben: 0.5, halbes: 0.5,
  anderthalb: 1.5, eineinhalb: 1.5, dreiviertel: 0.75, dreivierteln: 0.75, viertel: 0.25,
  halb: 0.5, einviertel: 0.25, einhalb: 0.5,
};

const UNIT_WORDS = [
  [/^(kg|kilo|kilogramm|kilos)$/, 'kg'],
  [/^(g|gr|gramm)$/, 'g'],
  [/^(ml|milliliter)$/, 'ml'],
  [/^(l|liter|litern)$/, 'l'],
  [/^(stück|stueck|stk|mal)$/, 'stk'],
  [/^(packung|packungen|pack|packs|päckchen|packerl|pkg)$/, 'pkg'],
  [/^(flasche|flaschen|fl)$/, 'fl'],
  [/^(dose|dosen)$/, 'dose'],
  [/^(kiste|kisten|kasten|kästen|träger|tray)$/, 'kiste'],
  [/^(becher|glas|gläser|tüte|tüten|rolle|rollen|beutel|netz|bund|stange|stangen|tafel|tafeln)$/, 'stk'],
];

function unitFromWord(w) {
  const x = w.toLowerCase().replace(/\.$/, '');
  for (const [re, u] of UNIT_WORDS) if (re.test(x)) return u;
  return null;
}

const FRAC_CHARS = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

function numberFromWord(w) {
  const x = w.toLowerCase();
  if (/^\d+([.,]\d+)?$/.test(x)) return parseFloat(x.replace(',', '.'));
  const frac = x.match(/^(\d+)\/(\d+)$/);            // "3/4"
  if (frac && +frac[2]) return +frac[1] / +frac[2];
  const uni = x.match(/^(\d*)([¼½¾⅓⅔])$/);              // "¾", "1½"
  if (uni) return (uni[1] ? +uni[1] : 0) + FRAC_CHARS[uni[2]];
  if (x in NUMBER_WORDS) return NUMBER_WORDS[x];
  const einhalb = x.match(/^(.+?)einhalb$/);             // "zweieinhalb"
  if (einhalb && einhalb[1] in NUMBER_WORDS) return NUMBER_WORDS[einhalb[1]] + 0.5;
  return null;
}

// Liest eine Zahl am Anfang einer Wortliste, auch mehrteilig:
// "drei viertel", "eine halbe", "1 1/2", "2 ½". Gibt [Wert, Anzahl Wörter] zurück.
function readNumber(words) {
  const a = numberFromWord(words[0] || '');
  if (a === null) return null;
  const w1 = (words[1] || '').toLowerCase();
  if (/^viertel$/.test(w1)) return [a * 0.25, 2];
  if (/^(halbe|halben|halbes|halb)$/.test(w1) && a === 1) return [0.5, 2];
  if (/^(drittel)$/.test(w1)) return [a / 3, 2];
  const b = numberFromWord(words[1] || '');
  if (b !== null && b < 1 && a >= 1 && Number.isInteger(a)) return [a + b, 2];
  return [a, 1];
}

// Füllstand/Status-Sätze. Reihenfolge wichtig: "fast leer" vor "leer".
const STATUS = [
  [/\b(?:ist|sind|wird|werden|geht|gehen)?\s*(?:fast|beinahe|bald|gleich|ziemlich)\s+(?:leer|alle|aus|aufgebraucht)(?:\s+(?:ist|sind))?\s*$/, 1],
  [/\b(?:ist|sind|wird|werden|geht|gehen)?\s*(?:knapp|wenig|langsam leer|zur neige)(?:\s+(?:ist|sind))?\s*$/, 1],
  [/\b(?:ist|sind)?\s*(?:halb\s*voll|halb\s*leer|zur hälfte\s*(?:voll|leer)?|halb)(?:\s+(?:ist|sind))?\s*$/, 2],
  [/\b(?:ist|sind)?\s*(?:leer|alle|aus|aufgebraucht|verbraucht|weg|nicht mehr da)(?:\s+(?:ist|sind))?\s*$/, 0],
  [/\b(?:ist|sind)?\s*(?:voll|neu|nachgekauft|wieder da|aufgefüllt)(?:\s+(?:ist|sind))?\s*$/, 3],
];

const FILLER = /^(?:und|auch|noch|wir haben|ich habe|haben|es gibt|da sind|da ist|da sind noch|da ist noch|dann|plus|außerdem|ausserdem|die|der|das|den|dem|vom|von|an)\s+/i;

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// Zerlegt einen Satz in Bestandteile: [{ name, qty, unit, level }]
// qty/unit/level sind null, wenn nicht genannt.
export function parseInput(text) {
  if (!text) return [];
  const parts = text
    .replace(/[„“"!?]/g, ' ')
    .split(/\s*(?:(?<!\d),|,(?!\d)|;|\n|\.(?!\d)|\s+und\s+|\s+sowie\s+|\s+plus\s+|\s+außerdem\s+|\s+ausserdem\s+)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const out = [];
  for (let seg of parts) {
    let level = null, qty = null, unit = null;
    let s = seg;

    // "kein Bier mehr" / "keine Milch mehr"
    const kein = s.match(/^(?:wir haben\s+|es gibt\s+)?(?:kein|keine|keinen)\s+(.+?)(?:\s+mehr)?$/i);
    if (kein) { s = kein[1]; level = 0; }

    for (const [re, lv] of STATUS) {
      const m = s.toLowerCase().match(re);
      if (m && m.index > 0) { s = s.slice(0, m.index).trim(); level = lv; break; }
    }

    // Füllwörter vorne entfernen (mehrfach)
    let prev;
    do { prev = s; s = s.replace(FILLER, ''); } while (s !== prev);

    let words = s.split(/\s+/).filter(Boolean);

    // Menge vorne: "6 Bier", "500 g Hack", "zwei Packungen Nudeln", "1,5 l Milch", "500g Hack"
    if (words.length) {
      const glued = words[0].match(/^(\d+(?:[.,]\d+)?)([a-zA-Zäöü]+)$/);
      if (glued && unitFromWord(glued[2])) {
        words.splice(0, 1, glued[1], glued[2]);
      }
      const rn = readNumber(words);
      if (rn && words.length > rn[1]) {
        qty = Math.round(rn[0] * 100) / 100; words = words.slice(rn[1]);
        const u = words.length > 1 ? unitFromWord(words[0]) : null;
        if (u) { unit = u; words = words.slice(1); }
      }
    }
    // Menge hinten: "Milch 2 Liter", "Bier 6"
    if (qty === null && words.length > 1) {
      const last = words[words.length - 1];
      const u = unitFromWord(last);
      if (u && words.length > 2) {
        const n = numberFromWord(words[words.length - 2]);
        if (n !== null) { qty = n; unit = u; words = words.slice(0, -2); }
      } else {
        const n = numberFromWord(last);
        if (n !== null && /^\d/.test(last)) { qty = n; words = words.slice(0, -1); }
      }
    }
    // "Packung Nudeln" ohne Zahl
    if (qty === null && words.length > 1 && unitFromWord(words[0])) {
      unit = unitFromWord(words[0]); qty = 1; words = words.slice(1);
    }
    // "von"/"vom" nach der Menge: "500 g vom Hack"
    while (words.length > 1 && /^(von|vom|an|der|die|das|den)$/i.test(words[0])) words = words.slice(1);

    const name = capitalize(words.join(' ').trim());
    if (!name || name.length > 80) continue;
    out.push({ name, qty, unit, level });
  }
  return out;
}

// Menge schön anzeigen: 0.75 -> "¾", 1.5 -> "1½", 2.3 -> "2,3"
export function formatQty(n) {
  const v = Number(n) || 0;
  const whole = Math.floor(v + 1e-9), rest = +(v - whole).toFixed(3);
  const map = { 0.25: '¼', 0.5: '½', 0.75: '¾', 0.333: '⅓', 0.667: '⅔' };
  if (rest === 0) return String(whole);
  if (map[rest]) return (whole ? whole : '') + map[rest];
  return v.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

// Zahl aus einem Eingabefeld lesen: "3/4", "¾", "1,5", "1 ½", "dreiviertel"
export function parseNumber(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const r = readNumber(words);
  return r ? Math.round(r[0] * 1000) / 1000 : null;
}
