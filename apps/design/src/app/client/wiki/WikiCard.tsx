// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { GraffitiCard } from "@graffiti/ui/connect/GraffitiCard";
import { ReferenceCard } from "@graffiti/ui/ReferenceCard";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Suspense } from "react";
import { useRequest, useView } from "react-fate";

import type { WikiHref } from "../../shared/links.ts";
import { ConnectButton, useConnections } from "../ConnectAccess.tsx";
import { WikiLinkView } from "./views.ts";
import { wikiPageCard } from "./wikiPageCard.ts";
import { wikiSource } from "./wikiSource.ts";

/**
 * A wiki page as a card: its title, and its space or site, drawn as `@graffiti/shared/connect/contract.ts`'s
 * `GraffitiCard`, the card other apps draw from a Graffiti answer. The hover card over a `WikiLink`
 * shows it, from the link's own answer, and so does a link standing alone on its line. Until the
 * page answers it's `label`; a page the reader can't open says so, or offers to connect
 * Confluence when that's why.
 */
export function WikiCard({ id, href, label }: { id: string; href: WikiHref; label: string }) {
  const pending = <LabelCard id={id} label={label} />;
  return (
    <QuietErrorBoundary name="WikiCard" fallback={pending}>
      <Suspense fallback={pending}>
        <LoadedCard id={id} href={href} label={label} />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function LabelCard({ id, label }: { id: string; label: string }) {
  const { icon: SourceIcon, label: kind } = wikiSource(id);
  return (
    <ReferenceCard
      state="pending"
      mark={<SourceIcon size={20} weight="bold" />}
      title={label}
      subtitle={kind}
    />
  );
}

function LoadedCard({ id, href, label }: { id: string; href: WikiHref; label: string }) {
  const { wikiLink: ref } = useRequest({ wikiLink: { id, view: WikiLinkView } });
  const page = useView(WikiLinkView, ref ?? undefined);
  const connections = useConnections();
  const source = wikiSource(id);
  const SourceIcon = source.icon;
  if (!page?.title) {
    const unconnected = source.service === "confluence" && !connections.confluence;
    return (
      <ReferenceCard
        state={unconnected ? "pending" : "missing"}
        mark={<SourceIcon size={20} weight="bold" />}
        title={label}
        subtitle={source.label}
        note={
          unconnected
            ? "Connect Confluence to see this page."
            : "You can’t open this page, or it doesn’t exist."
        }
        actions={unconnected ? <ConnectButton service="confluence" size="xs" /> : undefined}
      />
    );
  }
  return (
    <GraffitiCard card={wikiPageCard(id, href, { title: page.title, siteName: page.siteName })} />
  );
}
