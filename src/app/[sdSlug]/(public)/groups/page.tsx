import { DefaultPageWrapper } from "@/app/[sdSlug]/(public)/[pageSlug]/components/DefaultPageWrapper";
import { Theme } from "@/components/Theme";
import { ConfigHelper, EnvironmentHelper } from "@/helpers";

import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { MetaHelper } from "@/helpers/MetaHelper";
import { fill, pageTitle } from "@/helpers/pageText";
import { GroupsBrowser } from "@/components/groups/GroupsBrowser";
import { Container } from "@mui/material";
import { Metadata } from "next";
import { Locale } from "@churchapps/apphelper";

type PageParams = Promise<{ sdSlug: string }>;

const loadSharedData = (sdSlug: string) => {
  EnvironmentHelper.init();
  return loadData(sdSlug);
};

export async function generateMetadata({ params }: { params: PageParams }): Promise<Metadata> {
  await EnvironmentHelper.initServerSide();
  const { sdSlug } = await params;
  const props = await loadSharedData(sdSlug);
  const church = props.config.church.name;
  return MetaHelper.getMetaData(pageTitle(Locale.label("groupsPage.groupsHeading"), church), fill(Locale.label("seo.groups"), { church }), undefined, props.config.appearance);
}

const loadData = async (sdSlug: string) => {
  const config: ConfigurationInterface = await ConfigHelper.load(sdSlug, "website");
  return { config };
};

export default async function GroupsBrowsePage({ params }: { params: PageParams }) {
  await EnvironmentHelper.initServerSide();
  const { sdSlug } = await params;
  const { config } = await loadSharedData(sdSlug);

  return (
    <>
      <Theme config={config} />
      <DefaultPageWrapper config={config}>
        <Container sx={{ py: 4 }}>
          <div id="mainContent">
            <GroupsBrowser churchId={config.church.id || ""} defaultTitle={Locale.label("groupsPage.findAGroup")} />
          </div>
        </Container>
      </DefaultPageWrapper>
    </>
  );
}
