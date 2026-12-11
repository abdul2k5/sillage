// Maintains js/fragrance-data.js and data/sources.json. See data/ADDING.md.
//   node tools/catalog_tool.mjs check                  validate the catalog
//   node tools/catalog_tool.mjs list [brand]           list ids, optionally for one brand
//   node tools/catalog_tool.mjs validate <batch.json>  check a batch against the catalog; writes nothing
//   node tools/catalog_tool.mjs add <batch.json>       append one batch, then validate
//   node tools/catalog_tool.mjs merge                  append every batch in data/batches not merged yet
//   node tools/catalog_tool.mjs set <id> <field>=<json> [...] [--source <url>]
//                                                      change fields of one entry, then validate
//   node tools/catalog_tool.mjs remove <id> <reason>   take one entry out for good, then validate
//   node tools/catalog_tool.mjs format                 rewrite the data file in its standard form
// A batch is a JSON array of entries; each entry carries a "source" URL (where its notes
// were checked), which is moved into data/sources.json rather than shipped to the page.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataFile = path.join(root, "js", "fragrance-data.js");
const sourcesFile = path.join(root, "data", "sources.json");
// Entries taken out on purpose, with the reason. merge never adds these back.
const removedFile = path.join(root, "data", "removed.json");
const FIELDS = ["id", "brand", "name", "concentration", "gender", "family", "accords", "top", "heart", "base",
  "seasons", "occasions", "priceTier", "comparedTo"];
// Preferred note names, so search matches the same note across fragrances.
const NOTE_NAMES = {
  "agarwood": "oud", "agarwood (oud)": "oud", "oudh": "oud", "cedarwood": "cedar", "orange flower": "orange blossom",
  "litchi": "lychee", "mandarin orange": "mandarin", "tonka beans": "tonka bean", "tonka": "tonka bean",
  "frankincense": "incense", "patchouly": "patchouli", "lily-of-the-valley": "lily of the valley",
  "sandal": "sandalwood", "ambrox": "ambroxan", "pinkpepper": "pink pepper",
  "cocoa": "cacao", "dry fruits": "dried fruits", "black tobacco": "tobacco", "spices": "spicy notes",
  "fruity notes": "fruits", "agar wood": "oud", "damascena rose": "damask rose", "white musks": "white musk",
  "tonka beans": "tonka bean", "mandarin orange": "mandarin",
};
const CONCENTRATIONS = ["Eau de Cologne", "Eau de Toilette", "Eau de Toilette Intense", "Eau de Parfum", "Parfum", "Extrait de Parfum", "Elixir"];

async function load() {
  const { Catalog } = await import(pathToFileURL(path.join(root, "js", "catalog.js")).href + "?t=" + Date.now());
  return Catalog;
}

function format(list) {
  const lines = list.map((entry) => "  " + JSON.stringify(Object.fromEntries(FIELDS.map((key) => [key, entry[key]]))) + ",");
  return `// Sillage's fragrance list: one fragrance per line. Catalog re-exports it.
// Every entry's notes were checked against a brand or retailer listing: see data/sources.json.
// Edit with tools/catalog_tool.mjs, which keeps this format and validates every entry.

export const FRAGRANCES = [
${lines.join("\n")}
];
`;
}

