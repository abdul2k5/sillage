# Collecting has stopped

The catalog stopped growing at 676 fragrances on 11 December 2026: it is big enough. What follows is the
plan as it stood, kept as a record of what was left out. Louis Vuitton, and the rest of Chanel and Dior, were
left out on purpose: their sites publish prose or key notes rather than pyramids, so they could not be
verified to the standard in `data/ADDING.md`.

---

# What's left to add

The catalog has 609 fragrances. Target is about 1,000, so **about 395 more**. Rules: `data/ADDING.md`.
Counts below are "have / target / still to add". Run
`node tools/catalog_tool.mjs list "<Brand>"` before starting a brand: it prints what is already in,
and the brand name spelling to reuse. Giorgio Armani and Emporio Armani count together.

Work a wave at a time, in order. Write each wave to its own batch file, validate it as you go, and
**do not run `add` or `merge`**: batches are merged centrally. When a wave's search budget runs out,
stop and report which brands are done. The next session keeps adding to the same wave file, unless it has been merged: if `validate` reports entries already in the catalog, start a new file with the next letter (W2b, W2c...).

## Wave 1 — designer gaps → `data/batches/W1b-designer-gaps.json`

The first pass (63 entries, `W1-designer-gaps.json`) is merged. **Start a new file, W1b**, so the
merged entries don't come back as duplicates. Still to add:

| Brand | Add | Tip |
|---|---|---|
| Chanel | **14** | Chanel prints prose, not pyramids: use Harrods or Selfridges, and check the key notes match |
| Dior | **7** | Harrods and Selfridges again; retailers often reuse the original's pyramid for flankers |
| Valentino | **3** | Valentino's own site |
| Prada | **2** | Prada's own site |

If Chanel or Dior keep failing the checks, stop after a few tries and move on to wave 2: a skipped
fragrance is fine, a wrong one is not.

## Wave 2 — more designer (91) → `data/batches/W2-designer.json`

| Brand | Have | Target | Add |
|---|---|---|---|
| Louis Vuitton | 0 | 15 | **15** |
| Bvlgari | 0 | 15 | **15** |
| Burberry | 0 | 12 | **12** |
| Hugo Boss | 1 | 10 | **9** |
| Montblanc | 1 | 8 | **7** |
| Mugler | 10 | 12 | **2** |
| Kenzo | 4 | 6 | **2** |
| Calvin Klein | 11 | 12 | **1** |
| Ralph Lauren | 9 | 10 | **1** |
| Davidoff | 5 | 6 | **1** |
| Maison Francis Kurkdjian | 12 | 15 | **3** |
| Parfums de Marly | 17 | 18 | **1** |
| Tom Ford | 29 | 30 | **1** |
| Le Labo | 9 | 12 | **3** |
| Memo Paris | 7 | 8 | **1** |
| Maison Alhambra | 23 | 25 | **2** |
| Afnan | 2 | 20 | **18** |

## Wave 3 — niche houses (90) → `data/batches/W3-niche.json`

| Brand | Have | Target | Add |
|---|---|---|---|
| Xerjoff | 2 | 20 | **18** |
| Amouage | 0 | 18 | **18** |
| Jo Malone | 0 | 15 | **15** |
| Kilian Paris | 1 | 15 | **14** |
| Nishane | 0 | 12 | **12** |
| Initio | 1 | 12 | **11** |
| Escentric Molecules | 0 | 3 | **3** |

## Wave 4 — niche and Middle Eastern (94) → `data/batches/W4-niche-middle-east.json`

| Brand | Have | Target | Add |
|---|---|---|---|
| French Avenue (or Fragrance World, as the bottle says) | 0 | 20 | **20** |
| Rasasi | 1 | 15 | **14** |
| Maison Margiela | 2 | 15 | **13** |
| Armaf | 12 | 25 | **13** |
| Swiss Arabian | 0 | 12 | **12** |
| Byredo | 1 | 12 | **11** |
| Roja | 0 | 10 | **10** |
| Ard Al Zaafaran | 0 | 8 | **8** |

## Wave 5 — the rest (94) → `data/batches/W5-rest.json`

| Brand | Have | Target | Add |
|---|---|---|---|
| Paris Corner | 0 | 10 | **10** |
| Diptyque | 0 | 10 | **10** |
| Kayali | 0 | 10 | **10** |
| Ariana Grande | 1 | 8 | **7** |
| Sol de Janeiro | 0 | 6 | **6** |
| Tiziana Terenzi | 0 | 6 | **6** |
| BDK Parfums | 0 | 6 | **6** |
| Al Rehab | 0 | 5 | **5** |
| Juliette Has a Gun | 0 | 5 | **5** |
| Maison Crivelli | 0 | 5 | **5** |
| Vilhelm Parfumerie | 0 | 5 | **5** |
| Billie Eilish | 0 | 4 | **4** |
| Goldfield & Banks | 0 | 4 | **4** |
| Any brand above whose target is still short | | | **the remainder** |

## What went wrong before, so you don't repeat it

- **Quote the pyramid verbatim.** A fetched page summary once returned Tobacco Vanille's notes on a
  Lost Cherry page. Ask for the notes quoted with the product name, and check the name matches.
- **Flankers are not the original.** Intense, Elixir, Parfum, Le Parfum, Absolu and Extrait all have
  their own pyramids, and shops often paste the wrong one.
- **Harrods and Selfridges** print full pyramids for Tom Ford, Guerlain and most niche houses, where
  the brand's own site gives only "key notes".
- **Conflicting sources:** prefer the brand's listing. If the brand gives key notes only, use a
  retailer pyramid that contains those key notes. If nothing fits, skip it and write down why.
- **Note spelling matters** for search: `oud` not agarwood, `cedar` not cedarwood, `cacao` not cocoa,
  `dried fruits` not dry fruits, `lychee` not litchi, `incense` for frankincense. The validator
  rejects the wrong spelling and names the right one.
- **Don't leave a note tier empty** unless the source has no pyramid at all; then put everything in
  `heart`, which is allowed.
