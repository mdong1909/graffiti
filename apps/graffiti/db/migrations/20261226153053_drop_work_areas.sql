-- void:allow-destructive
-- Areas of work became categories in `20261225061628_file_categories.sql`, which copied them and the files in them.
-- The columns go first, so the table is dropped only if nothing else points at it.
ALTER TABLE "File" DROP COLUMN "areaId";--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "areaSetBy";--> statement-breakpoint
DROP TABLE "WorkArea";
