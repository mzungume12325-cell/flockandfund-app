// Flock & Fund: until the translations finish loading in the browser, Locale.label() returned the raw key (for example
// "header.openNav"), which flashed on screen and was read out by screen readers. Locale falls back to its own small
// English list when i18n is not ready; this adds the app's whole English file to that list, so the first paint already
// has words. A member using another language sees English for that moment, then their own language.
import { Locale } from "@churchapps/apphelper";
import en from "../../public/locales/en.json";

type Tree = { [key: string]: string | Tree };

const merge = (base: Tree, extra: Tree): Tree => {
  const out: Tree = { ...base };
  for (const [k, v] of Object.entries(extra)) {
    const b = out[k];
    out[k] = v && typeof v === "object" && b && typeof b === "object" ? merge(b as Tree, v as Tree) : v;
  }
  return out;
};

let done = false;
export const addEnglishFallbacks = () => {
  if (done) return;
  done = true;
  const holder = Locale as unknown as { englishFallbacks?: Tree };
  holder.englishFallbacks = merge(holder.englishFallbacks || {}, en as unknown as Tree);
};
