"use client";

import React, { createContext, useContext } from "react";
import { Locale } from "@churchapps/apphelper";
import type { ListLink, PageLists } from "@/helpers/pageLists";

const NO_LISTS: PageLists = {};
const PageListsContext = createContext<PageLists>(NO_LISTS);

export const PageListsProvider = ({ lists, children }: { lists?: PageLists; children: React.ReactNode }) => (
  <PageListsContext.Provider value={lists || NO_LISTS}>{children}</PageListsContext.Provider>
);

export const LinkList = ({ title, links, testId }: { title: string; links?: ListLink[]; testId?: string }) => {
  if (!links?.length) return null;
  return (
    <nav aria-label={title} data-testid={testId} style={{ padding: "24px 0" }}>
      <h2 style={{ fontSize: 22, margin: "0 0 12px" }}>{title}</h2>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {links.map((link) => (
          <li key={link.href} style={{ padding: "10px 0" }}>
            {/* A plain link: it also has to work for a visitor whose browser runs no scripts. */}
            <a href={link.href} style={{ fontWeight: 600 }}>{link.title}</a>
            {link.when && <div style={{ fontSize: 15 }}>{link.when}</div>}
            {link.about && <div style={{ fontSize: 15 }}>{link.about}</div>}
          </li>
        ))}
      </ul>
    </nav>
  );
};

/** The links for one page element. When the element shows the same items itself, they are only for readers without scripts. */
export const ElementLinks = ({ elementId, kind, alreadyShown }: { elementId?: string; kind: "sermons" | "events"; alreadyShown?: boolean }) => {
  const links = useContext(PageListsContext)[elementId || ""];
  if (!links?.length) return null;
  const list = kind === "sermons"
    ? <LinkList title={Locale.label("seo.recentSermons")} links={links} testId="recent-sermons" />
    : <LinkList title={Locale.label("seo.comingUp")} links={links} testId="coming-up" />;
  return alreadyShown ? <noscript>{list}</noscript> : list;
};
