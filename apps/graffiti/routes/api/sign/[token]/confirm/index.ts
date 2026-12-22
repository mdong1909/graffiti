import {
  ZConfirmSigningRequestSchema,
  ZConfirmSigningResponseSchema,
} from "@graffiti/shared/types/identity-confirmation.ts";

import { confirmWithPasskey, confirmWithPassword } from "~/server/auth/identity-confirmation";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";
import { getSigningSubject } from "~/tools/esignature/signing/signing-confirmation.server";

/**
 * Checks the password or passkey of a signer with an account. Answers `{ confirmationId }`, which completes this
 * recipient's signing once, from this session, within a few minutes.
 */
export const POST = defineSignTokenHandler(
  ZConfirmSigningRequestSchema,
  async ({ input, recipient, viewer, requestMetadata }) => {
    const subject = getSigningSubject(recipient, viewer);
    const ip = requestMetadata.ipAddress ?? "unknown";

    return ZConfirmSigningResponseSchema.parse(
      input.type === "PASSWORD"
        ? await confirmWithPassword({
            subject,
            password: input.password,
            ip,
          })
        : await confirmWithPasskey({
            subject,
            challengeId: input.challengeId,
            authenticationResponse: input.authenticationResponse,
            ip,
          }),
    );
  },
);
