import { join } from "node:path";
import { Glob } from "bun";

const LOCALE_DIR = "src/lib/i18n/locales/en-US";
const SRC_DIR = "src";
const WRITE = process.argv.includes("--write");
const PROTECTED_NAMESPACES = ["api", "notifications", "cosmetics"];
const PROTECTED_PREFIXES = [
  "feed:lists.",
  "library:genresList.",
  "library:seasons.",
  "medals:",
  "missions:",
  "xp:reasons.",
  "xp:coinReasons.",
];
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

type Json = { [key: string]: Json | string | number | boolean | null | Json[] };

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readSources = async () => {
  const chunks: string[] = [];
  for await (const file of new Glob("**/*.{ts,tsx}").scan(SRC_DIR)) {
    if (file.includes("i18n/locales") || file.endsWith("routeTree.gen.ts")) continue;
    chunks.push(await Bun.file(join(SRC_DIR, file)).text());
  }
  return chunks.join("\n");
};

const source = await readSources();
const literals = new Set<string>();
const prefixes = new Set<string>();

for (const match of source.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
  const text = match[2];
  if (match[1] === "`" && text.includes("${")) prefixes.add(text.slice(0, text.indexOf("${")));
  else literals.add(text);
}
for (const match of source.matchAll(/(["'])((?:\\.|(?!\1)[^\\\n])*)\1/g)) literals.add(match[2]);
for (const match of source.matchAll(/`([^`$\n]*)\$\{/g)) prefixes.add(match[1]);
for (const match of source.matchAll(/`([^`$\n]*)`/g)) literals.add(match[1]);

const isUsed = (namespace: string, key: string) => {
  const full = `${namespace}:${key}`;
  const base = full.replace(PLURAL_SUFFIX, "");
  if (PROTECTED_NAMESPACES.includes(namespace) || PROTECTED_PREFIXES.some((prefix) => full.startsWith(prefix)))
    return true;
  if (literals.has(full) || literals.has(base)) return true;
  if ([...prefixes].some((prefix) => prefix.length > namespace.length + 1 && full.startsWith(prefix))) return true;
  const segments = key.replace(PLURAL_SUFFIX, "");
  return (
    [...literals].some((text) => text === segments || text.startsWith(`${segments}.`)) ||
    source.includes(`"${segments}"`)
  );
};

const prune = (node: Json, namespace: string, prefix = ""): number => {
  let removed = 0;
  for (const [key, value] of Object.entries(node)) {
    const path = `${prefix}${key}`;
    if (isObject(value)) {
      removed += prune(value, namespace, `${path}.`);
      if (Object.keys(value).length === 0) delete node[key];
    } else if (!isUsed(namespace, path)) {
      console.log(`${namespace}:${path}`);
      delete node[key];
      removed++;
    }
  }
  return removed;
};

let total = 0;
for await (const file of new Glob("*.json").scan(LOCALE_DIR)) {
  const path = join(LOCALE_DIR, file);
  const raw = await Bun.file(path).text();
  const data = JSON.parse(raw) as Json;
  const removed = prune(data, file.replace(".json", ""));
  total += removed;
  if (WRITE && removed) await Bun.write(path, `${JSON.stringify(data, null, 2)}\n`);
}

console.log(`\n${total} unused key(s) ${WRITE ? "removed" : "found (dry run, pass --write to remove)"}`);
