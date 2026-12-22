// For unit tests of app files that import others: Node alone knows neither "@/…", imports without an extension, nor the
// apphelper package's browser build. Import this first, then load the app file with `await import(...)`.
import fs from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const src = new URL("../../src/", import.meta.url);
const apphelper = new URL("./apphelperStub.mjs", import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@churchapps/apphelper") return { url: apphelper, shortCircuit: true };
    const isAlias = specifier.startsWith("@/");
    if (isAlias || (specifier.startsWith(".") && context.parentURL?.startsWith(src.href))) {
      const target = fileURLToPath(isAlias ? new URL(encodeURI(specifier.slice(2)), src) : new URL(encodeURI(specifier), context.parentURL));
      const found = ["", ".ts", ".tsx", "/index.ts"].map((ext) => target + ext).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
      if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
    }
    return next(specifier, context);
  }
});