function problems(Catalog, list, sources) {
  const found = [];
  const ids = new Set();
  const names = new Set();
  const lowerOnly = (values) => values.every((value) => typeof value === "string" && value === value.toLowerCase().trim() && value.length > 0);
  for (const entry of list) {
    const where = entry.id || JSON.stringify(entry).slice(0, 60);
    const bad = (message) => found.push(`${where}: ${message}`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.id || "")) bad("id must be lower-case words joined by hyphens");
    if (ids.has(entry.id)) bad("duplicate id");
    ids.add(entry.id);
    const key = `${entry.brand}|${entry.name}|${entry.concentration}`.toLowerCase();
    if (names.has(key)) bad("duplicate brand, name and concentration");
    names.add(key);
    for (const field of FIELDS) if (!(field in entry)) bad(`missing ${field}`);
    if (!entry.brand || !entry.name) bad("brand and name are required");
    if (!CONCENTRATIONS.includes(entry.concentration)) bad(`unknown concentration ${entry.concentration}`);
    if (!Catalog.GENDERS.includes(entry.gender)) bad(`unknown gender ${entry.gender}`);
    if (!Catalog.FAMILIES.includes(entry.family)) bad(`unknown family ${entry.family}`);
    if (!Array.isArray(entry.accords) || entry.accords.length < 3 || entry.accords.length > 5) bad("needs three to five accords");
    else if (new Set(entry.accords).size !== entry.accords.length) bad("repeated accord");
    for (const accord of entry.accords || []) if (!Catalog.ACCORDS.includes(accord)) bad(`unknown accord ${accord}`);
    for (const tier of ["top", "heart", "base"]) {
      if (!Array.isArray(entry[tier])) { bad(`${tier} must be a list`); continue; }
      if (!lowerOnly(entry[tier])) bad(`${tier} notes must be lower case`);
      if (new Set(entry[tier]).size !== entry[tier].length) bad(`repeated ${tier} note`);
    }
    if (new Set([...(entry.top || []), ...(entry.heart || []), ...(entry.base || [])]).size < 3) bad("needs at least three different notes");
    for (const note of [...(entry.top || []), ...(entry.heart || []), ...(entry.base || [])]) {
      if (typeof note !== "string") continue;
      for (const [wrong, right] of Object.entries(NOTE_NAMES)) {
        if (note === wrong || note.endsWith(` ${wrong}`) && wrong.includes(" ")) bad(`write "${right}" instead of "${note}" (data/ADDING.md)`);
      }
      if (/\b(accord|absolute|essence|oil|extract)\b/.test(note)) bad(`drop marketing words from "${note}" (data/ADDING.md)`);
    }
    if (!(entry.seasons || []).length || !(entry.seasons || []).every((s) => Catalog.SEASONS.includes(s))) bad("bad seasons");
    if (!(entry.occasions || []).length || !(entry.occasions || []).every((o) => Catalog.OCCASIONS.includes(o))) bad("bad occasions");
    if (![1, 2, 3, 4].includes(entry.priceTier)) bad("priceTier must be 1 to 4");
    if (!(entry.id in sources)) bad("no entry in data/sources.json");
  }
  for (const entry of list) {
    if (entry.comparedTo !== null && !ids.has(entry.comparedTo)) found.push(`${entry.id}: comparedTo ${entry.comparedTo} is not in the catalog`);
    if (entry.comparedTo === entry.id) found.push(`${entry.id}: compared to itself`);
  }
  for (const id of Object.keys(Catalog.ALIASES)) if (!ids.has(id)) found.push(`ALIASES lists ${id}, which is not in the catalog`);
  const brands = new Set(list.map((e) => e.brand));
  for (const brand of Object.keys(Catalog.BRAND_ALIASES)) if (!brands.has(brand)) found.push(`BRAND_ALIASES lists ${brand}, which has no fragrance`);
  for (const id of Object.keys(sources)) if (!ids.has(id)) found.push(`sources.json lists ${id}, which is not in the catalog`);
  return found;
}

const [command, ...rest] = process.argv.slice(2);
const Catalog = await load();
const sources = JSON.parse(readFileSync(sourcesFile, "utf8"));
let removed = {};
try {
  removed = JSON.parse(readFileSync(removedFile, "utf8"));
} catch {
  // No entries removed yet.
}
let list = Catalog.FRAGRANCES.slice();

function readBatch(file) {
  let batch;
  try {
    batch = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`${file}: not valid JSON (${error.message})`);
    process.exit(1);
  }
  if (!Array.isArray(batch)) {
    console.error(`${file}: must be a JSON array of entries`);
    process.exit(1);
  }
  return batch;
}

function append(batch, file, skipExisting) {
  const present = new Set(list.map((entry) => entry.id));
  let added = 0;
  for (const entry of batch) {
    if (skipExisting && (present.has(entry.id) || entry.id in removed)) {
      continue;
    }
    if (!/^https:\/\//.test(entry.source || "")) {
      console.error(`${file}: ${entry.id}: needs a source URL starting with https://`);
      process.exit(1);
    }
    const extra = Object.keys(entry).filter((key) => key !== "source" && !FIELDS.includes(key));
    if (extra.length) {
      console.error(`${file}: ${entry.id}: unknown field(s) ${extra.join(", ")}`);
      process.exit(1);
    }
    sources[entry.id] = entry.source;
    list.push(entry);
    present.add(entry.id);
    added += 1;
  }
  return added;
}

