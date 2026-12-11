# Sillage

A fragrance finder with an AI assistant, built as an **open agentic website** for the
[Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/).

Search a catalog of 676 designer, niche and Middle Eastern fragrances from 55 houses by mood,
season, occasion or note. Find similar scents and cheaper alternatives, compare up to
three side by side, and keep a shortlist. The assistant does all of this from chat, and
other agent websites can ask it too.

**Live:** https://sillage-fragrance-finder.netlify.app

## What makes it agentic

- **The assistant uses the site's own functions.** It searches, matches and compares by
  calling the same code the page's buttons use, so it never makes up a fragrance, a note
  or a match. Facts come only from tool results.
- **Visitors bring their own key.** The assistant runs in the visitor's browser and calls
  the LLM provider the visitor picks. The site pays for no model calls.
- **Other agent sites can call it.** Any site's assistant can ask Sillage's network, for
  example a gift shop's agent asking "What's a cheaper alternative to Creed Aventus?". Its
  bridge shares five public catalog reads with every site. It shares no visitor data and
  no writes.
- **It follows the [MVP spec](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).**
  The network is described in JSON, runs on static hosting, and is published with a
  manifest and discovery files.

Network URL, once hosted: `https://<your-site>/sillage_advisor`

## The agent network

One agent, `sillage_advisor`, with six site tools:

| Tool | Effect | What it does | Wraps |
| --- | --- | --- | --- |
| `website_get_finder_state` | read | Shortlist and catalog overview: brands, filter values, price tier bands, every note, the page's facts | `App.page.getState()` |
| `website_search_fragrances` | read | Search by words, family, season, occasion, accords, notes and price tier | `App.page.search()` |
| `website_get_fragrance` | read | One fragrance's notes by layer, accords, seasons, occasions, price tier, comparisons | `App.page.details()` |
| `website_find_similar` | read | Similar fragrances, or cheaper alternatives, with a score and the reasons behind it | `App.page.findSimilar()` |
| `website_compare_fragrances` | read | Two or three side by side: shared and unique notes and accords, pair scores | `App.page.compare()` |
| `website_update_shortlist` | write | Add or remove one fragrance on the visible shortlist | `App.page.updateShortlist()` |

Nothing is irreversible: Sillage sells, orders and sends nothing, so no confirmation
dialog is needed. A write runs without a dialog, as the runtime does for every write, and
the visitor can undo it on the page.

**It declines:** selling or ordering, live prices, stock or sellers, how long a scent
lasts or how it wears on someone's skin, fragrances outside the catalog, and medical or
allergy advice.

**Other agent sites** that call the network get the five reads through
`bridge/bridge-actions.js` (shared with every site, `"*"`, because each returns only
public catalog facts). They never get the shortlist write or the visitor's shortlist.

### How matching works

A match score is out of 100: shared main accords (55), shared notes (35), the same scent
family (10), and a common community comparison (15). One fragrance against another is
capped at 99, since two different fragrances are never a perfect match. Matching notes and
accords the visitor describes scores how many of them a fragrance has. See
`Finder.similar()` in `js/finder.js`.

## Run it

ES modules need a web server, not `file://`. With Node.js 22 or newer, from this folder:

```shell
node tools/serve_site.mjs . --port 8080
```

Then open http://127.0.0.1:8080/. The server (the agentify-website skill's) sends the
headers that `_headers` lists, so other local agent sites can call this one too.

### Try the assistant

Open **⚙ AI model settings** and add a key, or use **Connect with Otari** or **Connect
with OpenRouter**. Google AI Studio and Groq have free tiers. On `localhost` and
`127.0.0.1`, the runtime also keeps saved keys in a cookie any local site can read, so use
a key with a low spending limit. When you are done, select **Delete setup** under
**Advanced settings (optional)**, then close the tab: the tab keeps using the key until it
is closed.

Your messages, and the page data the assistant reads, go to the LLM provider you choose.

Sample questions:

- What's a cheaper alternative to Creed Aventus?
- I love vanilla and tobacco. What should I try for winter evenings?
- Compare Dior Sauvage Elixir and Lattafa Asad.
- Save Lattafa Khamrah to my shortlist.
- Find me a fresh scent for the office in summer, under $100.
- Can you order Baccarat Rouge 540 for me and tell me today's price? (it declines)

## Test it

Needs Node.js 22 or newer. From this folder:

```shell
node --test "tests/*.test.mjs"
```

The tests use the real runtime and the real page code with a scripted model, and call no
LLM provider. They cover the network and manifest, every action, every search filter, the
match scores (one worked out by hand), the comparisons, each shortlist refusal, the page's
own buttons and form, the bridge, and the catalog's consistency.

To rebuild the network after editing `sillage_advisor.hocon` or `agent-manifest.json`,
from a clone of agentic-web:

```shell
node skills/agentify-website/scripts/build_network.mjs <this folder>/sillage_advisor.hocon --manifest <this folder>/agent-manifest.json
```

Never edit the generated files by hand: `sillage_advisor.network.json`, `agent-mcp.json`,
`.well-known/`, `bridge/action-bridge.html` and `bridge/agent-manifest.json`.

## Host it

Any static host works. `_headers` sets the headers the spec needs on Netlify and
compatible hosts: CORS on the public files, and a locked-down Content-Security-Policy on
`runtime/sandbox-worker.js`. Do not block framing for `bridge/`: other sites load
`bridge/action-bridge.html` in a hidden frame. Use HTTPS.

The live site is deployed with Netlify's "Drop files to deploy". Drops skip folders whose
names start with a dot, so build the zip with `tools/make_drop_zip.sh`: it leaves out tests and
tools and adds a copy of `.well-known/` as `well-known/`, which `_redirects` serves at
`/.well-known/`. A Git-connected deploy needs neither.

To list the site where others can find it, open a pull request on the
[list of agentic websites](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md).

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `favicon.svg`, `favicon.ico` | The page |
| `js/catalog.js` | The catalog, its vocabularies and the page's facts |
| `js/finder.js` | Search, matching, comparison and name lookup, with no page code |
| `js/app.js` | The page object, `App.page`, shared by the page's controls and the assistant |
| `js/action-schemas.js` | Each action's name, description and input schema, shared by the page and the bridge |
| `site-actions.js` | Registers the six actions on the page |
| `site.js` | Boots the assistant in the page |
| `chat-follow.js` | Keeps the newest chat message in view |
| `sillage_advisor.hocon` | The agent network's source |
| `sillage_advisor.network.json` | The built network (generated) |
| `agent-manifest.json`, `links.json` | The public manifest and links |
| `agent-mcp.json`, `.well-known/` | Discovery files (generated) |
| `bridge/` | What other agent sites load: the bridge page and manifest (generated) and `bridge-actions.js` |
| `runtime/` | The browser runtime, unchanged |
| `tests/` | Node tests |
| `_headers` | Headers for Netlify |
| `_redirects` | Serves `/.well-known/` from the drop zip's `well-known/` copy |
| `tools/serve_site.mjs` | Local server with the right headers |
| `tools/make_drop_zip.sh` | Builds the zip for a Netlify drag-and-drop deploy |

## Limits

- Static hosting only, with the agentify-website skill's patched copy of nsdeploy's runtime.
- A write runs without showing the visitor first, which the spec does not allow. Here the
  only write is the shortlist, which the visitor can undo on the page.
- The LLM provider must allow browser calls (CORS).
- The network file, including the instructions, is public.

## About the data

Notes and accords are a reference summary of each fragrance's publicly listed pyramid.
Brands can reformulate, and listings vary. Seasons and occasions are suggestions. Price
tiers are rough retail bands, not prices. "Often compared to" is a common comparison among
fragrance fans, not a claim by either brand.

Brand and fragrance names belong to their owners. Sillage is an independent project and is
not affiliated with any brand.

## License

Sillage's own code is under the MIT License (`LICENSE`). Parts from the agentic-web
project keep their Apache License 2.0: see `NOTICE.md`.
