-- void:allow-destructive
ALTER TABLE "Counter" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "Counter" CASCADE;--> statement-breakpoint
ALTER TABLE "Envelope" DROP CONSTRAINT "Envelope_secondaryId_unique";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "secondaryId";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "templateId";