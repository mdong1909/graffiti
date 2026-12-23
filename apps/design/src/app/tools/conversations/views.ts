import { conversationRequest } from "@graffiti/client/conversations/views.ts";
import { createConversationViews } from "@graffiti/ui/conversations";

import { PersonAvatarView, PersonNameView } from "../../client/identity/views.ts";

/**
 * Graffiti's conversation views: the package's (`@graffiti/ui/conversations`), each comment's
 * author and each person chosen read as a `Person` with what `PersonAvatar` and `PersonName`
 * draw. `ConversationsProvider`, the mutations, and the pages' requests all select with these.
 */
export const CONVERSATION_VIEWS = createConversationViews({
  ...PersonAvatarView,
  ...PersonNameView,
});

/** One conversation by its key, as `Conversation` reads it and a page prefetches it. */
export function wallRequest(key: string) {
  return conversationRequest(key, CONVERSATION_VIEWS.ConversationView);
}
