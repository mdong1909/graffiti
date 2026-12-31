import { createConversationViews } from "@graffiti/client/conversations/views.ts";
import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type {
  Comment,
  CommentAuthor,
  Conversation,
  Vendor,
  VendorsPage,
} from "../../server/fate/server";
import { formatConversationKey } from "./paths";

export const VendorView = view<Vendor>()({
  id: true,
  name: true,
  uen: true,
  logoImageId: true,
  aliases: true,
  archivedOn: true,
  categories: true,
  contacts: true,
  history: true,
  bidUen: true,
  canDelete: true,
  access: true,
});

export const VendorListView = {
  items: {
    node: VendorView,
  },
} as const;

export const VendorsPageView = view<VendorsPage>()({
  id: true,
  vendors: VendorListView,
  categories: true,
  projects: true,
  contractorVendorIds: true,
});

export const vendorsRequest = () =>
  ({
    vendors: {
      view: VendorsPageView,
    },
  }) as const;

export const vendorsPageRequests = definePageRequests(() => ({
  vendors: vendorsRequest(),
}));

export const CommentAuthorView = view<CommentAuthor>()({
  id: true,
  avatarImageId: true,
});

/** What the shared thread reads. */
export const CONVERSATION_VIEWS = createConversationViews(CommentAuthorView);

/** The shared thread's own views, for the app's records: what its writes bring back. */
export const VendorCommentView = view<Comment>()({
  ...CONVERSATION_VIEWS.CommentView,
});

export const VendorReplyView = view<Comment>()({
  ...CONVERSATION_VIEWS.CommentEntryView,
});

export const VendorConversationView = view<Conversation>()({
  ...CONVERSATION_VIEWS.ConversationView,
});

/** What a press of an emoji changes. */
export const ConversationReactionsView = view<Conversation>()({
  id: true,
  reactions: true,
});

/** What the thread is told beside its comments. */
export const ConversationPeopleView = view<Conversation>()({
  id: true,
  reactions: true,
  people: true,
});

/** What people said about a vendor. */
export const vendorCommentsRequest = (vendorId: string) =>
  ({
    conversation: {
      args: {
        key: formatConversationKey(vendorId),
      },
      view: {
        ...CONVERSATION_VIEWS.ConversationView,
        ...ConversationPeopleView,
      },
    },
  }) as const;
