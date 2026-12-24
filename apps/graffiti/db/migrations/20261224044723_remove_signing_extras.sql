-- void:allow-destructive
DROP TABLE "DocumentShareLink" CASCADE;--> statement-breakpoint
DROP TABLE "EnvelopeAttachment" CASCADE;--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "redirectUrl";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "externalId";--> statement-breakpoint
ALTER TABLE "TeamMonthlyStat" DROP COLUMN "emailReports";
