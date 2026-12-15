import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageLayout, Theme } from "@/components";
import { ConfigHelper, EnvironmentHelper, PageInterface } from "@/helpers";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { buildCornerstonePreview, cornerstonePages, cornerstonePreviewQuery, cornerstonePreviewUrl, cornerstoneTheme, CsChurchFacts } from "@/templates/cornerstone";
import { CornerstonePreviewBar } from "./CornerstonePreviewBar";

// Flock & Fund: the Cornerstone template shown with this church's name before anything is saved (Figma 172:1130).
// Nothing here reads or writes the church's own pages; the staff app's "Use this template" makes them.

type Params = Promise<{ sdSlug: string; page?: string[] }>;
type Search = Promise<{ frame?: string; facebook?: string; youtube?: string }>;

export const metadata: Metadata = { title: "Website preview · Cornerstone", robots: { index: false, follow: false } };

const churchFacts = (church: ConfigurationInterface["church"]): CsChurchFacts => {
  const place = [church?.city, [church?.state, church?.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return { churchName: church?.name, city: church?.city, address: [church?.address1, place].filter(Boolean).join(", ") || undefined };
};

export default async function CornerstonePreviewPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  await EnvironmentHelper.initServerSide();
  const { sdSlug, page } = await params;
  const { frame, facebook, youtube } = await searchParams;
  if ((page?.length || 0) > 1) notFound();
  const config: ConfigurationInterface = await ConfigHelper.load(sdSlug, "website");
  const facts: CsChurchFacts = { ...churchFacts(config.church), facebook, youtube };
  const query = cornerstonePreviewQuery(facts);
  const preview = buildCornerstonePreview(page?.[0], facts);
  if (!preview) notFound();

  const previewConfig: ConfigurationInterface = {
    ...config,
    navLinks: preview.nav as unknown as ConfigurationInterface["navLinks"],
    globalStyles: { ...(config.globalStyles || {}), palette: JSON.stringify(cornerstoneTheme.palette), fonts: JSON.stringify(cornerstoneTheme.fonts), customCss: "", customJS: "" }
  };
  const pageData = { id: "ffc-preview-" + preview.key, title: preview.title, url: preview.url, layout: "headerFooter", sections: preview.sections } as unknown as PageInterface;
  const inFrame = frame === "1";

  return (
    <>
      <Theme config={previewConfig} />
      {!inFrame && (
        <CornerstonePreviewBar
          current={preview.key}
          pages={cornerstonePages.map(p => ({ key: p.key, label: p.nav, href: cornerstonePreviewUrl(p.url) + query }))}
          query={query}
          adminRoot={EnvironmentHelper.Common.B1AdminRoot || ""}
        />
      )}
      <div className={inFrame ? "ffc-preview-frame" : "ffc-preview-site"} data-testid="cornerstone-preview">
        <PageLayout config={previewConfig} pageData={pageData} pageTitle={preview.title + " · " + (config.church?.name || "")} />
      </div>
    </>
  );
}
