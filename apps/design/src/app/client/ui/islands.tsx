/**
 * Graffiti's islands: the directives its Markdown names, each drawn by the component that shows
 * the thing everywhere else. `<Markdown>` draws them through Words and the editor as nodes, from
 * these same definitions (`@graffiti/ui/markdown/islands`).
 *
 * The server writes them where it makes the Markdown: `personMention` for `:person`, and
 * `linkReferences` for `:team`, `:github`, `:wiki`, and `:emoji`; the editor's `@` writes the
 * same. Each lists its attributes in the order
 * those write them, so the editor gives back a directive nobody changed byte for byte.
 *
 * People, teams, pull requests and wiki pages have a `card`, the same one their hover card
 * shows, drawn where the reference stands alone on its line.
 */
import { defineIsland } from "@graffiti/ui/markdown/islands";
import type { Island } from "@graffiti/ui/markdown/islands";

import { isEmojiName } from "../../shared/emoji-name.ts";
import { parseGitHubItemId } from "../../shared/github.ts";
import { isWikiHref } from "../../shared/links.ts";
import { CompanyEmoji } from "../../tools/emoji/CompanyEmoji.tsx";
import { Shortcode } from "../emoji/Shortcode.tsx";
import { GitHubCard } from "../github/GitHubCard.tsx";
import { githubUrl } from "../github/githubItem.ts";
import { GitHubLink } from "../github/GitHubLink.tsx";
import { profileHref } from "../identity/person.ts";
import { PersonCard } from "../identity/PersonCard.tsx";
import { PersonMention } from "../identity/PersonMention.tsx";
import { teamHref } from "../identity/team.tsx";
import { TeamCard } from "../identity/TeamCard.tsx";
import { TeamMention } from "../identity/TeamMention.tsx";
import { WikiCard } from "../wiki/WikiCard.tsx";
import { WikiLink } from "../wiki/WikiLink.tsx";

const USERNAME = /^[\w.-]+$/;

/** Someone mentioned, drawn with their photo and card: `:person[Name]{username="…"}`. */
export const personIsland = defineIsland({
  name: "person",
  attributes: ["username"],
  props: ({ label, username }) =>
    typeof username === "string" && USERNAME.test(username) && typeof label === "string"
      ? { username, name: label }
      : null,
  render: (props) => <PersonMention {...props} />,
  key: ({ username }) => username,
  kind: () => "Person",
  card: {
    render: (props) => <PersonCard {...props} />,
    href: ({ username }) => profileHref(username),
  },
});

/** A team mentioned, drawn with its mark and card: `:team[Name]{slug="…"}`. */
export const teamIsland = defineIsland({
  name: "team",
  attributes: ["slug"],
  props: ({ label, slug }) =>
    typeof slug === "string" && USERNAME.test(slug) && typeof label === "string"
      ? { slug, name: label }
      : null,
  render: (props) => <TeamMention {...props} />,
  key: ({ slug }) => slug,
  kind: () => "Team",
  card: { render: (props) => <TeamCard {...props} />, href: ({ slug }) => teamHref(slug) },
});

/**
 * A GitHub pull request, issue or repository, drawn with its title and state:
 * `:github[…]{ref="owner/name#12"}`. Without `preview`, a plain link that asks GitHub nothing,
 * and never a card, since a card asks GitHub too.
 */
function githubIsland({ preview }: { preview: boolean }): Island {
  return defineIsland({
    name: "github",
    attributes: ["ref"],
    props: ({ ref }) => (typeof ref === "string" && parseGitHubItemId(ref) ? { id: ref } : null),
    render: ({ id }) => <GitHubLink id={id} preview={preview} />,
    key: ({ id }) => id,
    kind: ({ id }) => (id.includes("#") ? "GitHub pull request or issue" : "GitHub repository"),
    card: preview
      ? { render: ({ id }) => <GitHubCard id={id} />, href: ({ id }) => githubUrl(id) }
      : undefined,
  });
}

/** A wiki page, drawn with its title and space: `:wiki[…]{ref="pages/12/" href="/wiki/…"}`. */
export const wikiIsland = defineIsland({
  name: "wiki",
  attributes: ["ref", "href"],
  props: ({ ref, href, label }) =>
    typeof ref === "string" &&
    typeof href === "string" &&
    isWikiHref(href) &&
    typeof label === "string"
      ? { id: ref, href, label }
      : null,
  render: (props) => <WikiLink {...props} />,
  key: ({ id }) => id,
  kind: () => "Wiki page",
  card: { render: (props) => <WikiCard {...props} />, href: ({ href }) => href },
});

/** A company emoji, drawn as its image: `:emoji[:name:]{name="…" src="…" still="…"}`. */
export const emojiIsland = defineIsland({
  name: "emoji",
  attributes: ["name", "src", "still"],
  props: ({ name, src, still }) =>
    typeof name === "string" && isEmojiName(name) && typeof src === "string"
      ? { name, src, stillSrc: typeof still === "string" ? still : null }
      : null,
  render: (props) => <CompanyEmoji {...props} />,
});

const SHORTCODE = /^:([a-z0-9_+-]+):$/;

/**
 * A shortcode written as text, `:fire:` or `:brand-jira:`: `:shortcode[:fire:]{}`. `<Markdown>`
 * writes it for the text it draws (`markShortcodes`), never into what's saved, and it draws as
 * the emoji or icon it names (`Shortcode`), or as written.
 */
export const shortcodeIsland = defineIsland({
  name: "shortcode",
  attributes: [],
  props: ({ label }) => {
    const code = typeof label === "string" ? SHORTCODE.exec(label)?.[1] : undefined;
    return code ? { code } : null;
  },
  render: (props) => <Shortcode {...props} />,
});

/** Every island, with GitHub previews. */
export const ISLANDS: ReadonlyArray<Island> = [
  personIsland,
  teamIsland,
  githubIsland({ preview: true }),
  wikiIsland,
  emojiIsland,
  shortcodeIsland,
];

/** Every island, with GitHub links that ask GitHub nothing. */
export const ISLANDS_WITHOUT_GITHUB_PREVIEWS: ReadonlyArray<Island> = [
  personIsland,
  teamIsland,
  githubIsland({ preview: false }),
  wikiIsland,
  emojiIsland,
  shortcodeIsland,
];
