import { graffitiCard } from "@graffiti/shared/connect/cards.ts";
import type { GraffitiCards, GraffitiReferenceCard } from "@graffiti/shared/connect/cards.ts";
import { HashIcon, UserIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { createContext, use } from "react";
import type { ReactElement, ReactNode } from "react";

/**
 * Graffiti's islands for an app that draws Graffiti's Markdown from a Graffiti call's answer: the
 * `:person`, `:team`, `:wiki` and `:github` directives Graffiti's server writes, each drawn from the
 * answer's `cards` map and fetching nothing. A reference the answer has a card for draws as
 * Graffiti draws it, with its card on hover and on a line of its own; one it has none for draws as
 * written, with its kind's mark, linking to Graffiti's page, never as a lock.
 *
 * ```tsx
 * const islands = wordsIslands(graffitiCardIslands({ origin: "https://graffiti.example.com" }));
 *
 * <GraffitiCardsProvider cards={parseGraffitiCards(step.cards)}>
 *   <Markdown islands={islands} urlTransform={withoutRemoteContent}>{step.answer.body}</Markdown>
 * </GraffitiCardsProvider>;
 * ```
 *
 * Text from an answer is someone else's, so it renders with `urlTransform={withoutRemoteContent}`
 * rather than `remoteContent={false}`, which would draw every island as its label: these islands
 * fetch nothing, so they're safe to draw.
 */
import { InlineReference } from "../InlineReference.tsx";
import { defineIsland } from "../markdown/islands.ts";
import type { Island } from "../markdown/islands.ts";
import { TeamMark } from "../people/TeamMark.tsx";
import { ReferenceCard } from "../ReferenceCard.tsx";
import { ReferenceHoverCard } from "../ReferenceHoverCard.tsx";
import { mergeRequestLook, ticketLook, wikiLook } from "./cardLooks.ts";
import { GraffitiCard } from "./GraffitiCard.tsx";

const CardsContext = createContext<GraffitiCards>({});

/** The cards the islands under it draw from: one Graffiti answer's, or a thread's. */
export function GraffitiCardsProvider({
  cards,
  children,
}: {
  cards: GraffitiCards;
  children: ReactNode;
}) {
  return <CardsContext value={cards}>{children}</CardsContext>;
}

const HANDLE = /^[\w.-]+$/;
const GITHUB_ID = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:#([1-9]\d{0,8}))?$/;
/** A wiki page's path on Graffiti, as `:wiki`'s `href` writes it. */
const WIKI_PATH = /^\/wiki\/[\w\-.~:/?#[\]@!$&'()*+,;=%]*$/;

const GITHUB_ORIGIN = "https://github.com";

/** Graffiti's islands drawn from cards, linking a reference with no card to `origin`'s page. */
export function graffitiCardIslands({ origin }: { origin: string }): ReadonlyArray<Island> {
  return [
    defineIsland({
      name: "person",
      attributes: ["username"],
      props: ({ label, username }) =>
        typeof username === "string" && HANDLE.test(username) && typeof label === "string"
          ? { username, label, href: `${origin}/~${username}` }
          : null,
      render: (props) => <PersonReference {...props} />,
      key: ({ username }) => username,
      kind: () => "Person",
      card: {
        render: ({ username, label }) => (
          <CardOrAsWritten
            kind="person"
            id={username}
            label={label}
            what="Person"
            icon={UserIcon}
          />
        ),
        href: ({ href }) => href,
      },
    }),
    defineIsland({
      name: "team",
      attributes: ["slug"],
      props: ({ label, slug }) =>
        typeof slug === "string" && HANDLE.test(slug) && typeof label === "string"
          ? { slug, label, href: `${origin}/+${slug}` }
          : null,
      render: (props) => <TeamReference {...props} />,
      key: ({ slug }) => slug,
      kind: () => "Team",
      card: {
        render: ({ slug, label }) => (
          <CardOrAsWritten kind="team" id={slug} label={label} what="Team" icon={UsersThreeIcon} />
        ),
        href: ({ href }) => href,
      },
    }),
    defineIsland({
      name: "wiki",
      attributes: ["ref", "href"],
      props: ({ ref, href, label }) =>
        typeof ref === "string" &&
        typeof href === "string" &&
        WIKI_PATH.test(href) &&
        typeof label === "string"
          ? { id: ref, label, href: `${origin}${href}` }
          : null,
      render: (props) => <WikiReference {...props} />,
      key: ({ id }) => id,
      kind: () => "Wiki page",
      card: {
        render: ({ id, label }) => {
          const look = wikiLook(wikiSourceOf(id));
          return (
            <CardOrAsWritten kind="wiki" id={id} label={label} what={look.label} icon={look.icon} />
          );
        },
        href: ({ href }) => href,
      },
    }),
    defineIsland({
      name: "github",
      attributes: ["ref"],
      props: ({ ref }) => {
        const match = typeof ref === "string" ? GITHUB_ID.exec(ref) : null;
        if (!match) {
          return null;
        }
        const repo = `${GITHUB_ORIGIN}/${match[1]}/${match[2]}`;
        // GitHub sends `/issues/12` on to the pull request when 12 is one.
        return { id: match[0], href: match[3] ? `${repo}/issues/${match[3]}` : repo };
      },
      render: (props) => <GitHubReference {...props} />,
      key: ({ id }) => id,
      kind: ({ id }) => (id.includes("#") ? "GitHub pull request or issue" : "GitHub repository"),
      card: {
        render: ({ id }) => <GitHubCardOrAsWritten id={id} />,
        href: ({ href }) => href,
      },
    }),
  ];
}

function wikiSourceOf(id: string) {
  return id.startsWith("pages/") ? "confluence" : "techdocs";
}

/** A reference with no card, as written: its mark, dimmed, linking to its page. */
function AsWritten({ href, icon: MarkIcon, label }: { href: string; icon: Icon; label: string }) {
  return (
    <InlineReference href={href} state="pending" mark={<MarkIcon weight="bold" />} label={label} />
  );
}

/** A reference's card, from the answer's cards or as written when it has none. */
function CardOrAsWritten({
  kind,
  id,
  label,
  what,
  icon: MarkIcon,
}: {
  kind: "person" | "team" | "wiki";
  id: string;
  label: string;
  /** What it is, under the label: "Person", "Confluence page". */
  what: string;
  icon: Icon;
}): ReactElement {
  const card = graffitiCard(use(CardsContext), kind, id);
  return card ? (
    <GraffitiCard card={card} />
  ) : (
    <ReferenceCard
      state="pending"
      mark={<MarkIcon size={20} weight="bold" />}
      title={label}
      subtitle={what}
    />
  );
}

function Hovered({ card, children }: { card: GraffitiReferenceCard; children: ReactElement }) {
  return <ReferenceHoverCard card={<GraffitiCard card={card} />}>{children}</ReferenceHoverCard>;
}

function PersonReference({
  username,
  label,
  href,
}: {
  username: string;
  label: string;
  href: string;
}) {
  const card = graffitiCard(use(CardsContext), "person", username);
  if (!card) {
    return <InlineReference href={href} mention state="pending" label={label} />;
  }
  return (
    <Hovered card={card}>
      <InlineReference href={card.url} mention label={card.title} />
    </Hovered>
  );
}

function TeamReference({ slug, label, href }: { slug: string; label: string; href: string }) {
  const card = graffitiCard(use(CardsContext), "team", slug);
  if (!card) {
    return <AsWritten href={href} icon={UsersThreeIcon} label={label} />;
  }
  return (
    <Hovered card={card}>
      <InlineReference
        href={card.url}
        photo
        mark={
          <TeamMark
            team={{ id: card.id, name: card.title, photo: card.photo, color: card.color }}
            size={18}
          />
        }
        label={card.title}
        short={`+${card.id}`}
      />
    </Hovered>
  );
}

function WikiReference({ id, label, href }: { id: string; label: string; href: string }) {
  const card = graffitiCard(use(CardsContext), "wiki", id);
  const look = wikiLook(card?.source ?? wikiSourceOf(id));
  if (!card) {
    return <AsWritten href={href} icon={look.icon} label={label} />;
  }
  const LookIcon = look.icon;
  return (
    <Hovered card={card}>
      <InlineReference
        href={card.url}
        mark={<LookIcon weight="bold" />}
        markColor={`var(--mantine-color-${look.color}-filled)`}
        label={card.title}
        qualifier={card.space ?? undefined}
      />
    </Hovered>
  );
}

/** A pull request's or issue's card, whichever the answer has: GitHub's `#12` names either. */
function useGitHubCard(id: string) {
  const cards = use(CardsContext);
  return graffitiCard(cards, "mergeRequest", id) ?? graffitiCard(cards, "ticket", id);
}

function GitHubReference({ id, href }: { id: string; href: string }) {
  const card = useGitHubCard(id);
  if (!card) {
    // An issue or a pull request, not known which until its card comes; the integration's own
    // mark is the app's (`serviceLook`), which a package can't read.
    return <AsWritten href={href} icon={HashIcon} label={id} />;
  }
  const look =
    card.kind === "mergeRequest"
      ? mergeRequestLook(card.source, card.state)
      : ticketLook(card.source, card.done);
  const LookIcon = look.icon;
  const [repository = id, number = ""] = id.split("#");
  return (
    <Hovered card={card}>
      <InlineReference
        href={card.url}
        mark={<LookIcon weight="bold" aria-label={look.label} />}
        markColor={`var(--mantine-color-${look.color}-filled)`}
        label={card.title}
        qualifier={id}
        short={`${repository.split("/").pop()}#${number}`}
      />
    </Hovered>
  );
}

function GitHubCardOrAsWritten({ id }: { id: string }): ReactElement {
  const card = useGitHubCard(id);
  return card ? (
    <GraffitiCard card={card} />
  ) : (
    <ReferenceCard
      state="pending"
      mark={<HashIcon size={20} weight="bold" />}
      title={id}
      subtitle="GitHub"
    />
  );
}
