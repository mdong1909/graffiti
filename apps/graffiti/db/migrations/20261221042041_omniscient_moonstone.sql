-- void:allow-destructive
ALTER TABLE "Recipient" DROP COLUMN "expired";--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_signingOrder_required_check" CHECK ("Recipient"."role" = 'CC' OR "Recipient"."signingOrder" IS NOT NULL);