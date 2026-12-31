/**
 * Reactions as `ReactionChips` draws them: emoji people put on a post, a story, or a message, and
 * who used each. Plain data and pure functions, for the browser and the server.
 */

/** Someone who reacted. `username` identifies them; `name` is what a tooltip shows. */
export type Reactor = { username: string; name: string };

/** Everyone who reacted with one emoji, in the order they did. */
export type ReactionGroup = {
  emoji: string;
  count: number;
  /** The viewer is among them. */
  mine: boolean;
  people: Array<Reactor>;
};

/** `people` with the viewer moved to the front, the rest in their order. Usernames ignore case. */
export function viewerFirst<T extends Reactor>(
  people: ReadonlyArray<T>,
  viewer: string | null,
): Array<T> {
  const me = viewer?.toLowerCase() ?? null;
  return [
    ...people.filter((person) => person.username.toLowerCase() === me),
    ...people.filter((person) => person.username.toLowerCase() !== me),
  ];
}

/** Whether `person` is the viewer. Usernames ignore case. */
export function isViewer(person: Reactor, viewer: string | null): boolean {
  return viewer !== null && person.username.toLowerCase() === viewer.toLowerCase();
}

/**
 * Who reacted, in a few words: "Priya Raman and Tomás Díaz"… up to three names, then how many
 * more: "Mei Chen, Priya Raman, and 41 others". The viewer comes first, by their own full name
 * like everyone else's, never "You".
 */
export function reactorNames(people: ReadonlyArray<Reactor>, viewer: string | null): string {
  const names = viewerFirst(people, viewer).map((person) => person.name);
  if (names.length <= 2) {
    return names.join(" and ");
  }
  if (names.length === 3) {
    return `${names[0]}, ${names[1]}, and ${names[2]}`;
  }
  const others = names.length - 2;
  return `${names[0]}, ${names[1]}, and ${others} others`;
}

/**
 * `groups` after `viewer` toggles `emoji`, for showing a click before the server answers: their
 * reaction comes off a group that has it, a new group goes last, and an emptied one goes away.
 */
export function toggleGroups(
  groups: ReadonlyArray<ReactionGroup>,
  emoji: string,
  viewer: Reactor,
): Array<ReactionGroup> {
  const index = groups.findIndex((group) => group.emoji === emoji);
  const group = groups[index];
  if (!group) {
    return [...groups, { emoji, count: 1, mine: true, people: [viewer] }];
  }
  const people = group.mine
    ? group.people.filter((person) => !isViewer(person, viewer.username))
    : [...group.people, viewer];
  if (people.length === 0) {
    return groups.filter((_, at) => at !== index);
  }
  return groups.map((each, at) =>
    at === index ? { ...each, people, count: people.length, mine: !group.mine } : each,
  );
}

/** What someone can react with. Reactions stored before one is taken out are still shown. */
export const REACTION_EMOJI = ["👍", "✅", "👀", "❤️", "🎉", "🙏", "😂", "😢"] as const;

export type ReactionEmoji = (typeof REACTION_EMOJI)[number];

/** One person's reaction, as it's stored. */
export type GivenReaction = { emoji: string; userId: number; name: string };

/** What the viewer's press of an emoji does, or null when it's one that can't be given any more. */
export const toggleReaction = (
  reactions: ReadonlyArray<GivenReaction>,
  picked: string,
  viewer: Omit<GivenReaction, "emoji">,
) => {
  const emoji = REACTION_EMOJI.find((each) => each === picked);

  if (!emoji) {
    return null;
  }

  const others = reactions.filter((each) => each.emoji !== emoji || each.userId !== viewer.userId);
  const isOn = others.length === reactions.length;

  return {
    emoji,
    isOn,
    shown: isOn ? [...others, { emoji, ...viewer }] : others,
  };
};

/** Reactions by their emoji, in the order each was first given. */
export const groupReactions = (
  reactions: ReadonlyArray<GivenReaction>,
  viewerId: number,
): Array<ReactionGroup> =>
  [...new Set(reactions.map(({ emoji }) => emoji))].map((emoji) => {
    const given = reactions.filter((each) => each.emoji === emoji);

    return {
      emoji,
      count: given.length,
      mine: given.some(({ userId }) => userId === viewerId),
      people: given.map(({ userId, name }) => ({ username: String(userId), name })),
    };
  });
