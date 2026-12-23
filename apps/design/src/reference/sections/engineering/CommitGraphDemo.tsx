import { CommitGraph } from "@graffiti/charts/commit-graph/CommitGraph.tsx";
import { ArrowSquareOutIcon, GitBranchIcon, GitDiffIcon, GitForkIcon } from "@phosphor-icons/react";
import { useMemo } from "react";
import type { ReactElement } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { COMMITS_NOW, makeHistory } from "./commitGraphData.ts";

/** A made-up team's repository, a few weeks of work. */
function TeamHistory(): ReactElement {
  const commits = useMemo(() => makeHistory(420, 7), []);
  return (
    <CommitGraph
      card={{ title: "relay, all branches", icon: GitBranchIcon, color: "violet" }}
      commits={commits}
      now={COMMITS_NOW}
      actions={(commit) => [
        {
          group: "open",
          label: "Open on the code host",
          icon: ArrowSquareOutIcon,
          href: `https://code.example.com/relay/commit/${commit.id}`,
        },
        ...(commit.parents.length > 0
          ? [
              {
                group: "open" as const,
                label: "Compare with its parent",
                icon: GitDiffIcon,
                href: `https://code.example.com/relay/compare/${commit.parents[0]}...${commit.id}`,
              },
            ]
          : []),
      ]}
    />
  );
}

/** Years of history: only the rows on screen are laid out. */
function LongHistory(): ReactElement {
  const commits = useMemo(() => makeHistory(50_000, 23), []);
  return (
    <CommitGraph
      card={{ title: "monorepo, 50,000 commits", icon: GitForkIcon, color: "indigo" }}
      commits={commits}
      now={COMMITS_NOW}
      maxHeight={360}
    />
  );
}

/** The commit graph demo, on made-up histories. */
export function CommitGraphDemo() {
  return (
    <Entry
      name="CommitGraph"
      from="@graffiti/charts/commit-graph/CommitGraph.tsx"
      wide
      purpose="Shows a repository’s history as a git client does: branches and merges as lanes beside each commit’s refs, message, author, and time. Lanes keep their color and merges curve in. Click a commit to light its first-parent line and see its detail, use the arrow keys to move (left goes to its parent, right to what it merged), and right-click to go to a parent or copy its SHA. Only the rows on screen are laid out, so long histories scroll smoothly."
      props={[
        [
          "commits",
          "Newest first, every child before its parents, as git log --topo-order gives them",
        ],
        ["now", "What the time marks count back from"],
        ["card, label", "A card with its title, or a name for a graph drawn bare"],
        ["actions", "A commit’s own actions, like opening it on the code host"],
        ["selected, onSelect", "The selected commit, when the page keeps it"],
        ["initialSelected", "The commit selected to start with"],
      ]}
    >
      <Variant label="a team’s repository, 420 commits">
        <TeamHistory />
      </Variant>
      <Variant label="50,000 commits">
        <LongHistory />
      </Variant>
    </Entry>
  );
}
