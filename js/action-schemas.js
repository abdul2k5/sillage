// The names, descriptions and input schemas of Sillage's actions.
// This module has no page code, so site-actions.js (on the page) and
// bridge/bridge-actions.js (in the bridge frame other agent sites load, which has no
// page) describe each action the same way.
import { Catalog } from "./catalog.js";
import { Finder } from "./finder.js";

/**
 * Describes each Sillage action for the model: its name, when to call it, what it
 * returns and its arguments. The modules that register the actions add execute.
 */
export class ActionSchemas {
  /**
   * The filter fields that search_fragrances and find_similar share.
   *
   * :return: JSON Schema properties.
   */
  static filterProperties() {
    return {
      family: { type: "string", enum: [...Catalog.FAMILIES], description: "Scent family." },
      season: { type: "string", enum: [...Catalog.SEASONS], description: "Suggested season." },
      occasion: { type: "string", enum: [...Catalog.OCCASIONS], description: "Suggested occasion." },
      gender: { type: "string", enum: [...Catalog.GENDERS], description: "How it is marketed. Leave out unless the visitor asks." },
      minPriceTier: { type: "integer", minimum: 1, maximum: 4, description: "Lowest price tier, 1 ($) to 4 ($$$$)." },
      maxPriceTier: { type: "integer", minimum: 1, maximum: 4, description: "Highest price tier, 1 ($) to 4 ($$$$). Bands are in website_get_finder_state." },
      limit: { type: "integer", minimum: 1, maximum: Finder.MAX_RESULTS, description: `How many results, default ${Finder.DEFAULT_RESULTS}.` },
    };
  }

  /**
   * The notes field: notes as the visitor names them.
   *
   * :param description: What the notes are for.
   * :return: A JSON Schema property.
   */
  static notesProperty(description) {
    return {
      type: "array",
      maxItems: 8,
      items: { type: "string", minLength: 1, maxLength: 40 },
      description: description,
    };
  }

  /**
   * The fragrance field: an id or a name.
   *
   * :param description: Which fragrance.
   * :return: A JSON Schema property.
   */
  static fragranceProperty(description) {
    return {
      type: "string",
      minLength: 1,
      maxLength: 80,
      description: `${description} An id from a result, or the name as the visitor wrote it, such as "Lattafa Asad".`,
    };
  }

  /**
   * Describe the read of the shortlist and the catalog overview.
   *
   * :return: The action definition, without its execute function.
   */
  static readState() {
    return {
      name: "get_finder_state",
      description: "Read the visitor's shortlist and the catalog overview: fragrance count, brands, the values each filter takes, price tier bands, every note, and the page's facts about its data and what Sillage does not do. Call it before answering about the shortlist, the catalog as a whole or what the site covers, and again in each turn that needs it: the visitor can also change the shortlist on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    };
  }

  /**
   * Describe the catalog search.
   *
   * :return: The action definition, without its execute function.
   */
  static search() {
    return {
      name: "search_fragrances",
      description: "Search the catalog. Every filter given must hold. query matches brand, name, concentration and notes. accords must all be main accords. notes must all be in the fragrance. Returns total, the results shown and any notes the catalog does not know, or ok false with a reason. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: { type: "string", maxLength: 80, description: "Words to find, such as a brand or a name." },
          accords: {
            type: "array",
            maxItems: 5,
            items: { type: "string", enum: [...Catalog.ACCORDS] },
            description: "Main accords the fragrance must have.",
          },
          notes: ActionSchemas.notesProperty("Notes the fragrance must contain, such as \"vanilla\"."),
          ...ActionSchemas.filterProperties(),
        },
      },
    };
  }

  /**
   * Describe the read of one fragrance's details.
   *
   * :return: The action definition, without its execute function.
   */
  static details() {
    return {
      name: "get_fragrance",
      description: "Read everything the catalog says about one fragrance: notes by layer, accords, family, suggested seasons and occasions, price tier, what it is often compared to, and whether it is on the shortlist. Call it before describing a fragrance. When the name matches several, it returns ok false with candidates: ask the visitor which one.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["fragrance"],
        properties: {
          fragrance: ActionSchemas.fragranceProperty("The fragrance."),
        },
      },
    };
  }

  /**
   * Describe the similarity match.
   *
   * :return: The action definition, without its execute function.
   */
  static similar() {
    return {
      name: "find_similar",
      description: "Find fragrances like one fragrance, or like notes and accords the visitor describes (give one or the other). Each result has a score out of 100 with the shared accords and notes behind it, and whether the two are often compared. Use cheaperOnly for cheaper alternatives to a fragrance. Filters narrow the results. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          fragrance: ActionSchemas.fragranceProperty("The fragrance to match."),
          notes: ActionSchemas.notesProperty("Notes to match instead of a fragrance."),
          accords: {
            type: "array",
            maxItems: 5,
            items: { type: "string", enum: [...Catalog.ACCORDS] },
            description: "Accords to match instead of a fragrance.",
          },
          cheaperOnly: { type: "boolean", description: "Only lower price tiers than the fragrance." },
          ...ActionSchemas.filterProperties(),
        },
      },
    };
  }

  /**
   * Describe the side-by-side comparison.
   *
   * :return: The action definition, without its execute function.
   */
  static compare() {
    return {
      name: "compare_fragrances",
      description: "Compare two or three fragrances: each one's details, the accords and notes they all share, what only each has, and a match score for each pair. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["fragrances"],
        properties: {
          fragrances: {
            type: "array",
            minItems: 2,
            maxItems: 3,
            items: { type: "string", minLength: 1, maxLength: 80 },
            description: "Two or three fragrances, by id or by name.",
          },
        },
      },
    };
  }

  /**
   * Describe the shortlist change, a write the visitor can undo on the page.
   *
   * :return: The action definition, without its execute function.
   */
  static shortlist() {
    return {
      name: "update_shortlist",
      description: "Call it only when the visitor asks to save a fragrance to their shortlist or remove one. Adds or removes one fragrance on the visible shortlist, saved in this browser, and returns the new shortlist, or ok false with a reason, such as a full list. Buys nothing.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["change", "fragrance"],
        properties: {
          change: { type: "string", enum: ["add", "remove"], description: "Add or remove." },
          fragrance: ActionSchemas.fragranceProperty("The fragrance."),
        },
      },
    };
  }
}
