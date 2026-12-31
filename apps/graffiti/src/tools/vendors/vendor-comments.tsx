import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { PagePart } from "@graffiti/shell/PagePart.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import {
  ConversationSkeleton,
  ConversationsProvider,
  ConversationThread,
} from "@graffiti/ui/conversations";
import { CommentPeopleContext } from "@graffiti/ui/conversations/PlainComments";
import { Section } from "@graffiti/ui/Section";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { useRequest, useView } from "react-fate";

import { useSession } from "../../client/auth/session";
import { useReadWhileOpen } from "../../client/notifications/notifications-provider";
import { COMMENTS_ANCHOR } from "./paths";
import { CommentReactionsContext, useConversationSlots } from "./use-conversation-slots";
import { CONVERSATION_VIEWS, ConversationPeopleView, vendorCommentsRequest } from "./views";

type VendorCommentsProps = {
  vendorId: string;
  vendorName: string;
};

/** What the estate's own people say about a vendor, which its contractors never see. Loads after the page. */
export const VendorComments = ({ vendorId, vendorName }: VendorCommentsProps) => {
  const slots = useConversationSlots();

  useReadWhileOpen(`vendor:${vendorId}`);

  return (
    <ConversationsProvider slots={slots} views={CONVERSATION_VIEWS}>
      <PagePart
        name="Vendor comments"
        request={vendorCommentsRequest(vendorId)}
        resetKey={vendorId}
        clientOnly
        detail="none"
        missing="Comments"
        frame={(row) => <CommentsFrame>{row}</CommentsFrame>}
        fallback={
          <CommentsFrame>
            <ConversationSkeleton audience={AUDIENCE} />
          </CommentsFrame>
        }
      >
        <Comments vendorId={vendorId} vendorName={vendorName} />
      </PagePart>
    </ConversationsProvider>
  );
};

const Comments = ({ vendorId, vendorName }: VendorCommentsProps) => {
  const { user } = useSession();
  const request = useMemo(() => vendorCommentsRequest(vendorId), [vendorId]);
  // What was read before shows at once, then the latest replaces it.
  const { conversation } = useRequest(request, { mode: "stale-while-revalidate" });
  const known = useView(ConversationPeopleView, conversation);

  // Null for a vendor that was merged or deleted meanwhile.
  if (!conversation || !known) {
    return null;
  }

  const people = known.people.map(({ userId, name, avatarImageId }) => ({
    id: String(userId),
    name,
    isViewer: userId === user.id,
    face: <AccountAvatar name={name} src={formatAvatarUrl(avatarImageId)} size={28} />,
  }));

  return (
    <CommentPeopleContext value={people}>
      <CommentReactionsContext value={{ conversation: known.id, reactions: known.reactions }}>
        <ConversationThread
          conversation={conversation}
          name={`Comments on ${vendorName}`}
          owner={null}
          placeholder={`Comment on ${vendorName}…`}
          audience={AUDIENCE}
          nouns={{
            subject: "this vendor",
            thread: "the comments",
          }}
          frame={CommentsFrame}
        />
      </CommentReactionsContext>
    </CommentPeopleContext>
  );
};

const CommentsFrame = ({ children }: { children: ReactNode }) => (
  <Section id={COMMENTS_ANCHOR} title="Comments">
    {children}
  </Section>
);

const AUDIENCE = "Everyone but contractors";
