ALTER TABLE "File" ADD COLUMN "deletedAt" timestamp (3);--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "deletedById" integer;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_deletedById_user_id_fk" FOREIGN KEY ("deletedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "File_deletedAt_idx" ON "File" USING btree ("deletedAt");--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_deleted_check" CHECK (("File"."deletedAt" IS NULL) = ("File"."deletedById" IS NULL));--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_signedStays_check" CHECK ("File"."deletedAt" IS NULL OR "File"."signedAt" IS NULL);