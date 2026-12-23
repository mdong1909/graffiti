// @ts-nocheck -- it reads records, and there is no server to type them yet

import { linkAttributes } from "@graffiti/shared/links.ts";
import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { GraffitiCard } from "@graffiti/ui/connect/GraffitiCard";
import { ReferenceCard } from "@graffiti/ui/ReferenceCard";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Anchor } from "@mantine/core";
import { Suspense } from "react";
import { useRequest, useView } from "react-fate";

import { serviceLook } from "../services/serviceLook.ts";
import { githubItemCard, lookOf } from "./githubItem.ts";
import { GitHubLinkView } from "./views.ts";

const GitHubIcon = serviceLook("github").icon;

/**
 * A GitHub pull request, issue or repository as a card: its kind and state, title, number, and
 * author, drawn as `@graffiti/shared/connect/contract.ts`'s `GraffitiCard` for a pull request or issue. The hover card over a `GitHubLink` shows it, from the link's own answer, and so does a
 * reference standing alone on its line. Until GitHub answers, and for anything private or
 * missing, it's the `owner/name#12` id with GitHub's mark.
 */
export function GitHubCard({ id }: { id: string }) {
  const pending = <IdCard id={id} />;
  return (
    <QuietErrorBoundary name="GitHubCard" fallback={pending}>
      <Suspense fallback={pending}>
        <LoadedCard id={id} />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function IdCard({ id, note }: { id: string; note?: string }) {
  return (
    <ReferenceCard
      state="pending"
      mark={<GitHubIcon size={20} weight="bold" />}
      title={id}
      subtitle="GitHub"
      note={note}
    />
  );
}

function LoadedCard({ id }: { id: string }) {
  const { githubItem: ref } = useRequest({ githubItem: { id, view: GitHubLinkView } });
  const item = useView(GitHubLinkView, ref ?? undefined);
  const look = item && lookOf(item);
  if (!item?.url || !item.repository || !look) {
    // Read as Graffiti, so it may be private and still open to the reader: no lock.
    return (
      <IdCard
        id={id}
        note="It’s private or doesn’t exist. Graffiti reads public repositories only."
      />
    );
  }
  const card = githubItemCard(item);
  if (card) {
    return <GraffitiCard card={card} />;
  }
  // A repository: Graffiti reads it live, and other apps have no card for one.
  const LookIcon = look.icon;
  return (
    <ReferenceCard
      mark={<LookIcon size={20} weight="bold" />}
      markColor={look.color}
      title={
        <Anchor href={item.url} {...linkAttributes(item.url)} inherit c="inherit">
          {item.repository}
        </Anchor>
      }
      subtitle={look.label}
      summary={item.title}
      facts={item.author ? [`by ${item.author}`] : undefined}
    />
  );
}
