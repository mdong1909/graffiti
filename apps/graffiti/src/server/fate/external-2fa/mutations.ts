import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { External2FA } from "@graffiti/lib/server-only/external-2fa/external-2fa";
import { assertRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limit-middleware";
import { testExternal2FAEndpointRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limits";
import { assertTeamManager } from "@graffiti/lib/server-only/team/assert-team-manager";
import { Webhook } from "@graffiti/lib/server-only/webhooks/webhook";
import { ZExternal2FAEndpointDataSchema } from "@graffiti/lib/types/external-2fa-endpoint";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { z } from "zod";

import { readRecord, viewerMutation } from "../define";
import { external2faEndpointDataView, toExternal2faEndpointRecord } from "./types";
import type { External2faEndpoint, External2faEndpointRecord } from "./types";

export type CreatedExternal2faEndpointRecord = {
  /**
   * The endpoint's webhook id.
   */
  id: string;
  /**
   * The signing secret, which only this answer carries.
   */
  secret: string;
  endpoint: External2faEndpointRecord;
};

/**
 * What creating the endpoint answers: the endpoint, and its signing secret once. Never readable by id.
 */
export const createdExternal2faEndpointDataView = dataView<CreatedExternal2faEndpointRecord>(
  "CreatedExternal2faEndpoint",
)({
  id: true,
  secret: true,
  endpoint: external2faEndpointDataView,
});

export type CreatedExternal2faEndpoint = Entity<
  typeof createdExternal2faEndpointDataView,
  "CreatedExternal2faEndpoint",
  { endpoint: External2faEndpoint }
>;

export type External2faEndpointTestRecord = {
  /**
   * The endpoint's webhook id.
   */
  id: string;
  success: boolean;
  /**
   * The HTTP status of the response, or 0 when no response arrived.
   */
  responseCode: number;
};

/**
 * What sending the endpoint a sample request answers. Never readable by id.
 */
export const external2faEndpointTestDataView = dataView<External2faEndpointTestRecord>(
  "External2faEndpointTest",
)({
  id: true,
  success: true,
  responseCode: true,
});

export type External2faEndpointTest = Entity<
  typeof external2faEndpointTestDataView,
  "External2faEndpointTest"
>;

const ZTeamSchema = z.object({
  teamId: z.number().int(),
});

export const ZCreateExternal2faEndpointInputSchema = ZExternal2FAEndpointDataSchema.extend({
  teamId: z.number().int(),
});

export const ZUpdateExternal2faEndpointInputSchema = ZTeamSchema.extend({
  data: ZExternal2FAEndpointDataSchema,
});

export const external2faMutations = {
  "external2faEndpoint.create": viewerMutation({
    type: "CreatedExternal2faEndpoint",
    input: ZCreateExternal2faEndpointInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, webhookUrl } = input;

      await assertTeamManager({
        teamId,
        userId: viewer.id,
      });

      const webhook = await Webhook.create({
        teamId,
        userId: viewer.id,
        webhookUrl,
        events: [External2FA.EVENT_TYPE],
      });

      return await readRecord(
        ctx,
        createdExternal2faEndpointDataView,
        {
          id: webhook.id,
          secret: webhook.secret ?? "",
          endpoint: toExternal2faEndpointRecord(teamId, webhook),
        },
        selection,
      );
    },
  }),

  "external2faEndpoint.update": viewerMutation({
    type: "External2faEndpoint",
    input: ZUpdateExternal2faEndpointInputSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId, data } = input;

      const webhook = await findManagedEndpoint(teamId, viewer.id);

      await Webhook.updateUrl({
        id: webhook.id,
        webhookUrl: data.webhookUrl,
      });

      return await readRecord(
        ctx,
        external2faEndpointDataView,
        toExternal2faEndpointRecord(teamId, {
          ...webhook,
          webhookUrl: data.webhookUrl,
        }),
        selection,
      );
    },
  }),

  "external2faEndpoint.delete": viewerMutation({
    type: "External2faEndpoint",
    input: ZTeamSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId } = input;

      const webhook = await findManagedEndpoint(teamId, viewer.id);

      await Webhook.delete({
        id: webhook.id,
      });

      return await readRecord(
        ctx,
        external2faEndpointDataView,
        toExternal2faEndpointRecord(teamId, webhook),
        selection,
      );
    },
  }),

  "external2faEndpoint.test": viewerMutation({
    type: "External2faEndpointTest",
    input: ZTeamSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      const { teamId } = input;

      assertRateLimit(
        await testExternal2FAEndpointRateLimit.check({
          ip: ctx.metadata.requestMetadata.ipAddress ?? "unknown",
          identifier: String(teamId),
        }),
      );

      const webhook = await findManagedEndpoint(teamId, viewer.id);

      // The recipient ID 0 and the code 000000 belong to no one, so a receiver cannot mistake the sample for a real request.
      const { success, responseCode } = await Webhook.sendSync({
        webhook,
        type: External2FA.EVENT_TYPE,
        data: {
          envelopeId: "envelope_test",
          recipientId: 0,
          code: "000000",
          expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
        },
        timeoutMs: External2FA.DELIVERY_TIMEOUT_MS,
      });

      return await readRecord(
        ctx,
        external2faEndpointTestDataView,
        {
          id: webhook.id,
          success,
          responseCode,
        },
        selection,
      );
    },
  }),
};

const findManagedEndpoint = async (teamId: number, userId: number) => {
  await assertTeamManager({
    teamId,
    userId,
  });

  const webhook = await External2FA.findWebhook({
    teamId,
    includeDisabled: true,
  });

  if (!webhook) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "External 2FA endpoint not found",
    });
  }

  return webhook;
};
