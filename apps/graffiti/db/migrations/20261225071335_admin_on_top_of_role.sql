ALTER TABLE "TeamMemberInvite" ADD COLUMN "isAdmin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamMember" ADD COLUMN "isAdmin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamMemberInvite" ALTER COLUMN "role" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "TeamMember" ALTER COLUMN "role" SET DATA TYPE text;--> statement-breakpoint
-- Admin was a role of its own. Those who had it, or were invited to it, become agents who are admins.
UPDATE "TeamMemberInvite" SET "isAdmin" = true, "role" = 'AGENT' WHERE "role" = 'ADMIN';--> statement-breakpoint
UPDATE "TeamMember" SET "isAdmin" = true, "role" = 'AGENT' WHERE "role" = 'ADMIN';--> statement-breakpoint
DROP TYPE "public"."TeamMemberRole";--> statement-breakpoint
CREATE TYPE "public"."TeamMemberRole" AS ENUM('AGENT', 'COUNCIL');--> statement-breakpoint
ALTER TABLE "TeamMemberInvite" ALTER COLUMN "role" SET DATA TYPE "public"."TeamMemberRole" USING "role"::"public"."TeamMemberRole";--> statement-breakpoint
ALTER TABLE "TeamMember" ALTER COLUMN "role" SET DATA TYPE "public"."TeamMemberRole" USING "role"::"public"."TeamMemberRole";
