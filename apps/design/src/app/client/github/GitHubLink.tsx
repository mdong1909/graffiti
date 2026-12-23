// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { ReferenceHoverCard } from "@graffiti/ui/ReferenceHoverCard";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Suspense } from "react";
import { useRequest, useView } from "react-fate";

import { serviceLook } from "../services/serviceLook.ts";
import { GitHubCard } from "./GitHubCard.tsx";
import { githubUrl, lookOf } from "./githubItem.ts";
import { GitHubLinkView } from "./views.ts";

const GitHubIcon = serviceLook("github").icon;

/**
 * A GitHub pull request, issue or repository in the middle of a sentence, drawn with what it is:
 * an icon for its kind and state, its title, and its number, with a card on hover. Until GitHub
 * answers, and for anything private or missing, it's the `owner/name#12` id with GitHub's mark.
 * With `preview={false}` it's always that, and nothing asks GitHub about it.
 */
export function GitHubLink({ id, preview = true }: { id: string; preview?: boolean }) {
  const plain = <PlainLink id={id} />;
  if (!preview) {
    return plain;
  }
  return (
    <QuietErrorBoundary name="GitHubLink" fallback={plain}>
      <Suspense fallback={plain}>
        <PreviewLink id={id} />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function PlainLink({ id }: { id: string }) {
  return (
    <InlineReference
      href={githubUrl(id)}
      state="pending"
      mark={<GitHubIcon weight="bold" />}
      label={id}
    />
  );
}

function PreviewLink({ id }: { id: string }) {
  const { githubItem: ref } = useRequest({ githubItem: { id, view: GitHubLinkView } });
  const item = useView(GitHubLinkView, ref ?? undefined);
  const look = item && lookOf(item);
  if (!item?.url || !item.repository || !look) {
    return <PlainLink id={id} />;
  }
  const LookIcon = look.icon;
  const isRepo = item.kind === "repo";
  return (
    <ReferenceHoverCard
      card={<GitHubCard id={id} />}
      request={{ githubItem: { id, view: GitHubLinkView } }}
    >
      <InlineReference
        href={item.url}
        mark={<LookIcon weight="bold" aria-label={look.label} />}
        markColor={isRepo ? undefined : `var(--mantine-color-${look.color}-filled)`}
        label={isRepo ? item.repository : (item.title ?? id)}
        qualifier={isRepo ? undefined : `${item.repository}#${item.number}`}
        short={isRepo ? undefined : `${item.repository.split("/").pop()}#${item.number}`}
      />
    </ReferenceHoverCard>
  );
}
