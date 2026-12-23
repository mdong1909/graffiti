import { markShortcodes } from "@graffiti/shared/markdown/shortcodes.ts";
import { markIslandCards, markIslandLengths, wordsIslands } from "@graffiti/ui/markdown/islands";
import { Markdown as AppMarkdown } from "@graffiti/ui/markdown/Markdown";
import { useMarkdownDefaults } from "@graffiti/ui/markdown/MarkdownProvider";
import { ReferenceLengthProvider } from "@graffiti/ui/ReferenceLengthProvider";
import type { ReferenceLength } from "@graffiti/ui/ReferenceLengthProvider";
import { useMemo } from "react";
import type { ComponentProps } from "react";

import { ISLANDS_WITHOUT_GITHUB_PREVIEWS, shortcodeIsland } from "./islands.tsx";
import { writtenPictures } from "./pictures.ts";

/**
 * Markdown in Graffiti's prose style, which TechDocs articles share: `@graffiti/ui/markdown`'s
 * `Markdown` with Graffiti's links and islands (`islands.tsx`), which `GraffitiMarkdownProvider`
 * sets in the root layout.
 *
 * `:person[Name]{username="…"}` is someone mentioned, drawn with their photo and card
 * (`PersonMention`); Confluence pages converted on the server mention people that way.
 * `:github[…]{ref="owner/name#12"}` is a GitHub pull request, issue or repository, drawn with its
 * title and state (`GitHubLink`); `linkReferences` writes it for bare GitHub links.
 * `:wiki[…]{ref="pages/12/" href="/wiki/…"}` is a wiki page, drawn with its title and space
 * (`WikiLink`); `linkReferences` writes it for bare links to Confluence, TechDocs and the Wiki.
 * `:emoji[:name:]{name="…" src="…" still="…"}` is a company emoji, drawn as its image
 * (`CompanyEmoji`); `linkReferences` writes it for `:name:` when the caller passes the emoji.
 * Any other `:name:` is drawn as the emoji or icon it names, `:fire:` as 🔥 and `:brand-jira:` as
 * the icon (`markShortcodes`, `Shortcode`), or as written.
 *
 * Links to something Graffiti has a page for (a Confluence page, a TechDocs page, a service)
 * point at that page (`graffitiHref`), and links to other sites open in a new tab.
 *
 * It doesn't link references in the text (Jira issues, GitLab merge requests and issues,
 * `~person`, bare GitHub and wiki links): the server does, where the Markdown is made
 * (`linkReferences`), so the parser it takes stays out of the browser. `tables` keeps the HTML
 * tables Confluence pages converted on the server (`storage.ts`) use for layout.
 *
 * A picture loads only from the addresses the editor allows its author, or from Graffiti's own
 * copies of the wiki's, and any other shows as its alt text (`writtenPictures`), so text someone
 * wrote can't have every reader's browser call an address they chose. A wiki page passes
 * `urlTransform={pagePictures}` to keep pictures from other sites.
 *
 * `githubPreviews={false}` draws `:github` as a plain link to GitHub without asking GitHub
 * about it, for text nobody at Cloudflare vouches for: previewing it sends the `owner/name#12`
 * the text names to GitHub's API. Mentions, wiki links and emoji ask only Graffiti.
 *
 * The first mention of a reference draws full and later ones compact, as do mentions in
 * headings and table cells (`markIslandLengths`); authors have no say. `referenceLength="compact"`
 * draws them all compact, for Markdown somewhere tight.
 *
 * A paragraph holding nothing but references with cards draws them as cards (`markIslandCards`).
 * `cards` turns that off; it's off by default in `compact` Markdown and wherever references are
 * compact, like chat messages and notifications.
 */
export function Markdown({
  githubPreviews = true,
  referenceLength = "full",
  compact = false,
  cards = referenceLength === "full" && !compact,
  urlTransform = writtenPictures,
  children,
  ...props
}: Omit<ComponentProps<typeof AppMarkdown>, "islands" | "rewriteHref"> & {
  githubPreviews?: boolean;
  referenceLength?: ReferenceLength;
  cards?: boolean;
}) {
  const provided = useMarkdownDefaults();
  const islands = githubPreviews
    ? (provided.islands ?? NO_ISLANDS)
    : ISLANDS_WITHOUT_GITHUB_PREVIEWS;
  const marked = useMemo(() => {
    const source = islands.includes(shortcodeIsland)
      ? markShortcodes(children, shortcodeIsland.name)
      : children;
    const lengths = markIslandLengths(source, islands, referenceLength);
    return cards ? markIslandCards(lengths, islands) : lengths;
  }, [children, islands, referenceLength, cards]);
  return (
    <ReferenceLengthProvider length={referenceLength}>
      <AppMarkdown
        {...props}
        compact={compact}
        urlTransform={urlTransform}
        islands={githubPreviews ? undefined : ISLANDS_FOR_WORDS_WITHOUT_GITHUB_PREVIEWS}
      >
        {marked}
      </AppMarkdown>
    </ReferenceLengthProvider>
  );
}

const NO_ISLANDS = [] as const;
const ISLANDS_FOR_WORDS_WITHOUT_GITHUB_PREVIEWS = wordsIslands(ISLANDS_WITHOUT_GITHUB_PREVIEWS);
