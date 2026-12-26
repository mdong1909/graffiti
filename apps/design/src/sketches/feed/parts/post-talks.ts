import type { ReactionGroup } from "@graffiti/shared/reactions.ts";

import { VIEWER } from "../../../estate/settings/people";

type Comment = {
  id: string;
  author: string;
  text: string;
  minutesAgo: number;
  reactions?: ReadonlyArray<ReactionGroup>;
};

export type Talk = {
  reactions: ReadonlyArray<ReactionGroup>;
  /** The earliest first. */
  comments: ReadonlyArray<Comment>;
};

const DAY = 24 * 60;

const CASEY = "Casey Example";
const TESTY = "Testy Placeholder";
const SAMPLE = "Sample von Demo";

const react = (emoji: string, ...names: Array<string>): ReactionGroup => ({
  emoji,
  count: names.length,
  mine: names.includes(VIEWER),
  people: names.map((name) => ({ username: name, name })),
});

export const NO_TALK: Talk = {
  reactions: [],
  comments: [],
};

/** What people have said under each post, by the id of its last event. */
export const SAMPLE_TALK: Readonly<Record<string, Talk>> = {
  "8": {
    reactions: [react("👍", CASEY, TESTY, VIEWER), react("🎉", SAMPLE, CASEY)],
    comments: [
      { id: "a", author: TESTY, text: "Do they start on 1 January or the Monday?", minutesAgo: 3 },
      {
        id: "b",
        author: CASEY,
        text: "The 1st. Six cleaners from day one.",
        minutesAgo: 2,
        reactions: [react("👍", TESTY, VIEWER), react("🎉", SAMPLE)],
      },
    ],
  },
  "opened-42": {
    reactions: [react("🙏", TESTY), react("👀", CASEY, SAMPLE)],
    comments: [
      {
        id: "a",
        author: CASEY,
        text: "Signed. Can they come before New Year?",
        minutesAgo: 150,
      },
      {
        id: "b",
        author: TESTY,
        text: "I’ve asked them. They’ll call back today.",
        minutesAgo: 120,
        reactions: [react("🙏", CASEY)],
      },
    ],
  },
  "5": {
    reactions: [react("👀", SAMPLE)],
    comments: [
      { id: "a", author: TESTY, text: "Which line is different?", minutesAgo: DAY - 20 },
      { id: "b", author: CASEY, text: "Tree pruning. It was in the quote.", minutesAgo: DAY - 40 },
      {
        id: "c",
        author: VIEWER,
        text: "I’ll ask them for a corrected contract.",
        minutesAgo: DAY - 60,
      },
    ],
  },
  "done-36": {
    reactions: [react("❤️", CASEY, SAMPLE, VIEWER)],
    comments: [],
  },
};
