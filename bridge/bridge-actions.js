// The reads Sillage shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls Sillage, the bridge loads it in a hidden frame on Sillage's origin, which has no
// page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
// It imports only the catalog, the finder rules and the action schemas, never the page script.
import { Finder } from "../js/finder.js";
import { ActionSchemas } from "../js/action-schemas.js";

/**
 * Shares Sillage's catalog reads with every agent site.
 *
 * Each read returns only what the public page shows: the catalog, the finder's matches
 * and the page's facts about its data. None returns a visitor's shortlist, and the
 * bridge shares no write.
 */
class BridgeActions {
  /**
   * Every site on the web. Each read here returns only public catalog facts, so any site
   * may ask for them, including a visitor who started on a directory or a search engine.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.share(ActionSchemas.readState(), BridgeActions.readState,
      "Read the catalog overview: fragrance count, brands, the values each filter takes, price tier bands, every note, and Sillage's facts about its data and what it does not do. Changes nothing. Call it to learn valid filter values and before answering about the catalog as a whole."));
    actions.register(BridgeActions.share(ActionSchemas.search(), Finder.search.bind(Finder)));
    actions.register(BridgeActions.share(ActionSchemas.details(), BridgeActions.details,
      "Read everything the catalog says about one fragrance: notes by layer, accords, family, suggested seasons and occasions, price tier, and what it is often compared to. Call it before describing a fragrance. When the name matches several, it returns ok false with candidates: ask which one."));
    actions.register(BridgeActions.share(ActionSchemas.similar(), Finder.similar.bind(Finder)));
    actions.register(BridgeActions.share(ActionSchemas.compare(), Finder.compare.bind(Finder)));
  }

  /**
   * Turn one of the page's read actions into a shared read, with the same name and input
   * and the same rules, run on the catalog rather than the page.
   *
   * :param definition: The page's action definition.
   * :param execute: The function that answers on the bridge.
   * :param description: A description without what the bridge cannot read, or undefined
   *   to keep the page's.
   * :return: The shared action definition.
   */
  static share(definition, execute, description) {
    return {
      name: definition.name,
      description: description || definition.description,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: definition.inputSchema,
      execute: execute,
    };
  }

  /**
   * The catalog overview, as the page's state gives it, without the visitor's shortlist.
   *
   * :return: {catalog}.
   */
  static readState() {
    return { catalog: Finder.overview() };
  }

  /**
   * One fragrance's details, as the page gives them, without the visitor's shortlist.
   *
   * :param args: {fragrance}.
   * :return: {ok: true, fragrance} or a refusal.
   */
  static details(args) {
    const found = Finder.resolve(args.fragrance);
    if (!found.ok) {
      return { ...found, field: "fragrance" };
    }
    return { ok: true, fragrance: Finder.details(found.entry) };
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
