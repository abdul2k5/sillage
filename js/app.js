// Sillage's page: the search form, the results, a fragrance's details, similar scents,
// the shortlist and the side-by-side comparison.
// The page's own buttons and forms, and the assistant (site-actions.js), call the same
// methods on App.page, so both follow one set of rules.
import { Catalog } from "./catalog.js";
import { Finder } from "./finder.js";

/**
 * Runs the Sillage page.
 *
 * One instance, App.page, exists per page. Reads (search, details, similar, compare)
 * change nothing on the page by themselves: the page's own handlers show their results.
 * The one write, updateShortlist(), checks its whole input first, refuses by returning
 * {ok: false, reason, field}, and re-renders the shortlist when it succeeds. Focus moves
 * stay in the page's own handlers, so the assistant never moves focus.
 */
export class App {
  /**
   * The most fragrances the shortlist holds.
   */
  static SHORTLIST_LIMIT = 12;

  /**
   * Where the shortlist is kept in this browser.
   */
  static STORAGE_KEY = "sillage.shortlist.v1";

  /**
   * How long after the last keystroke the results update, in milliseconds.
   */
  static TYPING_DELAY_MS = 180;

  /**
   * A color for each family's swatch on the cards.
   */
  static FAMILY_COLORS = {
    Fresh: "#7fb8c9",
    Citrus: "#e3c35a",
    Aromatic: "#8aa27a",
    Woody: "#9a7653",
    Amber: "#c4813f",
    Gourmand: "#a8664f",
    Leather: "#5e4537",
    Floral: "#d58fa6",
    Fruity: "#d9775f",
    Oud: "#4f3b52",
  };

  /**
   * The page object that the page, site-actions.js and site.js share. Set once below.
   */
  static page = null;

  /**
   * Find the page's elements and load the shortlist saved in this browser.
   */
  constructor() {
    this.form = document.querySelector("#filters");
    this.queryField = document.querySelector("#q");
    this.familyField = document.querySelector("#family");
    this.seasonField = document.querySelector("#season");
    this.occasionField = document.querySelector("#occasion");
    this.genderField = document.querySelector("#gender");
    this.priceField = document.querySelector("#max-price");
    this.resetButton = document.querySelector("#reset-button");
    this.resultsCount = document.querySelector("#results-count");
    this.results = document.querySelector("#results");
    this.detail = document.querySelector("#detail");
    this.detailBody = document.querySelector("#detail-body");
    this.similar = document.querySelector("#similar");
    this.similarHeading = document.querySelector("#similar-heading");
    this.similarNote = document.querySelector("#similar-note");
    this.similarList = document.querySelector("#similar-list");
    this.shortlistItems = document.querySelector("#shortlist-items");
    this.shortlistEmpty = document.querySelector("#shortlist-empty");
    this.shortlistCount = document.querySelector("#shortlist-count");
    this.compareButton = document.querySelector("#compare-shortlist");
    this.compareHint = document.querySelector("#compare-hint");
    this.comparePanel = document.querySelector("#compare");
    this.compareBody = document.querySelector("#compare-body");
    this.status = document.querySelector("#page-status");
    // Shortlist: fragrance ids, in the order they were added.
    this.shortlist = App.loadShortlist();
    // Save buttons made so far, each with its fragrance id, so a shortlist change
    // updates every one still on the page.
    this.saveButtons = [];
  }

  /**
   * Read the shortlist saved in this browser, keeping only ids still in the catalog.
   *
   * :return: The fragrance ids.
   */
  static loadShortlist() {
    try {
      if (typeof localStorage === "undefined") {
        return [];
      }
      const saved = JSON.parse(localStorage.getItem(App.STORAGE_KEY) || "[]");
      if (!Array.isArray(saved)) {
        return [];
      }
      const ids = [];
      for (const id of saved) {
        if (Finder.byId(id) && !ids.includes(id) && ids.length < App.SHORTLIST_LIMIT) {
          ids.push(id);
        }
      }
      return ids;
    } catch (error) {
      return [];
    }
  }

