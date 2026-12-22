-- void:allow-destructive
ALTER TABLE "Envelope" DROP CONSTRAINT "Envelope_userId_user_id_fk";
--> statement-breakpoint
ALTER TABLE "Folder" DROP CONSTRAINT "Folder_userId_user_id_fk";
--> statement-breakpoint
ALTER TABLE "TeamMember" DROP CONSTRAINT "TeamMember_userId_user_id_fk";
--> statement-breakpoint
ALTER TABLE "Team" DROP CONSTRAINT "Team_ownerUserId_user_id_fk";
--> statement-breakpoint
ALTER TABLE "TeamMemberInvite" ADD COLUMN "expiresAt" timestamp (3);--> statement-breakpoint
UPDATE "TeamMemberInvite" SET "expiresAt" = "createdAt" + interval '7 days';--> statement-breakpoint
ALTER TABLE "TeamMemberInvite" ALTER COLUMN "expiresAt" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamMember" ADD COLUMN "endedAt" timestamp (3);--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Folder" ADD CONSTRAINT "Folder_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_ownerUserId_user_id_fk" FOREIGN KEY ("ownerUserId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" DROP COLUMN "type";--> statement-breakpoint
DROP TYPE "public"."TeamType";