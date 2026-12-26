-- void:allow-destructive
-- Files no longer have a first or last day, nor an end someone marks. What was saved of them goes for good, as the owner
-- decided on 2026-12-26. The `files.ended` events stay, since none can be deleted, but nothing shows them.
ALTER TABLE "File" DROP CONSTRAINT "File_dates_check";--> statement-breakpoint
ALTER TABLE "File" DROP CONSTRAINT "File_datesConfirmed_check";--> statement-breakpoint
ALTER TABLE "File" DROP CONSTRAINT "File_ended_check";--> statement-breakpoint
ALTER TABLE "File" DROP CONSTRAINT "File_datesConfirmedById_user_id_fk";
--> statement-breakpoint
ALTER TABLE "File" DROP CONSTRAINT "File_endedById_user_id_fk";
--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "startsOn";--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "endsOn";--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "datesSetBy";--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "datesConfirmedAt";--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "datesConfirmedById";--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "endedAt";--> statement-breakpoint
ALTER TABLE "File" DROP COLUMN "endedById";