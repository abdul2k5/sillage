# Third-party code

These parts of Sillage come from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web)
and are used under the Apache License 2.0. A copy of that license is in `runtime/LICENSE.txt`.

| Path | What it is | Changes |
| --- | --- | --- |
| `runtime/` | The browser runtime from the `agentify-website` skill | None |
| `bridge/action-bridge.html`, `bridge/agent-manifest.json`, `agent-mcp.json`, `.well-known/` | Written by the skill's `build_network.mjs` | None (generated) |
| `chat-follow.js` | From the Little Oven Pizza example | None |
| `tools/serve_site.mjs` | The skill's local server, `scripts/serve_site.mjs` | None |
| `site.js` | From the skill's `templates/site.js`, via the pizza example | Greeting, no dialogs, no page import |
| `tests/stub_*.mjs`, `tests/scripted_model.mjs` | Test stand-ins from the skill's `templates/tests/` | None |
| The assistant section of `styles.css` (marked in the file) | From the pizza example's stylesheet | Colors and fonts |
| `sillage_advisor.hocon` | Built from the skill's `templates/network.hocon` | Sillage's instructions and rules |

Brand and fragrance names in `js/catalog.js` belong to their owners. Sillage is an independent
project and is not affiliated with any brand.