  /**
   * Save the shortlist in this browser. A browser that blocks storage keeps it for this
   * visit only.
   */
  saveShortlist() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(App.STORAGE_KEY, JSON.stringify(this.shortlist));
      }
    } catch (error) {
      // Storage can be full or blocked. The shortlist still works until the page closes.
    }
  }

  /**
   * Fill the filters, show the page facts and the whole catalog, and connect the
   * page's own controls.
   */
  start() {
    App.fillSelect(this.familyField, Catalog.FAMILIES.map((family) => [family, family]));
    App.fillSelect(this.seasonField, Catalog.SEASONS.map((season) => [season, App.capitalize(season)]));
    App.fillSelect(this.occasionField, Catalog.OCCASIONS.map((occasion) => [occasion, App.capitalize(occasion)]));
    App.fillSelect(this.genderField, Catalog.GENDERS.map((gender) => [gender, App.capitalize(gender)]));
    App.fillSelect(this.priceField, Catalog.PRICE_TIERS.map((item) => [String(item.tier), `Up to ${item.label} (${item.band})`]));
    this.renderFacts();
    this.form.addEventListener("submit", this.onSearch.bind(this));
    // Results follow the search box as you type, and the filters as you change them.
    this.queryField.addEventListener("input", this.onTyping.bind(this));
    this.queryField.addEventListener("keydown", this.onQueryKey.bind(this));
    for (const field of [this.familyField, this.seasonField, this.occasionField, this.genderField, this.priceField]) {
      field.addEventListener("change", this.onSearch.bind(this));
    }
    this.resetButton.addEventListener("click", this.onReset.bind(this));
    this.compareButton.addEventListener("click", this.onCompareShortlist.bind(this));
    this.renderResults(this.search({ limit: Finder.MAX_RESULTS }), {});
    this.renderShortlist();
  }

  /**
   * Add an "Any" option and one option per value to a select.
   *
   * :param select: The select element.
   * :param pairs: [value, label] pairs.
   */
  static fillSelect(select, pairs) {
    select.append(new Option("Any", ""));
    for (const [value, label] of pairs) {
      select.append(new Option(label, value));
    }
  }

  /**
   * Capitalize the first letter of a word.
   *
   * :param word: A word.
   * :return: The word with its first letter in upper case.
   */
  static capitalize(word) {
    return word.charAt(0).toUpperCase() + word.slice(1);
  }

  /**
   * Make an element with an optional class name and text.
   *
   * :param tag: The tag name.
   * :param className: The class name, or "".
   * :param text: The text, or "".
   * :return: The element.
   */
  static make(tag, className = "", text = "") {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (text) {
      element.textContent = text;
    }
    return element;
  }

  // ---------------------------------------------------------------------------------
  // Operations: the page's own controls and the assistant both call these.
  // ---------------------------------------------------------------------------------

  /**
   * Read the page's state for the assistant: the shortlist and the catalog overview,
   * with the facts the page shows about its data.
   *
   * :return: The state as plain JSON, with copies rather than live objects.
   */
  getState() {
    return {
      shortlist: this.shortlistState(),
      catalog: Finder.overview(),
    };
  }

  /**
   * Describe the shortlist.
   *
   * :return: {count, limit, fragrances}.
   */
  shortlistState() {
    return {
      count: this.shortlist.length,
      limit: App.SHORTLIST_LIMIT,
      fragrances: this.shortlist.map((id) => Finder.summary(Finder.byId(id))),
    };
  }

  /**
   * Search the catalog. Changes nothing on the page.
   *
   * :param args: The search arguments (see Finder.search).
   * :return: The results, or a refusal.
   */
  search(args) {
    return Finder.search(args);
  }

  /**
   * Read everything the catalog says about one fragrance. Changes nothing on the page.
   *
   * :param args: {fragrance}, an id or a name.
   * :return: {ok: true, fragrance} or a refusal.
   */
  details(args) {
    const found = Finder.resolve(args.fragrance);
    if (!found.ok) {
      return { ...found, field: "fragrance" };
    }
    return {
      ok: true,
      fragrance: Finder.details(found.entry),
      onShortlist: this.shortlist.includes(found.entry.id),
    };
  }

  /**
   * Find similar fragrances. Changes nothing on the page.
   *
   * :param args: The match arguments (see Finder.similar).
   * :return: The matches, or a refusal.
   */
  findSimilar(args) {
    return Finder.similar(args);
  }

  /**
   * Compare two or three fragrances. Changes nothing on the page.
   *
   * :param args: {fragrances}.
   * :return: The comparison, or a refusal.
   */
  compare(args) {
    return Finder.compare(args);
  }

  /**
   * Add a fragrance to the shortlist or remove it, then show the new shortlist.
   *
   * :param args: {change: "add" or "remove", fragrance: an id or a name}.
   * :return: {ok: true, change, fragrance, shortlist} or a refusal that changes nothing.
   */
  updateShortlist(args) {
    if (args.change !== "add" && args.change !== "remove") {
      return { ok: false, reason: "change must be \"add\" or \"remove\".", field: "change" };
    }
    const found = Finder.resolve(args.fragrance);
    if (!found.ok) {
      return { ...found, field: "fragrance" };
    }
    const id = found.entry.id;
    const name = Finder.displayName(found.entry);
    const listed = this.shortlist.includes(id);
    if (args.change === "add" && listed) {
      return { ok: false, reason: `${name} is already on the shortlist.`, field: "fragrance" };
    }
    if (args.change === "add" && this.shortlist.length >= App.SHORTLIST_LIMIT) {
      return { ok: false, reason: `The shortlist is full (${App.SHORTLIST_LIMIT} fragrances). Remove one first.`, field: "fragrance" };
    }
    if (args.change === "remove" && !listed) {
      return { ok: false, reason: `${name} is not on the shortlist.`, field: "fragrance" };
    }
    if (args.change === "add") {
      this.shortlist.push(id);
    } else {
      this.shortlist = this.shortlist.filter((item) => item !== id);
    }
    this.saveShortlist();
    this.renderShortlist();
    this.refreshSaveButtons();
    this.announce(args.change === "add" ? `${name} added to your shortlist.` : `${name} removed from your shortlist.`);
    return {
      ok: true,
      change: args.change,
      fragrance: Finder.reference(found.entry),
      shortlist: this.shortlistState(),
    };
  }

  // ---------------------------------------------------------------------------------
  // The page's own handlers: they call the operations above, then show the result.
  // ---------------------------------------------------------------------------------

  /**
   * Read the search form.
   *
   * :return: Search arguments with only the filters the visitor set.
   */
  formArguments() {
    const args = { limit: Finder.MAX_RESULTS };
    const query = this.queryField.value.trim();
    if (query) {
      args.query = query;
    }
    const fields = [
      ["family", this.familyField],
      ["season", this.seasonField],
      ["occasion", this.occasionField],
      ["gender", this.genderField],
    ];
    for (const [name, field] of fields) {
      if (field.value) {
        args[name] = field.value;
      }
    }
    if (this.priceField.value) {
      args.maxPriceTier = Number(this.priceField.value);
    }
    return args;
  }

  /**
   * Run the search form.
   *
   * :param event: The submit event.
   */
  onSearch(event) {
    event?.preventDefault();
    clearTimeout(this.typingTimer);
    const args = this.formArguments();
    this.renderResults(this.search(args), args);
  }

  /**
   * Search shortly after the visitor stops typing.
   */
  onTyping() {
    clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => this.onSearch(), App.TYPING_DELAY_MS);
  }

  /**
   * Escape in the search box clears it.
   *
   * :param event: The keydown event.
   */
  onQueryKey(event) {
    if (event.key === "Escape" && this.queryField.value) {
      event.preventDefault();
      this.queryField.value = "";
      this.onSearch();
    }
  }

  /**
   * Clear the search form and show the whole catalog again.
   */
  onReset() {
    this.queryField.value = "";
    for (const field of [this.familyField, this.seasonField, this.occasionField, this.genderField, this.priceField]) {
      field.value = "";
    }
    this.renderResults(this.search({ limit: Finder.MAX_RESULTS }), {});
    this.queryField.focus();
  }

  /**
   * Show one fragrance's details, and move focus to them.
   *
   * :param id: The fragrance id.
   */
  onShowDetails(id) {
    const result = this.details({ fragrance: id });
    if (!result.ok) {
      this.announce(result.reason);
      return;
    }
    this.renderDetails(result.fragrance);
    this.detail.hidden = false;
    this.detail.scrollIntoView?.({ behavior: "smooth", block: "start" });
    document.querySelector("#detail-heading").focus();
  }

  /**
   * Show the fragrances most like one fragrance, and move focus to them.
   *
   * :param id: The fragrance id.
   * :param cheaperOnly: True to show only cheaper tiers.
   */
  onShowSimilar(id, cheaperOnly) {
    const args = { fragrance: id, limit: 6 };
    if (cheaperOnly) {
      args.cheaperOnly = true;
    }
    const result = this.findSimilar(args);
    this.renderSimilar(result, cheaperOnly);
    this.similar.hidden = false;
    this.similar.scrollIntoView?.({ behavior: "smooth", block: "start" });
    this.similarHeading.focus();
  }

  /**
   * Add a fragrance to the shortlist, or remove it if it is there.
   *
   * :param id: The fragrance id.
   */
  onToggleShortlist(id) {
    const change = this.shortlist.includes(id) ? "remove" : "add";
    const result = this.updateShortlist({ change: change, fragrance: id });
    if (!result.ok) {
      this.announce(result.reason);
    }
  }

  /**
   * Compare the shortlisted fragrances, when there are two or three.
   */
  onCompareShortlist() {
    const result = this.compare({ fragrances: [...this.shortlist] });
    if (!result.ok) {
      this.announce(result.reason);
      return;
    }
    this.renderCompare(result);
    this.comparePanel.hidden = false;
    this.comparePanel.scrollIntoView?.({ behavior: "smooth", block: "start" });
    document.querySelector("#compare-heading").focus();
  }

  /**
   * Say something to screen readers through the page's status line.
   *
   * :param message: The message.
   */
  announce(message) {
    this.status.textContent = message;
  }

  // ---------------------------------------------------------------------------------
  // Rendering.
  // ---------------------------------------------------------------------------------

  /**
   * Show the facts about the data in the About section and the footer.
   */
  renderFacts() {
    const list = document.querySelector("#facts");
    const items = [];
    for (const key of ["about", "dataSource", "suggestions", "priceTiers", "comparisons", "notCovered", "shortlist"]) {
      items.push(App.make("li", "", Catalog.PAGE_FACTS[key]));
    }
    list.replaceChildren(...items);
    document.querySelector("#trademark-note").textContent = Catalog.PAGE_FACTS.trademarks;
  }

  /**
   * Show search results as cards.
   *
   * :param result: A search result or refusal.
   * :param args: The arguments the search used, to describe it.
   */
  renderResults(result, args) {
    if (!result.ok) {
      this.resultsCount.textContent = result.reason;
      this.results.replaceChildren();
      return;
    }
    const filtered = Object.keys(args).some((key) => key !== "limit");
    const typed = (args.query ?? "").trim();
    if (result.total === 0) {
      const otherFilters = Object.keys(args).some((key) => !["limit", "query"].includes(key));
      if (typed && otherFilters) {
        this.resultsCount.textContent = `Nothing matches "${typed}" with the filters you picked. Try fewer filters.`;
      } else if (typed) {
        this.resultsCount.textContent = `Nothing matches "${typed}". Check the spelling, or search a note such as vanilla.`;
      } else {
        this.resultsCount.textContent = "No fragrances match. Try fewer filters.";
      }
    } else if (result.approximate) {
      this.resultsCount.textContent = `No exact match for "${typed}". Showing the closest ${result.shown === 1 ? "match" : "matches"}.`;
    } else if (result.shown < result.total) {
      this.resultsCount.textContent = `Showing ${result.shown} of ${result.total} ${filtered ? "matches" : "fragrances"}. Narrow the search to see the rest.`;
    } else {
      const one = result.total === 1;
      this.resultsCount.textContent = `${result.total} ${one ? "fragrance" : "fragrances"}${filtered ? (one ? " matches" : " match") : ""}.`;
    }
    this.results.replaceChildren(...result.results.map((summary) => this.card(summary)));
  }

  /**
   * Make one result card.
   *
   * :param summary: A fragrance summary from Finder.summary.
   * :return: The card element.
   */
  card(summary) {
    const card = App.make("article", "card");
    const swatch = App.make("div", "swatch");
    swatch.style.background = App.FAMILY_COLORS[summary.family];
    swatch.setAttribute("aria-hidden", "true");
    const title = App.make("h3", "card-title", summary.name);
    const meta = App.make("p", "card-meta", `${summary.concentration} · ${summary.family} · ${App.capitalize(summary.gender)}`);
    const accords = App.make("p", "accords", summary.accords.join(" · "));
    const price = App.make("p", "price", summary.price);
    card.append(swatch, title, meta, accords, price);
    if (summary.oftenComparedTo) {
      card.append(App.make("p", "compared", `Often compared to ${summary.oftenComparedTo}`));
    }
    card.append(this.actions(summary.id, summary.name, true));
    return card;
  }

  /**
   * Make the buttons for one fragrance: details (on cards), similar, cheaper and save.
   *
   * :param id: The fragrance id.
   * :param name: Its display name, for the buttons' accessible names.
   * :param withDetails: True to include the Details button.
   * :return: The button row.
   */
  actions(id, name, withDetails) {
    const row = App.make("div", "card-actions");
    if (withDetails) {
      row.append(this.button("Details", `Details of ${name}`, this.onShowDetails.bind(this, id)));
    }
    row.append(this.button("Similar", `Fragrances similar to ${name}`, this.onShowSimilar.bind(this, id, false)));
    if (Finder.byId(id).priceTier > 1) {
      row.append(this.button("Cheaper", `Cheaper alternatives to ${name}`, this.onShowSimilar.bind(this, id, true)));
    }
    const save = this.button("", "", this.onToggleShortlist.bind(this, id));
    save.className = "save";
    save.dataset.name = name;
    this.paintSave(save, id);
    this.saveButtons.push({ button: save, id: id });
    row.append(save);
    return row;
  }

  /**
   * Make a button.
   *
   * :param text: Its text.
   * :param label: Its accessible name, or "" to use the text.
   * :param handler: Its click handler.
   * :return: The button.
   */
  button(text, label, handler) {
    const button = App.make("button", "", text);
    button.type = "button";
    if (label) {
      button.setAttribute("aria-label", label);
    }
    button.addEventListener("click", handler);
    return button;
  }

  /**
   * Show whether a fragrance is on the shortlist on its Save button.
   *
   * :param button: The Save button.
   * :param id: The fragrance id.
   */
  paintSave(button, id) {
    const saved = this.shortlist.includes(id);
    button.textContent = saved ? "Saved ✓" : "Save";
    button.setAttribute("aria-pressed", saved ? "true" : "false");
    button.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${button.dataset.name} ${saved ? "from" : "to"} your shortlist`);
  }

  /**
   * Update every Save button on screen after a shortlist change.
   */
  refreshSaveButtons() {
    // Drop buttons that left the page when their panel was replaced.
    this.saveButtons = this.saveButtons.filter((item) => item.button.isConnected !== false);
    for (const item of this.saveButtons) {
      this.paintSave(item.button, item.id);
    }
  }

  /**
   * Show one fragrance's details.
   *
   * :param fragrance: Details from Finder.details.
   */
  renderDetails(fragrance) {
    document.querySelector("#detail-heading").textContent = fragrance.name;
    const rows = [
      ["Concentration", fragrance.concentration],
      ["Family", fragrance.family],
      ["Marketed as", App.capitalize(fragrance.gender)],
      ["Main accords", fragrance.accords.join(", ")],
      ["Top notes", fragrance.topNotes.join(", ")],
      ["Heart notes", fragrance.heartNotes.join(", ")],
      ["Base notes", fragrance.baseNotes.join(", ")],
      ["Suggested seasons", fragrance.seasons.map(App.capitalize).join(", ")],
      ["Suggested occasions", fragrance.occasions.map(App.capitalize).join(", ")],
      ["Price tier", fragrance.price],
    ];
    if (fragrance.oftenComparedTo) {
      rows.push(["Often compared to", fragrance.oftenComparedTo.name]);
    }
    if (fragrance.oftenComparedFrom.length) {
      rows.push(["Often compared from", fragrance.oftenComparedFrom.map((item) => item.name).join(", ")]);
    }
    const list = App.make("dl", "detail-list");
    for (const [label, value] of rows) {
      if (value) {
        list.append(App.make("dt", "", label), App.make("dd", "", value));
      }
    }
    this.detailBody.replaceChildren(list, this.actions(fragrance.id, fragrance.name, false));
  }

  /**
   * Show similar fragrances.
   *
   * :param result: A match result or refusal.
   * :param cheaperOnly: True when only cheaper tiers were asked for.
   */
  renderSimilar(result, cheaperOnly) {
    if (!result.ok) {
      this.similarHeading.textContent = cheaperOnly ? "Cheaper alternatives" : "Similar fragrances";
      this.similarNote.textContent = result.reason;
      this.similarList.replaceChildren();
      return;
    }
    const name = result.basedOn.fragrance.name;
    this.similarHeading.textContent = cheaperOnly ? `Cheaper alternatives to ${name}` : `Similar to ${name}`;
    this.similarNote.textContent = result.results.length
      ? "Match scores come from shared accords, shared notes, the scent family and common comparisons. They are a guide, not a guarantee."
      : "Nothing in the catalog matches closely enough.";
    const items = [];
    for (const match of result.results) {
      const item = App.make("li", "match");
      const head = App.make("p", "match-head");
      head.append(App.make("strong", "", match.name), App.make("span", "score", `${match.score}% match`));
      item.append(head, App.make("p", "card-meta", `${match.family} · ${match.price}`));
      const reasons = [];
      if (match.commonlyCompared) {
        reasons.push("often compared");
      }
      if (match.sharedAccords.length) {
        reasons.push(`shared accords: ${match.sharedAccords.join(", ")}`);
      }
      if (match.sharedNotes.length) {
        reasons.push(`shared notes: ${match.sharedNotes.join(", ")}`);
      }
      item.append(App.make("p", "reasons", reasons.join(" · ")));
      item.append(this.actions(match.id, match.name, true));
      items.push(item);
    }
    this.similarList.replaceChildren(...items);
  }

  /**
   * Show the shortlist and whether it can be compared.
   */
  renderShortlist() {
    const items = [];
    for (const id of this.shortlist) {
      const entry = Finder.byId(id);
      const item = App.make("li", "shortlist-item");
      item.append(App.make("span", "", Finder.displayName(entry)));
      const remove = this.button("Remove", `Remove ${Finder.displayName(entry)} from your shortlist`, this.onToggleShortlist.bind(this, id));
      remove.className = "link-button";
      item.append(remove);
      items.push(item);
    }
    this.shortlistItems.replaceChildren(...items);
    this.shortlistEmpty.hidden = this.shortlist.length > 0;
    this.shortlistCount.textContent = `${this.shortlist.length} of ${App.SHORTLIST_LIMIT}`;
    const comparable = this.shortlist.length >= 2 && this.shortlist.length <= 3;
    this.compareButton.disabled = !comparable;
    this.compareHint.textContent = comparable
      ? "Compare your shortlisted fragrances side by side."
      : "Shortlist two or three fragrances to compare them side by side.";
  }

  /**
   * Show a comparison as a table, one column per fragrance.
   *
   * :param result: A comparison from Finder.compare.
   */
  renderCompare(result) {
    const table = App.make("table", "compare-table");
    const head = App.make("tr");
    head.append(App.make("th", "", ""));
    for (const fragrance of result.fragrances) {
      const cell = App.make("th", "", fragrance.name);
      cell.setAttribute("scope", "col");
      head.append(cell);
    }
    table.append(head);
    const rows = [
      ["Family", (item) => item.family],
      ["Concentration", (item) => item.concentration],
      ["Main accords", (item) => item.accords.join(", ")],
      ["Top notes", (item) => item.topNotes.join(", ")],
      ["Heart notes", (item) => item.heartNotes.join(", ")],
      ["Base notes", (item) => item.baseNotes.join(", ")],
      ["Suggested seasons", (item) => item.seasons.map(App.capitalize).join(", ")],
      ["Suggested occasions", (item) => item.occasions.map(App.capitalize).join(", ")],
      ["Price tier", (item) => item.price],
    ];
    for (const [label, read] of rows) {
      const row = App.make("tr");
      const name = App.make("th", "", label);
      name.setAttribute("scope", "row");
      row.append(name);
      for (const fragrance of result.fragrances) {
        row.append(App.make("td", "", read(fragrance)));
      }
      table.append(row);
    }
    const shared = App.make("p", "", result.sharedByAll.notes.length
      ? `Notes they all share: ${result.sharedByAll.notes.join(", ")}.`
      : "They share no notes.");
    const accords = App.make("p", "", result.sharedByAll.accords.length
      ? `Accords they all share: ${result.sharedByAll.accords.join(", ")}.`
      : "They share no main accords.");
    const scores = App.make("p", "", result.similarity
      .map((pair) => `${pair.between[0]} and ${pair.between[1]}: ${pair.score}% match${pair.commonlyCompared ? " (often compared)" : ""}`)
      .join(". ") + ".");
    const wrap = App.make("div", "table-wrap");
    wrap.append(table);
    this.compareBody.replaceChildren(wrap, accords, shared, scores);
  }
}

// One page object, shared by the page, site-actions.js and site.js.
App.page = new App();
App.page.start();
