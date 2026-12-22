-- void:allow-destructive
-- Organisations are removed without a data migration: the app had not been deployed. The new
-- NOT NULL columns on "Team" and "TeamGlobalSettings" fail on a database that has teams, so reset a
-- local one with `pnpm run db:seed`.
CREATE TYPE "public"."TeamMemberInviteStatus" AS ENUM('ACCEPTED', 'PENDING', 'DECLINED');--> statement-breakpoint
CREATE TYPE "public"."TeamType" AS ENUM('PERSONAL', 'TEAM');--> statement-breakpoint
CREATE TABLE "TeamAuthenticationPortal" (
	"id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"clientId" text DEFAULT '' NOT NULL,
	"clientSecret" text DEFAULT '' NOT NULL,
	"wellKnownUrl" text DEFAULT '' NOT NULL,
	"defaultTeamRole" "TeamMemberRole" DEFAULT 'MEMBER' NOT NULL,
	"autoProvisionUsers" boolean DEFAULT true NOT NULL,
	"allowedDomains" text[] DEFAULT '{}' NOT NULL,
	"allowPersonalTeams" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "TeamClaim" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"originalSubscriptionClaimId" text,
	"memberCount" integer NOT NULL,
	"envelopeItemCount" integer NOT NULL,
	"recipientCount" integer NOT NULL,
	"envelopeContentCount" integer NOT NULL,
	"envelopeContentImageCount" integer NOT NULL,
	"flags" jsonb NOT NULL,
	"documentRateLimits" jsonb NOT NULL,
	"documentQuota" integer,
	"emailRateLimits" jsonb NOT NULL,
	"emailQuota" integer,
	"apiRateLimits" jsonb NOT NULL,
	"apiQuota" integer
);
--> statement-breakpoint
CREATE TABLE "TeamMemberInvite" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"email" text NOT NULL,
	"token" text NOT NULL,
	"status" "TeamMemberInviteStatus" DEFAULT 'PENDING' NOT NULL,
	"role" "TeamMemberRole" NOT NULL,
	"teamId" integer NOT NULL,
	CONSTRAINT "TeamMemberInvite_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "TeamMember" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"role" "TeamMemberRole" NOT NULL,
	"userId" integer NOT NULL,
	"teamId" integer NOT NULL,
	CONSTRAINT "TeamMember_userId_teamId_key" UNIQUE("userId","teamId")
);
--> statement-breakpoint
CREATE TABLE "TeamMonthlyStat" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"teamId" integer NOT NULL,
	"period" text NOT NULL,
	"documentCount" integer DEFAULT 0 NOT NULL,
	"emailCount" integer DEFAULT 0 NOT NULL,
	"apiCount" integer DEFAULT 0 NOT NULL,
	"emailReports" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "TeamMonthlyStat_teamId_period_key" UNIQUE("teamId","period")
);
--> statement-breakpoint
ALTER TABLE "OrganisationAuthenticationPortal" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "OrganisationClaim" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "OrganisationGlobalSettings" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "OrganisationGroupMember" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "OrganisationGroup" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "OrganisationMemberInvite" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "OrganisationMember" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "OrganisationMonthlyStat" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "Organisation" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "TeamGroup" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "OrganisationAuthenticationPortal" CASCADE;--> statement-breakpoint
DROP TABLE "OrganisationClaim" CASCADE;--> statement-breakpoint
DROP TABLE "OrganisationGlobalSettings" CASCADE;--> statement-breakpoint
DROP TABLE "OrganisationGroupMember" CASCADE;--> statement-breakpoint
DROP TABLE "OrganisationGroup" CASCADE;--> statement-breakpoint
DROP TABLE "OrganisationMemberInvite" CASCADE;--> statement-breakpoint
DROP TABLE "OrganisationMember" CASCADE;--> statement-breakpoint
DROP TABLE "OrganisationMonthlyStat" CASCADE;--> statement-breakpoint
DROP TABLE "Organisation" CASCADE;--> statement-breakpoint
DROP TABLE "TeamGroup" CASCADE;--> statement-breakpoint
ALTER TABLE "Team" DROP CONSTRAINT "Team_teamGlobalSettingsId_TeamGlobalSettings_id_fk";
--> statement-breakpoint
ALTER TABLE "Envelope" ALTER COLUMN "templateType" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "Envelope" ALTER COLUMN "templateType" SET DEFAULT 'PRIVATE'::text;--> statement-breakpoint
DROP TYPE "public"."TemplateType";--> statement-breakpoint
CREATE TYPE "public"."TemplateType" AS ENUM('PUBLIC', 'PRIVATE');--> statement-breakpoint
ALTER TABLE "Envelope" ALTER COLUMN "templateType" SET DEFAULT 'PRIVATE'::"public"."TemplateType";--> statement-breakpoint
ALTER TABLE "Envelope" ALTER COLUMN "templateType" SET DATA TYPE "public"."TemplateType" USING "templateType"::"public"."TemplateType";--> statement-breakpoint
ALTER TABLE "UserSecurityAuditLog" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."UserSecurityAuditLogType";--> statement-breakpoint
CREATE TYPE "public"."UserSecurityAuditLogType" AS ENUM('ACCOUNT_PROFILE_UPDATE', 'ACCOUNT_SSO_LINK', 'ACCOUNT_SSO_UNLINK', 'TEAM_SSO_LINK', 'TEAM_SSO_UNLINK', 'AUTH_2FA_DISABLE', 'AUTH_2FA_ENABLE', 'PASSKEY_CREATED', 'PASSKEY_DELETED', 'PASSKEY_UPDATED', 'PASSWORD_RESET', 'PASSWORD_UPDATE', 'SESSION_REVOKED', 'SIGN_OUT', 'SIGN_IN', 'SIGN_IN_FAIL', 'SIGN_IN_2FA_FAIL', 'SIGN_IN_PASSKEY_FAIL');--> statement-breakpoint
ALTER TABLE "UserSecurityAuditLog" ALTER COLUMN "type" SET DATA TYPE "public"."UserSecurityAuditLogType" USING "type"::"public"."UserSecurityAuditLogType";--> statement-breakpoint
DROP INDEX "AdminTag_organisationId_idx";--> statement-breakpoint
DROP INDEX "Team_organisationId_idx";--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "documentVisibility" SET DEFAULT 'EVERYONE';--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "documentVisibility" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "documentLanguage" SET DEFAULT 'en';--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "documentLanguage" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "documentDateFormat" SET DEFAULT 'yyyy-MM-dd hh:mm a';--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "documentDateFormat" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "delegateDocumentOwnership" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "delegateDocumentOwnership" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "allowDocumentRejection" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "allowDocumentRejection" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "includeSenderDetails" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "includeSenderDetails" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "includeSigningCertificate" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "includeSigningCertificate" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "includeAuditLog" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "includeAuditLog" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "typedSignatureEnabled" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "typedSignatureEnabled" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "uploadSignatureEnabled" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "uploadSignatureEnabled" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "drawSignatureEnabled" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "drawSignatureEnabled" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "emailDocumentSettings" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingEnabled" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingEnabled" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingLogo" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingLogo" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingUrl" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingUrl" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingCompanyDetails" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingCompanyDetails" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingCss" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "brandingCss" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "aiFeaturesEnabled" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ALTER COLUMN "aiFeaturesEnabled" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "AdminTag" ADD COLUMN "teamId" integer;--> statement-breakpoint
ALTER TABLE "Team" ADD COLUMN "type" "TeamType" NOT NULL;--> statement-breakpoint
ALTER TABLE "Team" ADD COLUMN "updatedAt" timestamp (3) NOT NULL;--> statement-breakpoint
ALTER TABLE "Team" ADD COLUMN "ownerUserId" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "Team" ADD COLUMN "teamClaimId" text NOT NULL;--> statement-breakpoint
ALTER TABLE "Team" ADD COLUMN "teamAuthenticationPortalId" text NOT NULL;--> statement-breakpoint
ALTER TABLE "TeamMemberInvite" ADD CONSTRAINT "TeamMemberInvite_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMonthlyStat" ADD CONSTRAINT "TeamMonthlyStat_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "TeamMemberInvite_teamId_idx" ON "TeamMemberInvite" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "TeamMember_teamId_idx" ON "TeamMember" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "TeamMonthlyStat_teamId_idx" ON "TeamMonthlyStat" USING btree ("teamId");--> statement-breakpoint
ALTER TABLE "AdminTag" ADD CONSTRAINT "AdminTag_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_ownerUserId_user_id_fk" FOREIGN KEY ("ownerUserId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_teamClaimId_TeamClaim_id_fk" FOREIGN KEY ("teamClaimId") REFERENCES "public"."TeamClaim"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_teamAuthenticationPortalId_TeamAuthenticationPortal_id_fk" FOREIGN KEY ("teamAuthenticationPortalId") REFERENCES "public"."TeamAuthenticationPortal"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_teamGlobalSettingsId_TeamGlobalSettings_id_fk" FOREIGN KEY ("teamGlobalSettingsId") REFERENCES "public"."TeamGlobalSettings"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "AdminTag_teamId_idx" ON "AdminTag" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "Team_ownerUserId_idx" ON "Team" USING btree ("ownerUserId");--> statement-breakpoint
ALTER TABLE "AdminTag" DROP COLUMN "organisationId";--> statement-breakpoint
ALTER TABLE "SubscriptionClaim" DROP COLUMN "teamCount";--> statement-breakpoint
ALTER TABLE "Team" DROP COLUMN "organisationId";--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_teamClaimId_unique" UNIQUE("teamClaimId");--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_teamAuthenticationPortalId_unique" UNIQUE("teamAuthenticationPortalId");--> statement-breakpoint
DROP TYPE "public"."OrganisationGroupType";--> statement-breakpoint
DROP TYPE "public"."OrganisationMemberInviteStatus";--> statement-breakpoint
DROP TYPE "public"."OrganisationMemberRole";--> statement-breakpoint
DROP TYPE "public"."OrganisationType";