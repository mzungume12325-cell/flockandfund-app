import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

// Issue 1143: a locale sync pruned keys that src/ still uses, so pages printed raw
// keys like "mobile.install.desktopTitle". Every static Locale.label("x") key must
// resolve in the app's en.json or the apphelper's en.json.
const root = join(import.meta.dirname, "..", "..");

const walk = (dir: string, out: string[] = []) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
};

const has = (obj: any, key: string) => key.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), obj) !== undefined;

describe("locale keys", () => {
  it("every static Locale.label key exists in en.json", () => {
    const appEn = JSON.parse(readFileSync(join(root, "public/locales/en.json"), "utf8"));
    const helperEn = JSON.parse(readFileSync(join(root, "public/apphelper/locales/en.json"), "utf8"));
    const keys = new Set<string>();
    for (const file of walk(join(root, "src"))) {
      for (const m of readFileSync(file, "utf8").matchAll(/Locale\.label\(\s*"([^"]+)"\s*[,)]/g)) keys.add(m[1]);
    }
    const missing = [...keys].filter((k) => !has(appEn, k) && !has(helperEn, k)).sort();
    assert.deepEqual(missing, []);
  });
  // Wording added in English only showed up in English for Spanish, Portuguese and other members.
  // Every key in en.json must exist in every other language file, with the same placeholders.
  it("every language file has every en.json key, with the same placeholders", () => {
    const dir = join(root, "public/locales");
    const flat = (o: any, p = "", out: Record<string, string> = {}) => {
      for (const [k, v] of Object.entries(o)) {
        const key = p ? p + "." + k : k;
        if (v && typeof v === "object") flat(v, key, out); else out[key] = String(v);
      }
      return out;
    };
    const holes = (s: string) => (s.match(/\{\{[^}]*\}\}|\{[a-zA-Z0-9_]*\}/g) || []).sort().join(" ");
    const en = flat(JSON.parse(readFileSync(join(dir, "en.json"), "utf8")));
    const problems: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "en.json")) {
      const other = flat(JSON.parse(readFileSync(join(dir, file), "utf8")));
      for (const [key, text] of Object.entries(en)) {
        if (!(key in other)) problems.push(`${file}: missing ${key}`);
        else if (holes(other[key]) !== holes(text)) problems.push(`${file}: placeholders differ in ${key}`);
      }
    }
    assert.deepEqual(problems.slice(0, 50), []);
  });
});
