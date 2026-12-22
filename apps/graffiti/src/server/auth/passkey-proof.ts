import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { IdentityConfirmationPurpose } from "@graffiti/shared/records/enums.ts";
import type { TPasskeyProofRequest } from "@graffiti/shared/types/identity-confirmation.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import { match } from "ts-pattern";

import { assertRateLimit } from "../rate-limit/rate-limit-middleware";
import { passkeyCodeEmailRateLimit } from "../rate-limit/rate-limits";
import {
  confirmWithEmailCode,
  confirmWithPasskey,
  confirmWithPassword,
  createEmailCode,
  getConfirmationMethods,
} from "./identity-confirmation";
import { sendPasskeyCodeEmail } from "./send-passkey-code-email";

type PasskeyProofSubject = ReturnType<typeof getPasskeyProofSubject>;

/**
 * Better Auth's default `freshAge`, after which it refuses to register a passkey.
 */
const FRESH_SESSION_MS = 24 * 60 * 60 * 1000;

/**
 * Whose identity is proved before a passkey is added: the owner's, at this session. Refuses a session Better Auth would
 * refuse at the end, so nobody proves who they are for nothing.
 */
export const getPasskeyProofSubject = (
  viewer: { id: number },
  session: { id: number; createdAt: Date },
  now = new Date(),
) => {
  if (now.getTime() - session.createdAt.getTime() >= FRESH_SESSION_MS) {
    throw new AppError("SESSION_NOT_FRESH", {
      message: "Sign in again to add a passkey",
      statusCode: 403,
    });
  }

  return {
    purpose: IdentityConfirmationPurpose.ADD_PASSKEY,
    userId: viewer.id,
    sessionId: session.id,
  };
};

/**
 * An emailed code is weaker than a password or passkey, so it counts only for someone who has neither.
 */
export const assertMayProveByEmail = async (userId: number) => {
  const { hasPassword, hasPasskey } = await getConfirmationMethods(userId);

  if (hasPassword || hasPasskey) {
    throw new AppError("EMAIL_CODE_NOT_ALLOWED", {
      message: "Confirm with your password or passkey",
      statusCode: 403,
    });
  }
};

type ProvePasskeyOwnerOptions = {
  subject: PasskeyProofSubject;
  proof: TPasskeyProofRequest;
  ip: string | undefined;
};

/**
 * Proves who the signed-in person is, so that one passkey can be added at this session in the next few minutes. Better
 * Auth's registration endpoints ask for it (`guardPasskeyRegistration`).
 */
export const provePasskeyOwner = async ({ subject, proof, ip }: ProvePasskeyOwnerOptions) => {
  await match(proof)
    .with(
      { type: "PASSWORD" },
      async ({ password }) => await confirmWithPassword({ subject, password, ip }),
    )
    .with(
      { type: "PASSKEY" },
      async ({ challengeId, authenticationResponse }) =>
        await confirmWithPasskey({ subject, challengeId, authenticationResponse, ip }),
    )
    .with({ type: "EMAIL_CODE" }, async ({ code }) => {
      await assertMayProveByEmail(subject.userId);
      await confirmWithEmailCode({ subject, code, ip });
    })
    .exhaustive();
};

type SendProofCodeOptions = {
  viewer: Pick<SessionUser, "email" | "name">;
  subject: PasskeyProofSubject;
  ip: string | undefined;
};

/**
 * Emails a code to someone with no password and no passkey, so that finding their open session is not enough to add
 * one.
 */
export const sendProofCode = async ({ viewer, subject, ip }: SendProofCodeOptions) => {
  await assertMayProveByEmail(subject.userId);

  assertRateLimit(
    await passkeyCodeEmailRateLimit.check({
      ip,
      identifier: String(subject.userId),
    }),
  );

  await sendPasskeyCodeEmail({
    email: viewer.email,
    name: viewer.name,
    code: await createEmailCode(subject),
  });
};
