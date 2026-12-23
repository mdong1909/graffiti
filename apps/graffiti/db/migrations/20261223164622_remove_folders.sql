-- void:allow-destructive
ALTER TABLE "Envelope" DROP CONSTRAINT "Envelope_folderId_Folder_id_fk";--> statement-breakpoint
DROP INDEX "Envelope_folderId_idx";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "folderId";--> statement-breakpoint
DROP TABLE "Folder";--> statement-breakpoint
DROP TYPE "public"."FolderType";