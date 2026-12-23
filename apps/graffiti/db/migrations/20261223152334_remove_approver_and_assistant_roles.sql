-- void:allow-destructive
-- The check compares the role with a value of the old type, so it can't stay while the column changes type.
ALTER TABLE "Recipient" DROP CONSTRAINT "Recipient_signingOrder_required_check";--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" SET DATA TYPE text;--> statement-breakpoint
-- Approvers and assistants could go without a signature, which a signer can't. One with nothing to fill in becomes a
-- viewer, who must still act before the document completes; one with fields becomes a signer, because a viewer can't
-- have any.
UPDATE "Recipient" SET "role" = CASE
	WHEN EXISTS (SELECT 1 FROM "Field" WHERE "Field"."recipientId" = "Recipient"."id") THEN 'SIGNER'
	ELSE 'VIEWER'
END
WHERE "role" IN ('APPROVER', 'ASSISTANT');--> statement-breakpoint
UPDATE "TeamGlobalSettings" SET "defaultRecipients" = (
	SELECT jsonb_agg(
		CASE WHEN "entry"->>'role' IN ('APPROVER', 'ASSISTANT') THEN jsonb_set("entry", '{role}', '"VIEWER"') ELSE "entry" END
		ORDER BY "position"
	)
	FROM jsonb_array_elements("defaultRecipients") WITH ORDINALITY AS "entries" ("entry", "position")
)
WHERE "defaultRecipients" @> '[{"role": "APPROVER"}]' OR "defaultRecipients" @> '[{"role": "ASSISTANT"}]';--> statement-breakpoint
DROP TYPE "public"."RecipientRole";--> statement-breakpoint
CREATE TYPE "public"."RecipientRole" AS ENUM('CC', 'SIGNER', 'VIEWER');--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" SET DATA TYPE "public"."RecipientRole" USING "role"::"public"."RecipientRole";--> statement-breakpoint
ALTER TABLE "Recipient" ALTER COLUMN "role" SET DEFAULT 'SIGNER';--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_signingOrder_required_check" CHECK ("Recipient"."role" = 'CC' OR "Recipient"."signingOrder" IS NOT NULL);
