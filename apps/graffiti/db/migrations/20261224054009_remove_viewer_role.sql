-- void:allow-destructive
-- The check compares the role with a value of the old type, so it can't stay while the column changes type.
ALTER TABLE "Recipient" DROP CONSTRAINT "Recipient_signingOrder_required_check";--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" SET DATA TYPE text;--> statement-breakpoint
-- On a draft, a viewer now gets a copy, and is marked as done like anyone who does.
UPDATE "Recipient" SET "role" = 'CC', "signingStatus" = 'SIGNED', "sendStatus" = 'SENT'
FROM "Envelope"
WHERE "Envelope"."id" = "Recipient"."envelopeId" AND "Envelope"."status" = 'DRAFT' AND "Recipient"."role" = 'VIEWER';--> statement-breakpoint
-- On a document already sent, a viewer becomes a signer with nothing to fill in. Nobody acts for someone who only gets
-- a copy, so the document would wait for them forever, and the certificate would leave out one who has acted.
UPDATE "Recipient" SET "role" = 'SIGNER' WHERE "role" = 'VIEWER';--> statement-breakpoint
UPDATE "TeamGlobalSettings" SET "defaultRecipients" = (
	SELECT jsonb_agg(
		CASE WHEN "entry"->>'role' = 'VIEWER' THEN jsonb_set("entry", '{role}', '"CC"') ELSE "entry" END
		ORDER BY "position"
	)
	FROM jsonb_array_elements("defaultRecipients") WITH ORDINALITY AS "entries" ("entry", "position")
)
WHERE "defaultRecipients" @> '[{"role": "VIEWER"}]';--> statement-breakpoint
DROP TYPE "public"."RecipientRole";--> statement-breakpoint
CREATE TYPE "public"."RecipientRole" AS ENUM('CC', 'SIGNER');--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" SET DATA TYPE "public"."RecipientRole" USING "role"::"public"."RecipientRole";--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" SET DEFAULT 'SIGNER';--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_signingOrder_required_check" CHECK ("Recipient"."role" = 'CC' OR "Recipient"."signingOrder" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "allowDictateNextSigner";
