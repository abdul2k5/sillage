// Sillage's finder rules: look up, search, match and compare fragrances.
// Pure functions over the catalog, with no page code, so the page, the assistant's
// actions and the bridge that other agent sites call all give the same answers.
import { Catalog } from "./catalog.js";

/**
 * Finds fragrances in the catalog.
 *
 * Every operation checks its whole input first and refuses by returning
 * {ok: false, reason, field}. It throws only on an unexpected failure.
 */
export class Finder {
  /**
   * The most results one search or match returns.
   */
  static MAX_RESULTS = 20;

  /**
   * How many results a search or match returns when no limit is given.
   */
  static DEFAULT_RESULTS = 8;

  /**
   * Weights of the similarity score: shared accords, shared notes, same family, and a
   * common community comparison between the two.
   */
  static WEIGHTS = { accords: 0.55, notes: 0.35, family: 0.1, compared: 0.15 };

  /**
   * The highest score one fragrance gets against another.
   */
  static MAX_PAIR_SCORE = 99;

  /**
   * Make text comparable: lower case, no accents, no punctuation, single spaces.
   *
   * :param text: Any text.
   * :return: The normalized text.
   */
  static normalize(text) {
    return String(text)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/°/g, "o")
      .replace(/['’‘`´]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  /**
   * Normalized text with no spaces, so "9 PM", "9PM" and "9-pm" all become "9pm".
   *
   * :param text: Any text.
   * :return: The compact text.
   */
  static compact(text) {
    return Finder.normalize(text).replace(/ /g, "");
  }

  /**
   * Words a search may leave out: they only count when they match something.
   */
  static OPTIONAL_WORDS = new Set([
    "a", "an", "the", "by", "for", "and", "with", "of", "de", "le", "la", "pour",
    "perfume", "perfumes", "fragrance", "fragrances", "cologne", "colognes", "scent", "scents",
    "men", "mens", "man", "women", "womens", "woman", "him", "her", "his", "hers",
    "edt", "edp", "edc", "eau", "toilette", "extrait", "parfum",
  ]);

  /**
   * Query words that ask for a gender. With no gender filter set, they drop fragrances
   * marketed to the other one; unisex fragrances always stay.
   */
  static GENDER_WORDS = {
    masculine: new Set(["men", "mens", "man", "him", "his", "male", "masculine"]),
    feminine: new Set(["women", "womens", "woman", "her", "hers", "female", "feminine", "ladies"]),
  };

  /**
   * True when text, with no spaces, appears in a compact name starting at the start of
   * one of its words: "9pm" is in "afnan9pm" and "clubdenuit" in "armafclubdenuit...",
   * but "oud" is not in "arianagrandecloud".
   *
   * :param text: The compact query.
   * :param words: The name's normalized words.
   * :return: True when it appears at a word start.
   */
  static compactAtWordStart(text, words) {
    const joined = words.join("");
    let start = 0;
    for (const word of words) {
      if (joined.startsWith(text, start)) {
        return true;
      }
      start += word.length;
    }
    return false;
  }

  /**
   * Short forms people type for a concentration.
   */
  static CONCENTRATION_WORDS = {
    "Eau de Cologne": ["edc", "cologne"],
    "Eau de Toilette": ["edt", "toilette"],
    "Eau de Toilette Intense": ["edt", "toilette", "intense"],
    "Eau de Parfum": ["edp"],
    "Parfum": ["parfum"],
    "Extrait de Parfum": ["extrait", "parfum"],
    "Elixir": ["elixir"],
  };

  /**
   * How many single-letter edits turn one word into another (insert, delete, replace or
   * swap two neighbours), giving up once the count passes a limit.
   *
   * :param a: A word.
   * :param b: Another word.
   * :param limit: The most edits worth counting.
   * :return: The number of edits, or limit + 1 when there are more.
   */
  static editDistance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) {
      return limit + 1;
    }
    let before = null;
    let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i += 1) {
      const current = [i];
      let best = i;
      for (let j = 1; j <= b.length; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
        if (before && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          value = Math.min(value, before[j - 2] + 1);
        }
        current.push(value);
        best = Math.min(best, value);
      }
      if (best > limit) {
        return limit + 1;
      }
      before = previous;
      previous = current;
    }
    return previous[b.length];
  }

  /**
   * How many typos a word may have and still match: none for short words, one from five
   * letters, two from nine. Words with digits must match exactly.
   *
   * :param word: A normalized query word.
   * :return: The number of edits allowed.
   */
  static typoAllowance(word) {
    if (/[0-9]/.test(word) || word.length < 5) {
      return 0;
    }
    return word.length < 9 ? 1 : 2;
  }

  /**
   * The words search looks at for one fragrance, worked out once and kept.
   *
   * :param entry: A catalog entry.
   * :return: {name: Set, extra: Set, notes: Set, compactName, compactLabel, compactAliases}.
   */
  static terms(entry) {
    let terms = Finder.termCache.get(entry);
    if (terms) {
      return terms;
    }
    const aliases = Catalog.ALIASES[entry.id] ?? [];
    const brandAliases = Catalog.BRAND_ALIASES[entry.brand] ?? [];
    const words = (texts) => new Set(texts.flatMap((text) => Finder.normalize(text).split(" ")).filter(Boolean));
    terms = {
      name: words([entry.brand, entry.name, ...aliases, ...brandAliases]),
      extra: words([entry.concentration, ...(Finder.CONCENTRATION_WORDS[entry.concentration] ?? [])]),
      notes: words(Finder.notes(entry)),
      compactName: Finder.compact(entry.name),
      compactLabel: Finder.compact(`${entry.brand} ${entry.name}`),
      labelWords: Finder.normalize(`${entry.brand} ${entry.name}`).split(" "),
      aliasWords: [...aliases, ...brandAliases.map((alias) => `${alias} ${entry.name}`)].map((text) => Finder.normalize(text).split(" ")),
    };
    Finder.termCache.set(entry, terms);
    return terms;
  }

  static termCache = new WeakMap();

  /**
   * How well one query word matches one set of words.
   *
   * :param word: A normalized query word.
   * :param words: A set of normalized words.
   * :param prefixOk: True when the word may match the start of a longer word.
   * :return: {exact: true} for an exact or prefix match, {exact: false} for a typo match,
   *   or null.
   */
  static matchWord(word, words, prefixOk) {
    if (words.has(word)) {
      return { exact: true, whole: true };
    }
    if (prefixOk) {
      for (const candidate of words) {
        if (candidate.startsWith(word)) {
          return { exact: true, whole: false };
        }
      }
    }
    const allowance = Finder.typoAllowance(word);
    if (allowance) {
      for (const candidate of words) {
        if (Finder.editDistance(word, candidate, allowance) <= allowance) {
          return { exact: false, whole: true };
        }
        if (prefixOk && candidate.length > word.length
            && Finder.editDistance(word, candidate.slice(0, word.length), allowance) <= allowance) {
          return { exact: false, whole: false };
        }
      }
    }
    return null;
  }

  /**
   * Score one fragrance against a search. Every word must match the brand, name,
   * nickname, concentration or a note, allowing small typos, plurals and spacing
   * differences; optional words such as "perfume" or "for" may match nothing.
   *
   * :param entry: A catalog entry.
   * :param words: The normalized query words.
   * :param compactQuery: The query with no spaces.
   * :return: {score, typo} or null when the fragrance does not match.
   */
  static queryScore(entry, words, compactQuery, allowMiss = false) {
    const terms = Finder.terms(entry);
    let score = 0;
    let typo = false;
    let misses = 0;
    let needed = 0;
    // Spacing never matters: "9 pm", "clubdenuit" and "br 540" match as whole names.
    const compactWords = words.filter((word) => !Finder.OPTIONAL_WORDS.has(word)).join("") || compactQuery;
    if (compactWords === terms.compactName || compactWords === terms.compactLabel
        || terms.aliasWords.some((alias) => alias.join("") === compactWords)) {
      return { score: 100, typo: false };
    }
    if (compactWords.length >= 1 && (Finder.compactAtWordStart(compactWords, terms.labelWords)
        || terms.aliasWords.some((alias) => Finder.compactAtWordStart(compactWords, alias)))) {
      return { score: terms.compactName.startsWith(compactWords) ? 70 : 60, typo: false };
    }
    for (const raw of words) {
      // A plural only counts as a whole word: "roses" finds rose, not Luna Rossa.
      const singulars = [];
      if (raw.length > 4 && raw.endsWith("es")) {
        singulars.push(raw.slice(0, -2));
      }
      if (raw.length > 3 && raw.endsWith("s")) {
        singulars.push(raw.slice(0, -1));
      }
      let best = null;
      const prefixOk = true;
      const name = Finder.matchWord(raw, terms.name, prefixOk);
      const extra = Finder.matchWord(raw, terms.extra, false);
      const note = Finder.matchWord(raw, terms.notes, raw.length >= 3);
      if (name?.exact) {
        best = { score: name.whole ? 10 : 7, typo: false };
      } else if (extra?.exact) {
        best = { score: 5, typo: false };
      } else if (note?.exact) {
        best = { score: note.whole ? 4 : 3, typo: false };
      } else if (singulars.some((word) => terms.name.has(word))) {
        best = { score: 9, typo: false };
      } else if (singulars.some((word) => terms.notes.has(word))) {
        best = { score: 4, typo: false };
      } else if (name) {
        best = { score: 4, typo: true };
      } else if (note) {
        best = { score: 2, typo: true };
      }
      if (best) {
        // "for" or "de" in a name should not outrank the words that matter.
        score += Finder.OPTIONAL_WORDS.has(raw) ? 1 : best.score;
        typo = typo || best.typo;
      } else if (!Finder.OPTIONAL_WORDS.has(raw)) {
        if (!allowMiss) {
          return null;
        }
        misses += 1;
      }
      if (!Finder.OPTIONAL_WORDS.has(raw)) {
        needed += 1;
      }
    }
    if (misses) {
      // A partial match ("odyssey homme" when only "odyssey" is known): only when some word
      // that matters matched, and always marked as a closest match.
      if (misses >= needed) {
        return null;
      }
      return { score: score - 5 * misses, typo: true };
    }
    if (typo) {
      // Among typo matches, the name closest to what was typed comes first, so "savage"
      // means Sauvage rather than Eau Sauvage.
      score += Math.max(0, 8 - Finder.editDistance(compactWords, terms.compactName, 8));
    }
    return { score, typo };
  }

  /**
   * The fragrance's display name, such as "Dior Sauvage".
   *
   * :param entry: A catalog entry.
   * :return: The brand and name.
   */
  static label(entry) {
    // "Dior Homme Intense", not "Dior Dior Homme Intense".
    if (Finder.normalize(entry.name).startsWith(Finder.normalize(entry.brand))) {
      return entry.name;
    }
    return `${entry.brand} ${entry.name}`;
  }

  /**
   * Find a catalog entry by its id.
   *
   * :param id: A fragrance id.
   * :return: The entry, or undefined.
   */
  static byId(id) {
    return Catalog.FRAGRANCES.find((entry) => entry.id === id);
  }

  /**
   * All of a fragrance's notes, top to base, without repeats.
   *
   * :param entry: A catalog entry.
   * :return: The notes.
   */
  static notes(entry) {
    return [...new Set([...entry.top, ...entry.heart, ...entry.base])];
  }

  /**
   * Every note in the catalog, sorted.
   *
   * :return: The notes.
   */
  static allNotes() {
    const notes = new Set();
    for (const entry of Catalog.FRAGRANCES) {
      for (const note of Finder.notes(entry)) {
        notes.add(note);
      }
    }
    return [...notes].sort();
  }

  /**
   * Describe a price tier as the page shows it.
   *
   * :param tier: The tier, 1 to 4.
   * :return: The label and its band, such as "$$ (usually $50 to $99)".
   */
  static priceText(tier) {
    const info = Catalog.PRICE_TIERS.find((item) => item.tier === tier);
    return `${info.label} (${info.band})`;
  }

  /**
   * Find a fragrance by its id, or by its name as a visitor would write it.
   *
   * An exact id wins. Then a name that matches one fragrance exactly, with or without
   * the brand. Then every word of the text in one fragrance's brand, name and
   * concentration.
   *
   * :param text: An id or a name, such as "lattafa-asad", "Asad" or "Lattafa Asad".
   * :return: {ok: true, entry} or {ok: false, reason, candidates}.
   */
  static resolve(text) {
    const raw = String(text ?? "").trim();
    if (!raw) {
      return { ok: false, reason: "No fragrance was named.", candidates: [] };
    }
    const byId = Finder.byId(raw);
    if (byId) {
      return { ok: true, entry: byId };
    }
    const wanted = Finder.normalize(raw);
    // "Versace Eros Parfum" or "YSL Y EDT": a name plus its concentration.
    // The full concentration wins over a short form: "Sauvage Parfum" is the Parfum, even though
    // "parfum" is also short for Extrait de Parfum.
    const fullConcentration = Catalog.FRAGRANCES.filter((entry) => Finder.namesWithConcentration(entry, true).includes(wanted));
    if (fullConcentration.length === 1) {
      return { ok: true, entry: fullConcentration[0] };
    }
    const withConcentration = Catalog.FRAGRANCES.filter((entry) => Finder.namesWithConcentration(entry).includes(wanted));
    if (withConcentration.length === 1) {
      return { ok: true, entry: withConcentration[0] };
    }
    const exact = Catalog.FRAGRANCES.filter((entry) => Finder.normalize(Finder.label(entry)) === wanted
      || Finder.normalize(entry.name) === wanted
      || (Catalog.BRAND_ALIASES[entry.brand] ?? []).some((alias) => Finder.normalize(`${alias} ${entry.name}`) === wanted)
      || (Catalog.ALIASES[entry.id] ?? []).some((alias) => Finder.normalize(alias) === wanted));
    if (exact.length === 1) {
      return { ok: true, entry: exact[0] };
    }
    const words = wanted.split(" ").filter(Boolean);
    const pool = exact.length > 1 ? exact : Catalog.FRAGRANCES;
    const partial = pool.filter((entry) => {
      const haystack = ` ${Finder.normalize(`${Finder.label(entry)} ${entry.concentration} ${entry.id}`)} `;
      return words.every((word) => haystack.includes(` ${word}`));
    });
    if (partial.length === 1) {
      return { ok: true, entry: partial[0] };
    }
    if (partial.length > 1) {
      return {
        ok: false,
        reason: `"${raw}" matches more than one fragrance in the catalog. Pick one of the candidates.`,
        candidates: partial.slice(0, 6).map(Finder.reference),
      };
    }
    return {
      ok: false,
      reason: `"${raw}" is not in the Sillage catalog.`,
      candidates: [],
    };
  }

  /**
   * The ways to write a fragrance's name with its concentration: "versace eros parfum",
   * "eros edp", "yves saint laurent y eau de toilette" and so on, normalized.
   *
   * :param entry: A catalog entry.
   * :param fullOnly: True to use only the full concentration name, not its short forms.
   * :return: The normalized names.
   */
  static namesWithConcentration(entry, fullOnly = false) {
    const concentrations = fullOnly ? [entry.concentration]
      : [entry.concentration, ...(Finder.CONCENTRATION_WORDS[entry.concentration] ?? [])];
    const names = [Finder.label(entry), entry.name, `${entry.brand} ${entry.name}`,
      ...(Catalog.BRAND_ALIASES[entry.brand] ?? []).map((alias) => `${alias} ${entry.name}`)];
    return names.flatMap((name) => concentrations.map((concentration) => Finder.normalize(`${name} ${concentration}`)));
  }

  /**
   * True when another fragrance has the same brand and name in a different concentration.
   *
   * :param entry: A catalog entry.
   * :return: True when the name alone is not enough.
   */
  static sharesName(entry) {
    const name = Finder.normalize(`${entry.brand} ${entry.name}`);
    return Catalog.FRAGRANCES.some((other) => other !== entry
      && Finder.normalize(`${other.brand} ${other.name}`) === name);
  }

  /**
   * The name to show: the brand and name, plus the concentration when the brand sells the
   * same name in more than one, as in "Versace Eros (Parfum)".
   *
   * :param entry: A catalog entry.
   * :return: The display name.
   */
  static displayName(entry) {
    return Finder.sharesName(entry) ? `${Finder.label(entry)} (${entry.concentration})` : Finder.label(entry);
  }

  /**
   * A short reference to a fragrance: its id and display name.
   *
   * :param entry: A catalog entry.
   * :return: {id, name}.
   */
  static reference(entry) {
    return { id: entry.id, name: Finder.displayName(entry) };
  }

  /**
   * A one-line summary of a fragrance, for lists.
   *
   * :param entry: A catalog entry.
   * :return: Plain JSON.
   */
  static summary(entry) {
    const compared = entry.comparedTo ? Finder.byId(entry.comparedTo) : null;
    return {
      id: entry.id,
      name: Finder.displayName(entry),
      concentration: entry.concentration,
      gender: entry.gender,
      family: entry.family,
      accords: [...entry.accords],
      price: Finder.priceText(entry.priceTier),
      priceTier: entry.priceTier,
      oftenComparedTo: compared ? Finder.displayName(compared) : null,
    };
  }

  /**
   * Everything the catalog says about one fragrance.
   *
   * :param entry: A catalog entry.
   * :return: Plain JSON.
   */
  static details(entry) {
    const compared = entry.comparedTo ? Finder.byId(entry.comparedTo) : null;
    const comparedBy = Catalog.FRAGRANCES.filter((other) => other.comparedTo === entry.id);
    return {
      ...Finder.summary(entry),
      topNotes: [...entry.top],
      heartNotes: [...entry.heart],
      baseNotes: [...entry.base],
      seasons: [...entry.seasons],
      occasions: [...entry.occasions],
      oftenComparedTo: compared ? Finder.reference(compared) : null,
      oftenComparedFrom: comparedBy.map(Finder.reference),
    };
  }

  /**
   * Check a list of notes the visitor named: each must appear in the catalog.
   *
   * A note matches a catalog note when it is the same, or one of its words, so
   * "pepper" also matches "pink pepper".
   *
   * :param notes: The notes, as given.
   * :return: {known, unknown}, both normalized.
   */
  static checkNotes(notes) {
    const all = Finder.allNotes();
    const known = [];
    const unknown = [];
    for (const note of notes || []) {
      const wanted = Finder.normalize(note);
      if (!wanted) {
        continue;
      }
      if (all.some((catalogNote) => Finder.noteMatches(catalogNote, wanted))) {
        known.push(wanted);
      } else {
        unknown.push(wanted);
      }
    }
    return { known: [...new Set(known)], unknown: [...new Set(unknown)] };
  }

  /**
   * Tell whether a catalog note matches a wanted note.
   *
   * :param catalogNote: A note from the catalog.
   * :param wanted: A normalized note.
   * :return: True when they are the same, or wanted is one of its words.
   */
  static noteMatches(catalogNote, wanted) {
    const normal = Finder.normalize(catalogNote);
    return normal === wanted || ` ${normal} `.includes(` ${wanted} `);
  }

  /**
   * Check the filters a search or match shares, and refuse a bad value.
   *
   * :param args: The arguments.
   * :return: null when they are fine, or a refusal.
   */
  static checkFilters(args) {
    const lists = [
      ["family", Catalog.FAMILIES],
      ["season", Catalog.SEASONS],
      ["occasion", Catalog.OCCASIONS],
      ["gender", Catalog.GENDERS],
    ];
    for (const [field, allowed] of lists) {
      if (args[field] !== undefined && !allowed.includes(args[field])) {
        return { ok: false, reason: `${field} must be one of: ${allowed.join(", ")}.`, field: field };
      }
    }
    for (const accord of args.accords || []) {
      if (!Catalog.ACCORDS.includes(accord)) {
        return { ok: false, reason: `"${accord}" is not an accord. Accords are: ${Catalog.ACCORDS.join(", ")}.`, field: "accords" };
      }
    }
    for (const field of ["minPriceTier", "maxPriceTier"]) {
      const value = args[field];
      if (value !== undefined && (!Number.isInteger(value) || value < 1 || value > 4)) {
        return { ok: false, reason: `${field} must be a whole number from 1 to 4.`, field: field };
      }
    }
    if (args.minPriceTier !== undefined && args.maxPriceTier !== undefined && args.minPriceTier > args.maxPriceTier) {
      return { ok: false, reason: "minPriceTier cannot be above maxPriceTier.", field: "minPriceTier" };
    }
    if (args.limit !== undefined && (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > Finder.MAX_RESULTS)) {
      return { ok: false, reason: `limit must be a whole number from 1 to ${Finder.MAX_RESULTS}.`, field: "limit" };
    }
    return null;
  }

  /**
   * Tell whether a fragrance passes the shared filters.
   *
   * :param entry: A catalog entry.
   * :param args: The checked arguments.
   * :return: True when it passes every filter given.
   */
  static passesFilters(entry, args) {
    if (args.family !== undefined && entry.family !== args.family) {
      return false;
    }
    if (args.season !== undefined && !entry.seasons.includes(args.season)) {
      return false;
    }
    if (args.occasion !== undefined && !entry.occasions.includes(args.occasion)) {
      return false;
    }
    if (args.gender !== undefined && entry.gender !== args.gender) {
      return false;
    }
    if (args.minPriceTier !== undefined && entry.priceTier < args.minPriceTier) {
      return false;
    }
    if (args.maxPriceTier !== undefined && entry.priceTier > args.maxPriceTier) {
      return false;
    }
    for (const accord of args.accords || []) {
      if (!entry.accords.includes(accord)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Search the catalog by words and filters.
   *
   * Words match the brand, name, nicknames, concentration and notes, allowing small
   * typos and spacing differences; the best matches come first. Every filter given must hold,
   * every accord given must be a main accord, and every note given must be in the
   * fragrance. With a query, the best matches come first; without one, brand then name.
   *
   * :param args: {query, family, season, occasion, gender, accords, notes,
   *   minPriceTier, maxPriceTier, limit}, all optional.
   * :return: {ok: true, total, shown, results, unknownNotes, approximate} or a refusal.
   *   approximate is true when nothing matched as typed and the results allow typos.
   */
  static search(args = {}) {
    const refusal = Finder.checkFilters(args);
    if (refusal) {
      return refusal;
    }
    const notes = Finder.checkNotes(args.notes);
    if (notes.unknown.length && !notes.known.length) {
      return {
        ok: false,
        reason: `No fragrance in the catalog lists ${notes.unknown.map((note) => `"${note}"`).join(", ")}.`,
        field: "notes",
      };
    }
    const words = Finder.normalize(args.query ?? "").split(" ").filter(Boolean);
    const compactQuery = words.join("");
    const genderHint = args.gender ? null
      : Object.keys(Finder.GENDER_WORDS).find((gender) => words.some((word) => Finder.GENDER_WORDS[gender].has(word)));
    const scores = new Map();
    const matches = [];
    for (const entry of Catalog.FRAGRANCES) {
      if (!Finder.passesFilters(entry, args)) {
        continue;
      }
      const entryNotes = Finder.notes(entry);
      if (!notes.known.every((wanted) => entryNotes.some((note) => Finder.noteMatches(note, wanted)))) {
        continue;
      }
      if (genderHint && entry.gender !== genderHint && entry.gender !== "unisex") {
        continue;
      }
      if (words.length) {
        const match = Finder.queryScore(entry, words, compactQuery);
        if (!match) {
          continue;
        }
        scores.set(entry, match);
      }
      matches.push(entry);
    }
    // When nothing matches every word, show what matches most of them.
    if (words.length > 1 && matches.length === 0) {
      for (const entry of Catalog.FRAGRANCES) {
        if (!Finder.passesFilters(entry, args)) {
          continue;
        }
        const entryNotes = Finder.notes(entry);
        if (!notes.known.every((wanted) => entryNotes.some((note) => Finder.noteMatches(note, wanted)))) {
          continue;
        }
        const match = Finder.queryScore(entry, words, compactQuery, true);
        if (match) {
          scores.set(entry, match);
          matches.push(entry);
        }
      }
    }
    // A typo match only counts when nothing matches as typed.
    let kept = matches;
    let approximate = false;
    if (words.length) {
      const exact = matches.filter((entry) => !scores.get(entry).typo);
      approximate = exact.length === 0 && matches.length > 0;
      kept = approximate ? matches : exact;
      kept.sort((a, b) => scores.get(b).score - scores.get(a).score || Finder.byName(a, b));
    } else {
      kept.sort(Finder.byName);
    }
    const limit = args.limit ?? Finder.DEFAULT_RESULTS;
    return {
      ok: true,
      total: kept.length,
      shown: Math.min(limit, kept.length),
      results: kept.slice(0, limit).map(Finder.summary),
      unknownNotes: notes.unknown,
      approximate,
    };
  }

  /**
   * Order two fragrances by brand, then name.
   *
   * :param a: A catalog entry.
   * :param b: Another catalog entry.
   * :return: A sort number.
   */
  static byName(a, b) {
    return Finder.label(a).localeCompare(Finder.label(b), "en");
  }

  /**
   * Tell whether two fragrances are commonly compared, in either direction.
   *
   * :param a: A catalog entry.
   * :param b: Another catalog entry.
   * :return: True when one lists the other in comparedTo.
   */
  static compared(a, b) {
    return a.comparedTo === b.id || b.comparedTo === a.id;
  }

  /**
   * Find the fragrances most like one fragrance, or like a set of notes and accords.
   *
   * The score is out of 100: shared main accords (55), shared notes (35), the same
   * family (10) and a common community comparison (15). Against a fragrance, it is
   * capped at 99: two different fragrances are never a perfect match. Ties go to the
   * cheaper tier, then the name.
   *
   * :param args: {fragrance} or {notes and/or accords}, plus optional cheaperOnly,
   *   family, season, occasion, gender, minPriceTier, maxPriceTier and limit.
   * :return: {ok: true, basedOn, results, unknownNotes} or a refusal.
   */
  static similar(args = {}) {
    const refusal = Finder.checkFilters(args);
    if (refusal) {
      return refusal;
    }
    const hasFragrance = args.fragrance !== undefined && String(args.fragrance).trim() !== "";
    const hasProfile = (args.notes || []).length > 0 || (args.accords || []).length > 0;
    if (hasFragrance === hasProfile) {
      return { ok: false, reason: "Give either one fragrance, or notes and accords to match, not both.", field: "fragrance" };
    }
    let target = null;
    let notes = { known: [], unknown: [] };
    if (hasFragrance) {
      const found = Finder.resolve(args.fragrance);
      if (!found.ok) {
        return { ...found, field: "fragrance" };
      }
      target = found.entry;
    } else {
      notes = Finder.checkNotes(args.notes);
      if (notes.unknown.length && !notes.known.length && !(args.accords || []).length) {
        return {
          ok: false,
          reason: `No fragrance in the catalog lists ${notes.unknown.map((note) => `"${note}"`).join(", ")}.`,
          field: "notes",
        };
      }
    }
    if (args.cheaperOnly && !target) {
      return { ok: false, reason: "cheaperOnly needs a fragrance to compare prices with.", field: "cheaperOnly" };
    }
    if (args.cheaperOnly && target.priceTier === 1) {
      return { ok: false, reason: `${Finder.label(target)} is already in the lowest price tier, so nothing is cheaper.`, field: "cheaperOnly" };
    }
    const scored = [];
    for (const entry of Catalog.FRAGRANCES) {
      if (target && entry.id === target.id) {
        continue;
      }
      if (!Finder.passesFilters(entry, { ...args, accords: [] })) {
        continue;
      }
      if (args.cheaperOnly && entry.priceTier >= target.priceTier) {
        continue;
      }
      const match = target ? Finder.scorePair(target, entry) : Finder.scoreProfile(notes.known, args.accords || [], entry);
      if (match.score > 0) {
        scored.push({ entry, match });
      }
    }
    scored.sort((a, b) => b.match.score - a.match.score || a.entry.priceTier - b.entry.priceTier || Finder.byName(a.entry, b.entry));
    const limit = args.limit ?? Finder.DEFAULT_RESULTS;
    return {
      ok: true,
      basedOn: target
        ? { fragrance: Finder.summary(target) }
        : { notes: notes.known, accords: [...(args.accords || [])] },
      total: scored.length,
      results: scored.slice(0, limit).map((item) => ({ ...Finder.summary(item.entry), ...item.match })),
      unknownNotes: notes.unknown,
    };
  }

  /**
   * Score how alike two fragrances are.
   *
   * :param target: The fragrance to match.
   * :param entry: A candidate.
   * :return: {score, sharedAccords, sharedNotes, sameFamily, commonlyCompared}.
   */
  static scorePair(target, entry) {
    const sharedAccords = entry.accords.filter((accord) => target.accords.includes(accord));
    const accordUnion = new Set([...target.accords, ...entry.accords]).size;
    const targetNotes = Finder.notes(target);
    const entryNotes = Finder.notes(entry);
    const sharedNotes = entryNotes.filter((note) => targetNotes.includes(note));
    const noteUnion = new Set([...targetNotes, ...entryNotes]).size;
    const sameFamily = target.family === entry.family;
    const commonlyCompared = Finder.compared(target, entry);
    const raw = Finder.WEIGHTS.accords * (sharedAccords.length / accordUnion)
      + Finder.WEIGHTS.notes * (sharedNotes.length / noteUnion)
      + (sameFamily ? Finder.WEIGHTS.family : 0)
      + (commonlyCompared ? Finder.WEIGHTS.compared : 0);
    return {
      // Two different fragrances are never a perfect match, so a pair tops out at 99.
      score: Math.min(Finder.MAX_PAIR_SCORE, Math.round(raw * 100)),
      sharedAccords,
      sharedNotes,
      sameFamily,
      commonlyCompared,
    };
  }

  /**
   * Score how well a fragrance fits a set of notes and accords.
   *
   * :param notes: Normalized notes, each known to the catalog.
   * :param accords: Accords from the accord list.
   * :param entry: A candidate.
   * :return: {score, sharedAccords, sharedNotes}.
   */
  static scoreProfile(notes, accords, entry) {
    const entryNotes = Finder.notes(entry);
    const sharedNotes = entryNotes.filter((note) => notes.some((wanted) => Finder.noteMatches(note, wanted)));
    const matchedWanted = notes.filter((wanted) => entryNotes.some((note) => Finder.noteMatches(note, wanted)));
    const sharedAccords = entry.accords.filter((accord) => accords.includes(accord));
    const parts = [];
    if (notes.length) {
      parts.push(matchedWanted.length / notes.length);
    }
    if (accords.length) {
      parts.push(sharedAccords.length / accords.length);
    }
    const raw = parts.reduce((sum, part) => sum + part, 0) / parts.length;
    return {
      score: Math.round(raw * 100),
      sharedAccords,
      sharedNotes,
    };
  }

  /**
   * Compare two or three fragrances side by side.
   *
   * :param args: {fragrances}, a list of two or three ids or names.
   * :return: {ok: true, fragrances, sharedByAll, onlyIn} or a refusal.
   */
  static compare(args = {}) {
    const names = args.fragrances || [];
    if (names.length < 2 || names.length > 3) {
      return { ok: false, reason: "Compare two or three fragrances.", field: "fragrances" };
    }
    const entries = [];
    for (const name of names) {
      const found = Finder.resolve(name);
      if (!found.ok) {
        return { ...found, field: "fragrances" };
      }
      if (entries.some((entry) => entry.id === found.entry.id)) {
        return { ok: false, reason: `${Finder.label(found.entry)} is listed twice. Compare different fragrances.`, field: "fragrances" };
      }
      entries.push(found.entry);
    }
    const noteLists = entries.map(Finder.notes);
    const sharedNotes = noteLists[0].filter((note) => noteLists.every((list) => list.includes(note)));
    const sharedAccords = entries[0].accords.filter((accord) => entries.every((entry) => entry.accords.includes(accord)));
    const onlyIn = entries.map((entry, index) => ({
      id: entry.id,
      name: Finder.displayName(entry),
      notes: noteLists[index].filter((note) => !noteLists.some((list, other) => other !== index && list.includes(note))),
      accords: entry.accords.filter((accord) => !entries.some((other, otherIndex) => otherIndex !== index && other.accords.includes(accord))),
    }));
    const pairs = [];
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        pairs.push({
          between: [Finder.displayName(entries[i]), Finder.displayName(entries[j])],
          score: Finder.scorePair(entries[i], entries[j]).score,
          commonlyCompared: Finder.compared(entries[i], entries[j]),
        });
      }
    }
    return {
      ok: true,
      fragrances: entries.map(Finder.details),
      sharedByAll: { accords: sharedAccords, notes: sharedNotes },
      onlyIn,
      similarity: pairs,
    };
  }

  /**
   * Describe the catalog: its size, the values each filter takes, the notes, and the
   * facts the page shows about its data.
   *
   * :return: Plain JSON.
   */
  static overview() {
    return {
      fragranceCount: Catalog.FRAGRANCES.length,
      brands: [...new Set(Catalog.FRAGRANCES.map((entry) => entry.brand))].sort((a, b) => a.localeCompare(b, "en")),
      families: [...Catalog.FAMILIES],
      accords: [...Catalog.ACCORDS],
      seasons: [...Catalog.SEASONS],
      occasions: [...Catalog.OCCASIONS],
      genders: [...Catalog.GENDERS],
      priceTiers: Catalog.PRICE_TIERS.map((item) => ({ ...item })),
      notes: Finder.allNotes(),
      pageFacts: { ...Catalog.PAGE_FACTS },
    };
  }
}
