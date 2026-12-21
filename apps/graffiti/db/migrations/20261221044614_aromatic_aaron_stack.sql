-- void:allow-destructive
ALTER TABLE "Signature" DROP CONSTRAINT "Signature_fieldId_Field_id_fk";--> statement-breakpoint
ALTER TABLE "Field" DROP CONSTRAINT "Field_secondaryId_unique";--> statement-breakpoint
ALTER TABLE "Field" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
DROP SEQUENCE IF EXISTS "Field_id_seq";--> statement-breakpoint
ALTER TABLE "Field" ALTER COLUMN "id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "Signature" ALTER COLUMN "fieldId" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "Field" DROP COLUMN "secondaryId";--> statement-breakpoint
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_fieldId_Field_id_fk" FOREIGN KEY ("fieldId") REFERENCES "public"."Field"("id") ON DELETE cascade ON UPDATE cascade;
