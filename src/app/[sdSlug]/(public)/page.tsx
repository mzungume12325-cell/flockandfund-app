import { PageInterface } from "@/helpers/interfaces";
import { ConfigHelper, fetchCached } from "@/helpers/ConfigHelper";
import { Theme } from "@/components/Theme";
import { PageLayout } from "@/components/PageLayout";
import { ChurchJsonLd } from "@/components/seo/ChurchJsonLd";
import { SermonVideoJsonLd } from "@/components/seo/SermonVideoJsonLd";
import { Metadata } from "next";
import { MetaHelper, NOINDEX } from "@/helpers/MetaHelper";
import { fill, firstParagraph, pickDescription } from "@/helpers/pageText";
import { loadPageLists } from "@/helpers/pageLists";
import { Locale } from "@churchapps/apphelper";
import { EnvironmentHelper } from "@/helpers/EnvironmentHelper";
import "@/styles/vendor/animations.css";
import { Animate } from "@churchapps/apphelper/website";
import { redirect } from "next/navigation";
import { RestrictedPage } from "@/components/RestrictedPage";
import { DefaultPageWrapper } from "./[pageSlug]/components/DefaultPageWrapper";

type PageParams = { sdSlug: string; }


const loadSharedData = (sdSlug: string) => {
  EnvironmentHelper.init();
  return loadData(sdSlug);
};


export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  await EnvironmentHelper.initServerSide();
  const { sdSlug } = await params;
  const { pageData, config } = await loadSharedData(sdSlug);
  const church = config.church.name;
  const own = pageData?.restricted ? [] : [pageData?.metaDescription, firstParagraph(pageData?.sections)];
  // The home page is named after the church itself, not "Home - …".
  const metadata = MetaHelper.getMetaData(church, pickDescription(...own, fill(Locale.label("seo.home"), { church })), undefined, config.appearance);
  // A members-only home page shows visitors nothing but the sign-in gate.
  if (pageData?.restricted) metadata.robots = NOINDEX;
  return metadata;
}

const loadData = async (sdSlug: string) => {
  const config = await ConfigHelper.load(sdSlug, "website");
  // Use the homePage already loaded in ConfigHelper instead of fetching it again
  const pageData: PageInterface = config.homePage || { url: undefined } as PageInterface;
  return { pageData, config };
};

export default async function Home({ params }: { params: Promise<PageParams> }) {
  await EnvironmentHelper.initServerSide();
  const { sdSlug } = await params;
  const props = await loadSharedData(sdSlug);

  if (props.pageData?.restricted) {
    return (<>
      <Theme config={props.config} />
      <DefaultPageWrapper config={props.config}>
        <RestrictedPage config={props.config} pageUrl="/" />
      </DefaultPageWrapper>
    </>);
  }

  if (!props.pageData?.url) {
    redirect("/mobile");
  } else {
    const lists = await loadPageLists(props.config, props.pageData, sdSlug, fetchCached);
    return (<>
      <Theme config={props.config} />
      <ChurchJsonLd config={props.config} />
      <SermonVideoJsonLd config={props.config} pageData={props.pageData} sdSlug={sdSlug} />
      <PageLayout config={props.config} pageData={props.pageData} lists={lists} />
      <Animate />
    </>);
  }
}
