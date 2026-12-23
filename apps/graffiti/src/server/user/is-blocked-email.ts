import { isDisposableEmail } from "@graffiti/server/email/is-disposable-email.ts";

import { getEmailBlocklistDomains } from "../site-settings/get-email-blocklist-domains";

/**
 * Whether the email is on a throwaway-mail domain, or on one an admin has blocked.
 */
export const isBlockedEmail = async (email: string) =>
  isDisposableEmail(email.toLowerCase(), await getEmailBlocklistDomains());
