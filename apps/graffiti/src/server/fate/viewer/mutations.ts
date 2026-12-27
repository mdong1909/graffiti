import { ZConfirmEmailChangeSchema as ZConfirmEmailChangeInputSchema } from "@graffiti/shared/types/auth/email-change.ts";
import { ZPasskeyProofRequestSchema } from "@graffiti/shared/types/identity-confirmation.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ZPhoneNumberSchema } from "@graffiti/shared/types/phone-number.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { confirmEmailChange } from "../../auth/email-change";
import { createPasskeyChallenge } from "../../auth/identity-confirmation";
import { getPasskeyProofSubject, provePasskeyOwner, sendProofCode } from "../../auth/passkey-proof";
import { updateProfile } from "../../user/update-profile";
import { requireContextSession } from "../context";
import { readRecord, viewerMutation } from "../define";
import { passkeyProofDataView, readPasskeyProof, viewerDataView } from "./types";

export type PasskeyChallengeRecord = {
  id: string;
  /**
   * The WebAuthn request options as JSON text, which the browser checks itself.
   */
  options: string;
};

/**
 * What one of the viewer's passkeys has to answer. Not a stored record: never readable by id.
 */
export const passkeyChallengeDataView = dataView<PasskeyChallengeRecord>("PasskeyChallenge")({
  id: true,
  options: true,
});

export type PasskeyChallenge = Entity<typeof passkeyChallengeDataView, "PasskeyChallenge">;

export const ZUpdateProfileInputSchema = z
  .object({
    name: ZNameSchema.optional(),
    signature: z.string().optional(),
    whatsappNumber: ZPhoneNumberSchema.optional(),
  })
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: "Nothing to change",
  });

export const viewerMutations = {
  "viewer.confirmEmailChange": viewerMutation({
    type: "Viewer",
    input: ZConfirmEmailChangeInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const user = await confirmEmailChange({
        userId: viewer.id,
        sessionId: requireContextSession(ctx).id,
        proof: input,
        metadata: ctx.metadata,
      });
      return await readRecord(ctx, viewerDataView, { ...user, teamSession: null }, selection);
    },
  }),

  "viewer.updateProfile": viewerMutation({
    type: "Viewer",
    input: ZUpdateProfileInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { name } = await updateProfile({
        ...input,
        userId: viewer.id,
        requestMetadata: ctx.metadata,
      });

      return await readRecord(
        ctx,
        viewerDataView,
        {
          id: viewer.id,
          name,
          email: viewer.email,
          teamSession: null,
        },
        selection,
      );
    },
  }),

  "passkeyProof.createChallenge": viewerMutation({
    type: "PasskeyChallenge",
    input: z.object({}),
    resolve: async ({ ctx, viewer, selection }) => {
      const { challengeId, options } = await createPasskeyChallenge(
        getPasskeyProofSubject(viewer, requireContextSession(ctx)),
      );

      return await readRecord(
        ctx,
        passkeyChallengeDataView,
        {
          id: challengeId,
          options: JSON.stringify(options),
        },
        selection,
      );
    },
  }),

  "passkeyProof.sendCode": viewerMutation({
    type: "PasskeyProof",
    input: z.object({}),
    resolve: async ({ ctx, viewer, selection }) => {
      await sendProofCode({
        viewer,
        subject: getPasskeyProofSubject(viewer, requireContextSession(ctx)),
        ip: ctx.metadata.requestMetadata.ipAddress,
      });

      return await readRecord(
        ctx,
        passkeyProofDataView,
        await readPasskeyProof(viewer.id),
        selection,
      );
    },
  }),

  "passkeyProof.confirm": viewerMutation({
    type: "PasskeyProof",
    input: ZPasskeyProofRequestSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await provePasskeyOwner({
        subject: getPasskeyProofSubject(viewer, requireContextSession(ctx)),
        proof: input,
        ip: ctx.metadata.requestMetadata.ipAddress,
      });

      return await readRecord(
        ctx,
        passkeyProofDataView,
        await readPasskeyProof(viewer.id),
        selection,
      );
    },
  }),
};
