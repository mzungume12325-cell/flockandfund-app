"use client";

import { SermonElement } from "@churchapps/apphelper/website";
import { ConfigurationInterface } from "@/helpers/ConfigHelper";
import { LinkList } from "@/components/PageLists";
import type { ListLink } from "@/helpers/pageLists";
import { Locale } from "@churchapps/apphelper";
import { Container } from "@mui/material";


type Props = {
  config?: ConfigurationInterface;
  title: string;
  recentSermons?: ListLink[];
};

export function SermonsPage(props:Props) {

  return (
    <Container>
      <h1 style={{ textAlign: "center" }}>{props.title}</h1>
      <SermonElement key={"sermons"} churchId={props.config?.church?.id || ""} appearance={props.config?.appearance} />
      <LinkList title={Locale.label("seo.recentSermons")} links={props.recentSermons} testId="recent-sermons" />
    </Container>
  );
}
