ALTER TYPE "public"."FileCategoryStatus" ADD VALUE 'UNSURE';--> statement-breakpoint
ALTER TABLE "FileVersion" ADD COLUMN "sampleKey" text;