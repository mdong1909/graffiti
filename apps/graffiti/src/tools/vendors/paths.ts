import {
  conversationKey,
  parseConversationKey,
} from "@graffiti/shared/conversations/conversations.ts";

export const VENDORS_PATH = "/vendors";

/** The query parameter naming the vendor that's open. */
export const OPEN_VENDOR_PARAM = "vendor";

export const formatVendorPath = (id: string) => `${VENDORS_PATH}?${OPEN_VENDOR_PARAM}=${id}`;

/** Where a vendor's page has what people said about it. */
export const COMMENTS_ANCHOR = "comments";

/** What a vendor's conversation is asked for by (`@graffiti/shared/conversations/conversations.ts`). */
export const formatConversationKey = (vendorId: string) =>
  conversationKey({ kind: VENDOR_KIND, id: vendorId });

/** The vendor a conversation is about, or null when it's no vendor's. */
export const parseVendorConversation = (key: string) => {
  const subject = parseConversationKey(key);

  return subject?.kind === VENDOR_KIND ? subject.id : null;
};

const VENDOR_KIND = "vendor";
