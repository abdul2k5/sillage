// Registers Sillage's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
// Every action wraps a method on App.page, the page object the page's own controls use,
// so the assistant and the page follow one set of rules. Import the page script by the
// same URL the page loads it from, so both share one page object.
import { App } from "./js/app.js";
import { ActionSchemas } from "./js/action-schemas.js";

/**
 * Registers Sillage's actions on the page.
 *
 * Five reads change nothing. One write, update_shortlist, changes the visitor's
 * shortlist, which they can undo on the page. Nothing here buys, books or sends anything,
 * so no action is irreversible.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({ ...ActionSchemas.readState(), execute: SiteActions.readState });
    actions.register({ ...ActionSchemas.search(), execute: SiteActions.search });
    actions.register({ ...ActionSchemas.details(), execute: SiteActions.details });
    actions.register({ ...ActionSchemas.similar(), execute: SiteActions.similar });
    actions.register({ ...ActionSchemas.compare(), execute: SiteActions.compare });
    actions.register({ ...ActionSchemas.shortlist(), execute: SiteActions.updateShortlist });
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The shortlist and the catalog overview, as plain JSON.
   */
  static readState() {
    return App.page.getState();
  }

  /**
   * Search through the page object.
   *
   * :param args: The validated arguments.
   * :return: The results, or a refusal.
   */
  static search(args) {
    return App.page.search(args);
  }

  /**
   * Read one fragrance's details through the page object.
   *
   * :param args: The validated arguments.
   * :return: The details, or a refusal.
   */
  static details(args) {
    return App.page.details(args);
  }

  /**
   * Find similar fragrances through the page object.
   *
   * :param args: The validated arguments.
   * :return: The matches, or a refusal.
   */
  static similar(args) {
    return App.page.findSimilar(args);
  }

  /**
   * Compare fragrances through the page object.
   *
   * :param args: The validated arguments.
   * :return: The comparison, or a refusal.
   */
  static compare(args) {
    return App.page.compare(args);
  }

  /**
   * Change the shortlist through the page object.
   *
   * :param args: The validated arguments.
   * :return: The new shortlist, or a refusal.
   */
  static updateShortlist(args) {
    return App.page.updateShortlist(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
