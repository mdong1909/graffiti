import type { ZPasskeyChallengeResponseSchema } from "@graffiti/shared/types/identity-confirmation.ts";
import { startAuthentication } from "@simplewebauthn/browser";
import type { z } from "zod";

type PasskeyChallenge = z.infer<typeof ZPasskeyChallengeResponseSchema>;

type RequestOptions = Parameters<typeof startAuthentication>[0]["optionsJSON"];

/**
 * Shows the browser's passkey prompt for a challenge from the server and answers what proves it. Throws the browser's
 * own error when the prompt is dismissed, which `isPasskeyPromptError` recognises.
 */
export const askForPasskey = async ({ challengeId, options }: PasskeyChallenge) => {
  const optionsJSON: RequestOptions = options;

  return {
    type: "PASSKEY" as const,
    challengeId,
    authenticationResponse: await startAuthentication({ optionsJSON }),
  };
};

/**
 * Whether the passkey prompt itself failed: dismissed, timed out, or no passkey on this device.
 */
export const isPasskeyPromptError = (error: unknown) =>
  error instanceof Error && ["NotAllowedError", "AbortError", "WebAuthnError"].includes(error.name);
