# Sillage

A fragrance finder website with an in-page AI assistant (open agentic website spec). Static files:
`index.html`, `styles.css`, `js/` (catalog, finder, page), `site-actions.js` (the assistant's page
actions), `bridge/` (read actions other sites can call), `runtime/` (copied unchanged: do not edit).

- Run locally: `node tools/serve_site.mjs . --port 8080`, then open http://localhost:8080.
- Tests: `node --test "tests/*.test.mjs"`. Keep them passing.
- After editing `sillage_advisor.hocon` or `agent-manifest.json`, rebuild the assistant with the
  agentify-website `build_network.mjs` script (see README.md).

## The catalog

- The fragrance list is `js/fragrance-data.js`, one fragrance per line, with its source URLs in
  `data/sources.json`. Never edit either by hand: use `node tools/catalog_tool.mjs`. To fix one entry,
  `set <id> <field>=<json> ...` (add `--source <url>` only when the notes come from a new page);
  to take one out, `remove <id> <reason>` (merge then never adds it back). Both validate the whole catalog before writing anything.
- Every fragrance must be verified against a real listing. Rules and format: `data/ADDING.md`.
- Collecting has stopped at about 680 fragrances: the catalog is big enough. `data/REMAINING.md`
  records what was left out and why. Add a fragrance only when asked, with the same rules.
