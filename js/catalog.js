// Sillage's fragrance catalog and the facts the page shows about it.
// This module has no page code, so the page, the assistant's actions and the bridge that
// other agent sites call all read the same data.

/**
 * The catalog and its vocabularies.
 *
 * Notes and accords are a reference summary of each fragrance's publicly listed pyramid.
 * Seasons and occasions are suggestions. Price tiers are rough retail bands, not prices.
 * "comparedTo" is a common community comparison, never a claim made by either brand.
 */
import { FRAGRANCES } from "./fragrance-data.js";

export class Catalog {
  /**
   * The scent families, one per fragrance.
   */
  static FAMILIES = ["Fresh", "Citrus", "Aromatic", "Woody", "Amber", "Gourmand", "Leather", "Floral", "Fruity", "Oud"];

  /**
   * The main accords, a fragrance's overall character. Each fragrance lists three to five.
   */
  static ACCORDS = [
    "citrus", "fresh", "aquatic", "green", "aromatic", "spicy", "woody", "amber", "vanilla", "sweet",
    "gourmand", "fruity", "floral", "powdery", "musky", "leather", "smoky", "tobacco", "oud", "earthy",
  ];

  /**
   * Seasons a fragrance suits.
   */
  static SEASONS = ["spring", "summer", "autumn", "winter"];

  /**
   * Occasions a fragrance suits.
   */
  static OCCASIONS = ["daily", "office", "evening", "date", "special"];

  /**
   * How each fragrance is marketed.
   */
  static GENDERS = ["masculine", "feminine", "unisex"];

  /**
   * Price tiers: a rough retail band for a standard full bottle. Discount sellers often
   * charge less, and sizes differ.
   */
  static PRICE_TIERS = [
    { tier: 1, label: "$", band: "usually under $50" },
    { tier: 2, label: "$$", band: "usually $50 to $99" },
    { tier: 3, label: "$$$", band: "usually $100 to $199" },
    { tier: 4, label: "$$$$", band: "usually $200 or more" },
  ];

  /**
   * Other names people type for a brand. Search matches these as if they were the brand.
   */
  static BRAND_ALIASES = {
    "Yves Saint Laurent": ["ysl", "saint laurent"],
    "Giorgio Armani": ["armani", "ga"],
    "Emporio Armani": ["armani", "ea"],
    "Jean Paul Gaultier": ["jpg", "gaultier"],
    "Maison Francis Kurkdjian": ["mfk", "kurkdjian"],
    "Parfums de Marly": ["pdm", "marly"],
    "Dolce & Gabbana": ["dg", "d&g", "dolce"],
    "Maison Margiela": ["margiela", "replica"],
    "Paco Rabanne": ["rabanne"],
    "Tom Ford": ["tf"],
    "Kilian Paris": ["kilian", "by kilian"],
    "Carolina Herrera": ["ch"],
    "Viktor&Rolf": ["viktor rolf", "v&r"],
    "Hugo Boss": ["boss"],
    "Al Haramain": ["alharamain"],
  };

  /**
   * Nicknames fans use for one fragrance, such as "BR540". Search matches these too.
   */
  static ALIASES = {
    "mfk-baccarat-rouge-540": ["br540", "br 540", "baccarat"],
    "armaf-club-de-nuit-intense-man": ["cdni", "cdnim"],
    "armaf-club-de-nuit-untold": ["cdn untold"],
    "armani-acqua-di-gio": ["adg"],
    "armani-acqua-di-gio-profondo": ["adg profondo", "profondo"],
    "chanel-bleu-de-chanel-edp": ["bdc", "bleu"],
    "dior-homme-intense": ["dhi"],
    "tom-ford-tobacco-vanille": ["tobacco vanilla"],
    "lattafa-oud-for-glory": ["badee al oud"],
    "initio-oud-for-greatness": ["ofg"],
    "armani-stronger-with-you-intensely": ["swy", "swyi", "stronger with you"],
    "ysl-la-nuit-de-lhomme": ["lndl", "la nuit"],
    "jpg-le-male-le-parfum": ["lmlp"],
    "chanel-allure-homme-sport": ["ahs"],
    "pdm-layton": ["layton"],
    "dg-light-blue-pour-homme": ["light blue"],
    "lancome-la-vie-est-belle": ["lveb"],
    "paco-rabanne-1-million": ["one million", "1m"],
    "afnan-supremacy-not-only-intense": ["snoi"],
  };

  /**
   * Facts the page shows in its "About the data" section and footer. The page renders
   * them from here, and the assistant reads them from here, so the two never differ.
   */
  static PAGE_FACTS = {
    about: "Sillage is a fragrance finder: browse a catalog of popular fragrances, find similar scents and cheaper alternatives, compare up to three side by side and keep a shortlist.",
    dataSource: "Notes and accords are a reference summary of each fragrance's publicly listed pyramid. Brands can reformulate, and listings vary. Check the brand's own page before you buy.",
    suggestions: "Seasons and occasions are suggestions, not rules.",
    priceTiers: "Price tiers are rough retail bands for a standard full bottle, not prices. Sizes, sellers and discounts change what you pay.",
    comparisons: "\"Often compared to\" is a common comparison among fragrance fans, not a claim by either brand.",
    notCovered: "Sillage does not sell fragrances, show live prices or stock, or predict how long a scent lasts on your skin.",
    shortlist: "Your shortlist holds up to 12 fragrances and is saved in this browser only.",
    trademarks: "Brand and fragrance names belong to their owners. Sillage is an independent demo and is not affiliated with any brand.",
  };

  /**
   * The fragrances, from fragrance-data.js. Every note is lower case.
   */
  static FRAGRANCES = FRAGRANCES;
}
