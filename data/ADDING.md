# Adding fragrances to Sillage

Sillage is growing from 64 to about 1,000 fragrances. Every entry must be **verified**: its notes
come from a real listing you looked at, never from memory. Read all of this before writing a batch.

## Workflow

1. Take your group from `data/GROUPS.md`. Only add brands in your group; other groups own the rest.
2. For each brand, pick its best-known fragrances that are **not already in the catalog**
   (`node tools/catalog_tool.mjs list "<Brand>"` prints what is there). Popular, currently sold
   fragrances first; flankers are fine once the main lines are covered.
3. For each fragrance, search for its note pyramid and read a listing (see "Sources").
4. Write the entries into your batch file, `data/batches/<group-letter>-<short-name>.json`
   (for example `data/batches/C-dior-chanel.json`): a JSON array of entries, format below.
   Save it every 10 or so entries so nothing is lost.
5. Validate as you go: `node tools/catalog_tool.mjs validate data/batches/<file>.json`.
   It checks your batch against the catalog without changing anything. Fix every problem it reports.
6. Do **not** run `add` or `merge`, and do not edit `js/fragrance-data.js` or `data/sources.json`.
   Batches are merged once, at the end, so two people never edit the catalog at the same time.
7. If you cannot verify a fragrance, leave it out and list it in `data/batches/<group>-skipped.txt`
   with one line saying why. A missing fragrance is fine; a wrong one is not.

## Sources

- Best: the brand's own site. Next: a major retailer that prints the pyramid (Sephora, Nordstrom,
  Macy's, Dillard's, Harrods, Selfridges, John Lewis, Notino, Lookfantastic, Douglas, perfume.com,
  FragranceNet, FragranceX), or Parfumo/Scento pages marked as published by the brand.
- Never: forums, Reddit, Craigslist, TikTok/Lemon8 posts, AI-written blogs, marketplace sellers.
- When sources disagree, use the brand's listing. If the brand only gives three "key notes", use a
  full pyramid from a major retailer **that contains those key notes**.
- Watch for mix-ups: flankers (Intense, Elixir, Parfum, Absolu, Rouge…) have different notes from
  the original, and shops sometimes paste the wrong one. Check the name on the page matches exactly.
- Put the exact URL you used in `"source"`. It must start with `https://`.

## Entry format

One object per fragrance, all fields required:

```json
{"id":"lattafa-nebras","brand":"Lattafa","name":"Nebras","concentration":"Eau de Parfum","gender":"unisex",
 "family":"Gourmand","accords":["vanilla","sweet","gourmand","fruity","amber"],
 "top":["red berries","mandarin"],"heart":["vanilla","cacao","rose"],"base":["tonka bean","amber","musk","sugar"],
 "seasons":["autumn","winter"],"occasions":["evening","date"],"priceTier":1,"comparedTo":null,
 "source":"https://lattafa.com/product/nebras/"}
```

(This one is already in the catalog; it shows the format.)

- **id**: lower-case words joined by hyphens: brand short form + name + concentration when the
  brand sells the same name in several concentrations, e.g. `chanel-bleu-de-chanel-parfum`.
  Brand short forms already in use: `dior`, `chanel`, `creed`, `ysl`, `armani` (Giorgio and Emporio),
  `versace`, `paco-rabanne`, `jpg`, `tom-ford`, `mfk`, `pdm`, `initio`, `prada`, `dg`, `hugo-boss`,
  `joop`, `montblanc`, `azzaro`, `hermes`, `kilian`, `byredo`, `le-labo`, `margiela`, `xerjoff`,
  `lancome`, `ariana-grande`, `viktor-rolf`, `carolina-herrera`, `lattafa`, `afnan`, `armaf`,
  `rasasi`, `al-haramain`. New brands: the brand name in this form, e.g. `guerlain`, `maison-alhambra`.
