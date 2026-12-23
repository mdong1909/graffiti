// @ts-nocheck -- it reads records, and there is no server to type them yet

import { tintText } from "@graffiti/shared/theme/color.ts";
import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { ReferenceHoverCard } from "@graffiti/ui/ReferenceHoverCard";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Link } from "@void/react";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { useRequest, useView } from "react-fate";

import type { WikiHref } from "../../shared/links.ts";
import { CONCEPTS } from "../concepts.ts";
import { WikiLinkView } from "./views.ts";
import { WikiCard } from "./WikiCard.tsx";
import { wikiSource } from "./wikiSource.ts";
import type { WikiSource } from "./wikiSource.ts";

/**
 * A wiki page in the middle of a sentence, drawn with what it is: a Confluence page or TechDocs
 * icon in the wiki's color, its title, and its space or site, with a card on hover. Until the page answers, and for
 * a page the reader can't open, it's `label` with the icon dimmed. It opens the page in Graffiti,
 * at `href`, which keeps the link's `#section`.
 */
export function WikiLink({ id, href, label }: { id: string; href: WikiHref; label: string }) {
  const plain = <PlainLink href={href} label={label} source={wikiSource(id)} />;
  return (
    <QuietErrorBoundary name="WikiLink" fallback={plain}>
      <Suspense fallback={plain}>
        <PreviewLink id={id} href={href} label={label} plain={plain} />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function PlainLink({ href, label, source }: { href: WikiHref; label: string; source: WikiSource }) {
  const SourceIcon = source.icon;
  return (
    <InlineReference
      component={Link}
      href={href}
      state="pending"
      mark={<SourceIcon weight="bold" />}
      label={label}
    />
  );
}

function PreviewLink({
  id,
  href,
  label,
  plain,
}: {
  id: string;
  href: WikiHref;
  label: string;
  plain: ReactNode;
}) {
  const { wikiLink: ref } = useRequest({ wikiLink: { id, view: WikiLinkView } });
  const page = useView(WikiLinkView, ref ?? undefined);
  if (!page?.title) {
    return plain;
  }
  const SourceIcon = wikiSource(id).icon;
  return (
    <ReferenceHoverCard
      card={<WikiCard id={id} href={href} label={label} />}
      request={{ wikiLink: { id, view: WikiLinkView } }}
    >
      <InlineReference
        component={Link}
        href={href}
        mark={<SourceIcon weight="bold" />}
        markColor={tintText(CONCEPTS.wiki.color)}
        label={page.title}
        qualifier={page.siteName ?? undefined}
      />
    </ReferenceHoverCard>
  );
}
