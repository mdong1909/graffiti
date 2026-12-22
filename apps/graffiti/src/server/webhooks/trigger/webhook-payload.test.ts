import { generateSampleWebhookDocument } from "@graffiti/server/webhooks/trigger/generate-sample-data.ts";
import { WEBHOOK_DOCUMENT_EVENT_TYPES } from "@graffiti/shared/types/webhook-event.ts";
import type { TWebhookDocument } from "@graffiti/shared/types/webhook-payload.ts";
import { ZWebhookDocumentEventSchema } from "@graffiti/shared/types/webhook-payload.ts";
import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";

const ZStoredEventSchema = z.object({
  id: z.string(),
  type: z.string(),
  timestamp: z.string(),
  data: z.looseObject({
    recipients: z.array(z.unknown()),
  }),
});

/**
 * The event as `WebhookCall.requestBody` holds it, so its dates are ISO strings.
 */
const storedEvent = ({
  type = "document.completed",
  data = generateSampleWebhookDocument("document.completed", new Date("2026-12-21T10:00:00.000Z")),
}: {
  type?: string;
  data?: TWebhookDocument;
} = {}) => {
  const body = JSON.stringify({
    id: "evt_abc",
    type,
    timestamp: "2026-12-21T10:00:00.000Z",
    data,
  });

  return ZStoredEventSchema.parse(JSON.parse(body));
};

describe("ZWebhookDocumentEventSchema", () => {
  it("reads a stored document event back with its dates as dates", () => {
    const event = ZWebhookDocumentEventSchema.parse(storedEvent());

    expect(event.id).toBe("evt_abc");
    expect(event.type).toBe("document.completed");
    expect(event.data.envelopeId).toBe("env_123");
    expect(event.data.completedAt).toEqual(new Date("2026-12-21T10:00:00.000Z"));
    expect(event.data.recipients[0].signedAt).toEqual(new Date("2026-12-21T10:00:00.000Z"));
  });

  it("drops fields the document does not carry, such as the removed Recipient alias", () => {
    const stored = storedEvent();

    const event = ZWebhookDocumentEventSchema.parse({
      ...stored,
      data: {
        ...stored.data,
        Recipient: stored.data.recipients,
      },
    });

    expect(event.data).not.toHaveProperty("Recipient");
  });

  it("refuses an external 2FA event, whose stored code is redacted", () => {
    const result = ZWebhookDocumentEventSchema.safeParse({
      id: "evt_abc",
      type: "recipient.external_2fa_requested",
      timestamp: "2026-12-21T10:00:00.000Z",
      data: {
        envelopeId: "env_123",
        recipientId: 1,
        code: "[redacted]",
        expiresAt: "2026-12-21T10:05:00.000Z",
      },
    });

    expect(result.success).toBe(false);
  });

  it("refuses the old body of event, payload and webhookEndpoint", () => {
    const result = ZWebhookDocumentEventSchema.safeParse({
      event: "DOCUMENT_COMPLETED",
      payload: storedEvent().data,
      createdAt: "2026-12-21T10:00:00.000Z",
      webhookEndpoint: "https://example.com/hook",
    });

    expect(result.success).toBe(false);
  });
});

describe("generateSampleWebhookDocument", () => {
  it("builds a valid document for every event a team can pick", () => {
    for (const type of WEBHOOK_DOCUMENT_EVENT_TYPES) {
      const result = ZWebhookDocumentEventSchema.safeParse(
        storedEvent({ type, data: generateSampleWebhookDocument(type) }),
      );

      expect(result.success, type).toBe(true);
    }
  });
});
