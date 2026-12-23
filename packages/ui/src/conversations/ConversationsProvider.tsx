import {
  ConversationSlotsContext,
  ConversationViewsContext,
} from "@graffiti/client/conversations/slots.ts";
import type { ConversationSlots } from "@graffiti/client/conversations/slots.ts";
import { DEFAULT_CONVERSATION_VIEWS } from "@graffiti/client/conversations/views.ts";
import type { ConversationViews } from "@graffiti/client/conversations/views.ts";
import type { ReactNode } from "react";

/**
 * Gives every conversation under it the app's slots (`ConversationSlots`): its mutations, editor,
 * people, Markdown, and reactions, and the views its threads read (`createConversationViews`),
 * the package's own by default. Put it once near the root, with `slots` and `views` kept stable.
 */
export function ConversationsProvider({
  slots,
  views = DEFAULT_CONVERSATION_VIEWS,
  children,
}: {
  slots: ConversationSlots;
  views?: ConversationViews | undefined;
  children: ReactNode;
}) {
  return (
    <ConversationSlotsContext value={slots}>
      <ConversationViewsContext value={views}>{children}</ConversationViewsContext>
    </ConversationSlotsContext>
  );
}
