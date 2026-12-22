-- void:allow-destructive
DROP TABLE "TeamAuthenticationPortal" CASCADE;--> statement-breakpoint
DROP TABLE "ssoProvider" CASCADE;--> statement-breakpoint
ALTER TABLE "Team" DROP CONSTRAINT "Team_teamAuthenticationPortalId_unique";--> statement-breakpoint
ALTER TABLE "UserSecurityAuditLog" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."UserSecurityAuditLogType";--> statement-breakpoint
CREATE TYPE "public"."UserSecurityAuditLogType" AS ENUM('ACCOUNT_PROFILE_UPDATE', 'ACCOUNT_SSO_LINK', 'ACCOUNT_SSO_UNLINK', 'AUTH_2FA_DISABLE', 'AUTH_2FA_ENABLE', 'PASSKEY_CREATED', 'PASSKEY_DELETED', 'PASSKEY_UPDATED', 'PASSWORD_RESET', 'PASSWORD_UPDATE', 'SESSION_REVOKED', 'SIGN_OUT', 'SIGN_IN', 'SIGN_IN_FAIL', 'SIGN_IN_2FA_FAIL', 'SIGN_IN_PASSKEY_FAIL');--> statement-breakpoint
ALTER TABLE "UserSecurityAuditLog" ALTER COLUMN "type" SET DATA TYPE "public"."UserSecurityAuditLogType" USING "type"::"public"."UserSecurityAuditLogType";--> statement-breakpoint
ALTER TABLE "Team" DROP COLUMN "teamAuthenticationPortalId";