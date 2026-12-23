import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MetaHelper } from "../../src/helpers/MetaHelper.ts";
import type { AppearanceInterface } from "@churchapps/apphelper";

const small = "https://content.churchapps.org/c1/settings/favicon_16x16.png";
const large = "https://content.churchapps.org/c1/settings/favicon_400x400.png";

const images = (meta: { openGraph?: unknown }) => (meta.openGraph as { images?: unknown }).images;

describe("MetaHelper share picture", () => {
  it("has none when the church has none, instead of another organisation's logo", () => {
    assert.equal(images(MetaHelper.getMetaData("Grace", undefined, undefined, {} as AppearanceInterface)), undefined);
  });

  it("gives a size only for the church's own picture, which is cropped on upload", () => {
    const appearance = { ogImage: "https://example.org/og.png" } as AppearanceInterface;
    assert.deepEqual(images(MetaHelper.getMetaData("Grace", undefined, undefined, appearance)), [{ url: "https://example.org/og.png", width: 1200, height: 630 }]);
    assert.deepEqual(images(MetaHelper.getMetaData("Grace", undefined, undefined, appearance, "https://example.org/event.jpg")), [{ url: "https://example.org/event.jpg" }]);
  });
});

describe("MetaHelper favicon", () => {
  it("uses the 400x400 favicon for the tab when the 16x16 copy is missing", () => {
    const meta = MetaHelper.getMetaData("Grace", undefined, undefined, { favicon_400x400: large } as AppearanceInterface);
    assert.deepEqual(meta.icons, { icon: large, shortcut: large, apple: large });
  });

  it("keeps the 16x16 for the tab and the 400x400 for apple when both exist", () => {
    const meta = MetaHelper.getMetaData("Grace", undefined, undefined, { favicon_16x16: small, favicon_400x400: large } as AppearanceInterface);
    assert.deepEqual(meta.icons, { icon: small, shortcut: small, apple: large });
  });

  it("sets no icons when no favicon is saved", () => {
    const meta = MetaHelper.getMetaData("Grace", undefined, undefined, {} as AppearanceInterface);
    assert.equal(meta.icons, undefined);
  });
});