let write = false;
if (command === "list") {
  const brand = rest.join(" ").toLowerCase();
  for (const entry of list.filter((e) => !brand || e.brand.toLowerCase() === brand)) {
    console.log(`${entry.id}\t${entry.brand} ${entry.name} (${entry.concentration})`);
  }
  process.exit(0);
} else if (command === "validate" || command === "add") {
  if (!rest.length) {
    console.error(`usage: catalog_tool.mjs ${command} <batch.json> [more.json ...]`);
    process.exit(2);
  }
  let added = 0;
  for (const file of rest) {
    added += append(readBatch(file), file, false);
  }
  console.log(`${added} entr${added === 1 ? "y" : "ies"} in ${rest.length} batch file(s).`);
  write = command === "add";
} else if (command === "merge") {
  const dir = path.join(root, "data", "batches");
  let added = 0;
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json")).sort()) {
    const n = append(readBatch(path.join(dir, name)), name, true);
    if (n) {
      console.log(`${name}: ${n} new`);
    }
    added += n;
  }
  console.log(`${added} new entries from data/batches.`);
  write = true;
} else if (command === "set") {
  const [id, ...changes] = rest;
  const entry = list.find((e) => e.id === id);
  if (!entry) {
    console.error(`${id}: not in the catalog`);
    process.exit(1);
  }
  const updated = { ...entry };
  for (let i = 0; i < changes.length; i += 1) {
    if (changes[i] === "--source") {
      const url = changes[++i];
      if (!/^https:\/\//.test(url || "")) {
        console.error("--source needs a URL starting with https://");
        process.exit(1);
      }
      sources[id] = url;
      continue;
    }
    const at = changes[i].indexOf("=");
    const field = changes[i].slice(0, at);
    if (at < 1 || !FIELDS.includes(field) || field === "id") {
      console.error(`${changes[i]}: write <field>=<json>, where field is one of ${FIELDS.slice(1).join(", ")}`);
      process.exit(1);
    }
    try {
      updated[field] = JSON.parse(changes[i].slice(at + 1));
    } catch (error) {
      console.error(`${field}: not valid JSON (${error.message})`);
      process.exit(1);
    }
  }
  list = list.map((e) => (e.id === id ? updated : e));
  write = true;
} else if (command === "remove") {
  const [id, ...why] = rest;
  if (!why.length) {
    console.error("usage: catalog_tool.mjs remove <id> <reason>  (the reason is kept in data/removed.json)");
    process.exit(2);
  }
  if (!list.some((e) => e.id === id)) {
    console.error(`${id}: not in the catalog`);
    process.exit(1);
  }
  const linked = list.filter((e) => e.comparedTo === id).map((e) => e.id);
  if (linked.length) {
    console.error(`${id} is "often compared to" by ${linked.join(", ")}: set their comparedTo to null first.`);
    process.exit(1);
  }
  list = list.filter((e) => e.id !== id);
  delete sources[id];
  removed[id] = why.join(" ");
  write = true;
} else if (command === "format") {
  write = true;
} else if (command !== "check") {
  console.error("usage: catalog_tool.mjs check | list [brand] | validate <batch.json> | add <batch.json> | merge"
    + " | set <id> <field>=<json> ... [--source <url>] | remove <id> | format");
  process.exit(2);
}
const found = problems(Catalog, list, sources);
if (found.length) {
  console.error(found.join("\n"));
  console.error(`${found.length} problem(s); nothing written.`);
  process.exit(1);
}
if (write) {
  writeFileSync(dataFile, format(list));
  writeFileSync(sourcesFile, JSON.stringify(Object.fromEntries(list.map((e) => [e.id, sources[e.id]])), null, 2) + "\n");
  if (Object.keys(removed).length) {
    writeFileSync(removedFile, JSON.stringify(removed, null, 2) + "\n");
  }
}
console.log(`OK: ${list.length} fragrances, ${new Set(list.map((e) => e.brand)).size} brands${write ? "" : " (nothing written)"}.`);
