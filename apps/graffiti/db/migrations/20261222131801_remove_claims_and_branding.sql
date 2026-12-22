-- void:allow-destructive
ALTER TABLE "Team" DROP CONSTRAINT "Team_teamClaimId_unique";--> statement-breakpoint
ALTER TABLE "Team" DROP CONSTRAINT "Team_teamClaimId_TeamClaim_id_fk";--> statement-breakpoint
ALTER TABLE "Team" DROP COLUMN "teamClaimId";--> statement-breakpoint
ALTER TABLE "SubscriptionClaim" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "TeamClaim" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "SubscriptionClaim" CASCADE;--> statement-breakpoint
DROP TABLE "TeamClaim" CASCADE;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "brandingEnabled";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "brandingLogo";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "brandingUrl";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "brandingCompanyDetails";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "brandingColors";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" DROP COLUMN "brandingCss";
