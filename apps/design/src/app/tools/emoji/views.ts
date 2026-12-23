// @ts-nocheck -- it reads records, and there is no server to type them yet

import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { view } from "react-fate";

import { PersonAvatarView, PersonNameView } from "../../client/identity/views.ts";
import { toolNotificationsRequest } from "../../client/notificationViews.ts";
import type { Emoji, EmojiCatalog, HomeFeed } from "../../records.ts";

/** Every emoji, for the tool's grid and the picker. */
export const EmojiCatalogView = view<EmojiCatalog>()({
  id: true,
  entries: true,
  canModerate: true,
});

export const emojiCatalogRequest = { emojiCatalog: { view: EmojiCatalogView } } as const;

/** Everything Emoji reads, for its loader and the prefetch on links to it. */
export const emojiPageRequests = definePageRequests(() => ({
  catalog: emojiCatalogRequest,
  notifications: toolNotificationsRequest("emoji"),
}));

/** One emoji's page: its image, names, who added it, what happened to it and what you can do. */
export const EmojiPageView = view<Emoji>()({
  id: true,
  name: true,
  aliases: true,
  animated: true,
  src: true,
  stillSrc: true,
  uploader: PersonNameView,
  uploaderEmail: true,
  createdAt: true,
  uses: true,
  hidden: true,
  bytes: true,
  frames: true,
  reports: true,
  viewerReport: true,
  canEdit: true,
  canModerate: true,
  history: {
    items: {
      node: {
        id: true,
        // Its activity line draws their face and their name.
        actor: { ...PersonAvatarView, ...PersonNameView },
        actorName: true,
        sentence: true,
        target: true,
        at: true,
      },
    },
  },
});

/** An emoji's page, by any of its names or its id. */
export function emojiPageRequest(name: string) {
  return { emoji: { args: { name }, view: EmojiPageView } } as const;
}

/** Everything an emoji's page reads, for its loader and the prefetch on links to it. */
export const emojiDetailPageRequests = definePageRequests((name: string) => ({
  emoji: emojiPageRequest(name),
}));

/** What a pick or a copy changes. */
export const EmojiUsesView = view<Emoji>()({
  id: true,
  uses: true,
});

/** An emoji as the homepage's Emoji panel draws it in its grid. */
const HomeEmojiImageView = {
  items: { node: { id: true, name: true, src: true, stillSrc: true } },
} as const;

/** The homepage's Emoji panel: this week's new emoji, with who added them, and the month's most used. */
export const HomeEmojiView = view<HomeFeed>()({
  id: true,
  freshEmoji: {
    items: {
      node: {
        id: true,
        name: true,
        src: true,
        stillSrc: true,
        createdAt: true,
        uploader: PersonNameView,
      },
    },
  },
  popularEmoji: HomeEmojiImageView,
  recentEmoji: HomeEmojiImageView,
});

/** An emoji's hover card: its image, names and who added it. */
export const EmojiCardView = view<Emoji>()({
  id: true,
  name: true,
  aliases: true,
  animated: true,
  src: true,
  stillSrc: true,
  uploader: PersonNameView,
  renamedFrom: true,
});

/** The hover card of the emoji `name` belongs to, by its name or any alias. */
export function emojiCardRequest(name: string) {
  return { emoji: { args: { name }, view: EmojiCardView } } as const;
}
