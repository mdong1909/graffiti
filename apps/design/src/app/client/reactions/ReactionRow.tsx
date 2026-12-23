// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useFateAction } from "@graffiti/client/fate/useFateAction.ts";
import { toggleGroups } from "@graffiti/shared/reactions.ts";
import type { ReactionGroup, Reactor } from "@graffiti/shared/reactions.ts";
import { ShellExtra } from "@graffiti/shell/ShellExtra.tsx";
import type { ReactionAddPlacement } from "@graffiti/ui/ReactionChips";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useMemo } from "react";
import { useFateClient, useLiveView, useRequest } from "react-fate";
import type { ViewRef } from "react-fate";

import { getUserUsername } from "../../shared/user.ts";
import type { PersonRef } from "../identity/person.ts";
import { useCurrentUser } from "../useCurrentUser.ts";
import { ReactionChips } from "./ReactionChips.tsx";
import { ReactionsView, reactionsRequest } from "./views.ts";

import classes from "./reactions.module.css";

type Props = {
  /** What the reactions are on (`src/shared/reactions.ts`): `news:blog/<slug>`, `wall:<id>`… */
  target: string;
  /** `xs` on a line of activity or a reply, `sm` under a story or a post. */
  size?: "xs" | "sm";
  /** Where the add button goes (`ReactionAddPlacement`): `before` after a post's Reply, `float` on a line of activity. */
  addAt?: ReactionAddPlacement;
  /** Shows the add button even when nothing is hovered. */
  always?: boolean;
};

/**
 * Reactions on one thing, kept live: a chip per emoji with who used it, tinted where the viewer
 * did, and a button to add one. With no reactions it takes no room, its add button floating on
 * hover (see `ReactionAddPlacement`), unless `always` keeps the button in sight on a line of its
 * own. Loads in the browser after the page; until it has, and when it can't, it draws what it draws
 * with no reactions, so what they're on is never lost with them.
 * Put the row inside an element with the global `reactions-hover` class so its add button shows on hover.
 */
export function ReactionRow(props: Props) {
  return (
    <ShellExtra
      name="Reactions"
      fallback={<ReactionRowPlaceholder always={props.always ?? false} />}
    >
      <Loaded {...props} />
    </ShellExtra>
  );
}

/**
 * The row before its reactions are known: nothing, as a row with no reactions takes no room, or
 * with `always` an empty line as tall as the add button it keeps in sight. For a story drawn as a
 * placeholder, which has no target yet.
 */
export function ReactionRowPlaceholder({ always = false }: { always?: boolean | undefined }) {
  return always ? <div className={classes.reserved} /> : null;
}

function Loaded(props: Props) {
  const request = useMemo(() => reactionsRequest(props.target), [props.target]);
  // What the browser kept shows at once, then the latest replaces it.
  const { reactions } = useRequest(request, { mode: "stale-while-revalidate" });
  return reactions ? <Row {...props} reactions={reactions} /> : null;
}

function Row({
  target,
  size = "sm",
  addAt,
  always = false,
  reactions: ref,
}: Props & { reactions: ViewRef<"Reactions"> }) {
  const record = useLiveView(ReactionsView, ref);
  const fate = useFateClient();
  const { user } = useCurrentUser();
  const viewer = user ? getUserUsername(user) : null;
  // Each click shows at once and goes on its own, so two quick ones both count.
  const react = useFateAction(fate.actions.reactions.toggle.with(ReactionsView), {
    failure: "Couldn’t react. Try again.",
    repeat: "overlap",
  });

  const nodes = record.groups.items.map(({ node }) => node);
  const people = new Map<string, PersonRef>(
    [
      ...nodes.flatMap((group) => group.people.items.map(({ node }) => node)),
      record.viewer,
    ].flatMap((person) => (person ? [[String(person.id), person] as const] : [])),
  );
  const me: Reactor | null = record.viewer && {
    username: String(record.viewer.id),
    name: record.viewer.name ?? String(record.viewer.id),
  };
  const groups: Array<ReactionGroup> = nodes.map((group) => ({
    emoji: group.emoji,
    count: group.count,
    mine: group.mine,
    people: group.people.items.map(({ node }) => ({
      username: String(node.id),
      name: node.name ?? String(node.id),
    })),
  }));

  const toggle = (emoji: string) => {
    if (me) {
      react.run({
        input: { target, emoji },
        // The groups as they'll be, so a failed one goes back by itself.
        optimistic: {
          id: record.id,
          groups: toggleGroups(groups, emoji, me).map((group) => ({
            id: `${target}:${group.emoji}`,
            emoji: group.emoji,
            count: group.count,
            mine: group.mine,
            people: group.people.map(({ username, name }) => ({ id: username, name })),
          })),
        },
      });
    }
  };

  return (
    <ReactionChips
      groups={groups}
      people={people}
      viewer={viewer}
      size={size}
      addAt={addAt}
      always={always}
      error={react.error}
      onToggle={toggle}
    />
  );
}
