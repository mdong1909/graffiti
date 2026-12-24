-- void:allow-destructive
ALTER TABLE "Field" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
-- A free signature was signed the same way as a signature, but had no settings, and a signature can't be sent without them.
UPDATE "Field" SET "type" = 'SIGNATURE', "fieldMeta" = '{"type": "signature", "fontSize": 18}' WHERE "type" = 'FREE_SIGNATURE';--> statement-breakpoint
DROP TYPE "public"."FieldType";--> statement-breakpoint
CREATE TYPE "public"."FieldType" AS ENUM('SIGNATURE', 'INITIALS', 'NAME', 'EMAIL', 'DATE', 'TEXT', 'CHECKBOX');--> statement-breakpoint
ALTER TABLE "Field" ALTER COLUMN "type" SET DATA TYPE "public"."FieldType" USING "type"::"public"."FieldType";--> statement-breakpoint
-- A template is a draft that was never sent, so without its type it becomes an ordinary draft.
DROP INDEX "Envelope_type_idx";--> statement-breakpoint
ALTER TABLE "DocumentMeta" DROP COLUMN "language";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "type";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "source";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "templateType";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "publicTitle";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "publicDescription";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "documentLanguage";--> statement-breakpoint
DROP TYPE "public"."DocumentSource";--> statement-breakpoint
DROP TYPE "public"."EnvelopeType";--> statement-breakpoint
DROP TYPE "public"."TemplateType";