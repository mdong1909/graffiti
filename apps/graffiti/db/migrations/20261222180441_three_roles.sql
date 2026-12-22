-- void:allow-destructive
ALTER TABLE "TeamMemberInvite" ALTER COLUMN "role" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "TeamMember" ALTER COLUMN "role" SET DATA TYPE text;--> statement-breakpoint
-- Only the owner and someone who could already open the admin pages become admins. Everyone else keeps no more than
-- they had: ADMIN and MANAGER become agents, who send documents but no longer manage people, and MEMBER becomes council.
UPDATE "TeamMember" SET "role" = CASE
	WHEN EXISTS (
		SELECT 1 FROM "Team"
		WHERE "Team"."id" = "TeamMember"."teamId" AND "Team"."ownerUserId" = "TeamMember"."userId"
	) THEN 'ADMIN'
	WHEN "TeamMember"."endedAt" IS NULL AND EXISTS (
		SELECT 1 FROM "user"
		WHERE "user"."id" = "TeamMember"."userId" AND 'admin' = ANY (string_to_array(replace("user"."role", ' ', ''), ','))
	) THEN 'ADMIN'
	WHEN "role" IN ('ADMIN', 'MANAGER') THEN 'AGENT'
	ELSE 'COUNCIL'
END;--> statement-breakpoint
UPDATE "TeamMemberInvite" SET "role" = CASE WHEN "role" IN ('ADMIN', 'MANAGER') THEN 'AGENT' ELSE 'COUNCIL' END;--> statement-breakpoint
UPDATE "user" SET "role" = 'user' WHERE "role" IS DISTINCT FROM 'user';--> statement-breakpoint
DROP TYPE "public"."TeamMemberRole";--> statement-breakpoint
CREATE TYPE "public"."TeamMemberRole" AS ENUM('ADMIN', 'AGENT', 'COUNCIL');--> statement-breakpoint
ALTER TABLE "TeamMemberInvite" ALTER COLUMN "role" SET DATA TYPE "public"."TeamMemberRole" USING "role"::"public"."TeamMemberRole";--> statement-breakpoint
ALTER TABLE "TeamMember" ALTER COLUMN "role" SET DATA TYPE "public"."TeamMemberRole" USING "role"::"public"."TeamMemberRole";--> statement-breakpoint
ALTER TABLE "Envelope" DROP COLUMN "visibility";--> statement-breakpoint
ALTER TABLE "Folder" DROP COLUMN "visibility";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "documentVisibility";--> statement-breakpoint
DROP TYPE "public"."DocumentVisibility";