- **brand**: exactly as already used in the catalog for existing brands (`Paco Rabanne`, `Kilian Paris`,
  `Viktor&Rolf`, `Hermès`, `Lancôme`, `Yves Saint Laurent`, `Dolce & Gabbana`, `Giorgio Armani`,
  `Emporio Armani`). New brands: the brand's own spelling. Lattafa Pride lines use brand `Lattafa`.
- **name**: the fragrance name without the brand and without the concentration, unless the
  concentration is part of the name the brand uses (`Sauvage Elixir`, `Le Male Le Parfum`).
- **concentration**: one of `Eau de Cologne`, `Eau de Toilette`, `Eau de Toilette Intense`,
  `Eau de Parfum`, `Parfum`, `Extrait de Parfum`, `Elixir`.
- **gender**: how the brand markets it: `masculine`, `feminine` or `unisex`.
- **family**: exactly one of `Fresh`, `Citrus`, `Aromatic`, `Woody`, `Amber`, `Gourmand`, `Leather`,
  `Floral`, `Fruity`, `Oud`: the fragrance's dominant character.
- **accords**: three to five of `citrus`, `fresh`, `aquatic`, `green`, `aromatic`, `spicy`, `woody`,
  `amber`, `vanilla`, `sweet`, `gourmand`, `fruity`, `floral`, `powdery`, `musky`, `leather`, `smoky`,
  `tobacco`, `oud`, `earthy`, strongest first. They must follow from the notes.
- **top / heart / base**: the listing's pyramid, lower case, one note per string, in the listing's
  order. If the listing has no pyramid (a flat list), put every note in `heart` only if you truly
  cannot place them; prefer a source with a pyramid. Use these names so search matches across
  fragrances: `oud` (not agarwood), `cedar` (not cedarwood), `orange blossom` (not orange flower),
  `lychee` (not litchi), `tonka bean`, `patchouli`, `sandalwood`, `ambroxan`, `pink pepper`,
  `black pepper`, `lily of the valley`, `mandarin` (not mandarin orange), `incense` for frankincense
  (keep `olibanum` only if the brand says olibanum), `white musk` and `musk` as written. Drop
  marketing words ("Calabrian", "Madagascan", "accord", "absolute", "essence", "oil"): write
  `bergamot`, not `calabrian bergamot accord`. Keep real distinctions: `pink pepper` ≠ `black pepper`,
  `turkish rose` is fine.
- **seasons**: one to three of `spring`, `summer`, `autumn`, `winter`. Fresh, citrus, aquatic, green:
  spring/summer. Light florals and fruity: spring/summer (autumn if warm base). Amber, gourmand,
  oud, tobacco, leather, heavy spice: autumn/winter. Versatile woody-aromatics: three seasons.
- **occasions**: one to three of `daily`, `office`, `evening`, `date`, `special`. Light and clean:
  daily/office. Sweet, sensual, heavy: evening/date. Very rich or formal statement scents: special.
- **priceTier**: US retail for a standard full bottle (around 100 ml for designer and Middle
  Eastern, 50–100 ml for niche) at the brand or a major retailer, not discounters:
  `1` under $50, `2` $50–99, `3` $100–199, `4` $200 or more. If you cannot find a price, use what
  the brand's line usually costs and say so in your final report.
- **comparedTo**: an id of a fragrance this one is widely known to be compared with (typically a
  clone and its inspiration), or `null`. It must be an id already in the catalog or in **your own**
  batch. Use it only when several reputable sources call one an alternative to the other; never
  guess. It is shown as "often compared to", never as "smells the same".
- **source**: the URL you read the notes from.

## Quality bar

- No duplicates: check `list` for the brand first, and never add the same fragrance twice in a
  different concentration unless the brand sells both and they have different pyramids.
- Discontinued is fine if it is still widely sold; skip anything you only find on resale sites.
- Do not invent a concentration: read it from the listing.
- When finished, report: how many you added, the file name, anything you skipped and why, and any
  price tier you had to estimate.
