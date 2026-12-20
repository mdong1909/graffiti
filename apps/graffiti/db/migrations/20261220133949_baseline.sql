-- Two Recipient indexes use gin_trgm_ops, which needs the extension before they are created.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TYPE "public"."AdminRuleMode" AS ENUM('ENFORCE', 'MONITOR', 'DISABLED');--> statement-breakpoint
CREATE TYPE "public"."BackgroundJobStatus" AS ENUM('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."BackgroundJobTaskStatus" AS ENUM('PENDING', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."DocumentDataType" AS ENUM('S3_PATH', 'BYTES', 'BYTES_64');--> statement-breakpoint
CREATE TYPE "public"."DocumentDistributionMethod" AS ENUM('EMAIL', 'NONE');--> statement-breakpoint
CREATE TYPE "public"."DocumentSigningOrder" AS ENUM('PARALLEL', 'SEQUENTIAL');--> statement-breakpoint
CREATE TYPE "public"."DocumentSource" AS ENUM('DOCUMENT', 'TEMPLATE', 'TEMPLATE_DIRECT_LINK');--> statement-breakpoint
CREATE TYPE "public"."DocumentStatus" AS ENUM('DRAFT', 'PENDING', 'COMPLETED', 'REJECTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."DocumentVisibility" AS ENUM('EVERYONE', 'MANAGER_AND_ABOVE', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."EnvelopeType" AS ENUM('DOCUMENT', 'TEMPLATE');--> statement-breakpoint
CREATE TYPE "public"."FieldType" AS ENUM('SIGNATURE', 'FREE_SIGNATURE', 'INITIALS', 'NAME', 'EMAIL', 'DATE', 'TEXT', 'NUMBER', 'RADIO', 'CHECKBOX', 'DROPDOWN');--> statement-breakpoint
CREATE TYPE "public"."FolderType" AS ENUM('DOCUMENT', 'TEMPLATE');--> statement-breakpoint
CREATE TYPE "public"."IdentityProvider" AS ENUM('GRAFFITI', 'GOOGLE', 'OIDC');--> statement-breakpoint
CREATE TYPE "public"."OrganisationGroupType" AS ENUM('INTERNAL_ORGANISATION', 'INTERNAL_TEAM', 'CUSTOM');--> statement-breakpoint
CREATE TYPE "public"."OrganisationMemberInviteStatus" AS ENUM('ACCEPTED', 'PENDING', 'DECLINED');--> statement-breakpoint
CREATE TYPE "public"."OrganisationMemberRole" AS ENUM('ADMIN', 'MANAGER', 'MEMBER');--> statement-breakpoint
CREATE TYPE "public"."OrganisationType" AS ENUM('PERSONAL', 'ORGANISATION');--> statement-breakpoint
CREATE TYPE "public"."ReadStatus" AS ENUM('NOT_OPENED', 'OPENED');--> statement-breakpoint
CREATE TYPE "public"."RecipientRole" AS ENUM('CC', 'SIGNER', 'VIEWER', 'APPROVER', 'ASSISTANT');--> statement-breakpoint
CREATE TYPE "public"."Role" AS ENUM('ADMIN', 'USER');--> statement-breakpoint
CREATE TYPE "public"."SendStatus" AS ENUM('NOT_SENT', 'SENT');--> statement-breakpoint
CREATE TYPE "public"."SigningStatus" AS ENUM('NOT_SIGNED', 'SIGNED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."TeamMemberRole" AS ENUM('ADMIN', 'MANAGER', 'MEMBER');--> statement-breakpoint
CREATE TYPE "public"."TemplateType" AS ENUM('PUBLIC', 'PRIVATE', 'ORGANISATION');--> statement-breakpoint
CREATE TYPE "public"."UserSecurityAuditLogType" AS ENUM('ACCOUNT_PROFILE_UPDATE', 'ACCOUNT_SSO_LINK', 'ACCOUNT_SSO_UNLINK', 'ORGANISATION_SSO_LINK', 'ORGANISATION_SSO_UNLINK', 'AUTH_2FA_DISABLE', 'AUTH_2FA_ENABLE', 'PASSKEY_CREATED', 'PASSKEY_DELETED', 'PASSKEY_UPDATED', 'PASSWORD_RESET', 'PASSWORD_UPDATE', 'SESSION_REVOKED', 'SIGN_OUT', 'SIGN_IN', 'SIGN_IN_FAIL', 'SIGN_IN_2FA_FAIL', 'SIGN_IN_PASSKEY_FAIL');--> statement-breakpoint
CREATE TYPE "public"."WebhookCallStatus" AS ENUM('SUCCESS', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."WebhookTriggerEvents" AS ENUM('DOCUMENT_CREATED', 'DOCUMENT_SENT', 'DOCUMENT_OPENED', 'DOCUMENT_SIGNED', 'DOCUMENT_COMPLETED', 'DOCUMENT_REJECTED', 'DOCUMENT_CANCELLED', 'RECIPIENT_EXPIRED', 'DOCUMENT_RECIPIENT_COMPLETED', 'DOCUMENT_REMINDER_SENT', 'TEMPLATE_CREATED', 'TEMPLATE_UPDATED', 'TEMPLATE_DELETED', 'TEMPLATE_USED');--> statement-breakpoint
CREATE TABLE "AdminRuleMatch" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"mode" "AdminRuleMode" NOT NULL,
	"trigger" text NOT NULL,
	"organisationId" text,
	"envelopeId" text,
	"eventSnapshot" jsonb NOT NULL,
	"actionsRun" jsonb NOT NULL,
	"ruleId" text NOT NULL,
	"actorUserId" integer
);
--> statement-breakpoint
CREATE TABLE "AdminRule" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"mode" "AdminRuleMode" NOT NULL,
	"trigger" text NOT NULL,
	"definition" jsonb NOT NULL,
	"priority" integer NOT NULL,
	"stopOnMatch" boolean NOT NULL,
	"exemptOrganisationIds" text[] DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AdminTag" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"type" text NOT NULL,
	"description" text NOT NULL,
	"userId" integer,
	"organisationId" text,
	"createdByUserId" integer,
	"adminRuleId" text
);
--> statement-breakpoint
CREATE TABLE "Account" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"userId" integer NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"providerAccountId" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"created_at" integer,
	"ext_expires_in" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	"password" text,
	CONSTRAINT "Account_provider_providerAccountId_key" UNIQUE("provider","providerAccountId")
);
--> statement-breakpoint
CREATE TABLE "AnonymousVerificationToken" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "AnonymousVerificationToken_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "Passkey" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"name" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	"lastUsedAt" timestamp (3),
	"credentialId" "bytea" NOT NULL,
	"credentialPublicKey" "bytea" NOT NULL,
	"counter" bigint NOT NULL,
	"credentialDeviceType" text NOT NULL,
	"credentialBackedUp" boolean NOT NULL,
	"transports" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "PasswordResetToken" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"expiry" timestamp (3) NOT NULL,
	"userId" integer NOT NULL,
	CONSTRAINT "PasswordResetToken_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "Session" (
	"id" text PRIMARY KEY NOT NULL,
	"sessionToken" text NOT NULL,
	"userId" integer NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"expiresAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "Session_sessionToken_unique" UNIQUE("sessionToken")
);
--> statement-breakpoint
CREATE TABLE "VerificationToken" (
	"id" serial PRIMARY KEY NOT NULL,
	"secondaryId" text NOT NULL,
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"expires" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"metadata" jsonb,
	"userId" integer NOT NULL,
	CONSTRAINT "VerificationToken_secondaryId_unique" UNIQUE("secondaryId"),
	CONSTRAINT "VerificationToken_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "DataContent" (
	"id" text PRIMARY KEY NOT NULL,
	"type" "DocumentDataType" NOT NULL,
	"data" text NOT NULL,
	"metadata" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DocumentAuditLog" (
	"id" text PRIMARY KEY NOT NULL,
	"envelopeId" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"type" text NOT NULL,
	"data" jsonb NOT NULL,
	"name" text,
	"email" text,
	"userId" integer,
	"userAgent" text,
	"ipAddress" text
);
--> statement-breakpoint
CREATE TABLE "DocumentData" (
	"id" text PRIMARY KEY NOT NULL,
	"type" "DocumentDataType" NOT NULL,
	"data" text NOT NULL,
	"initialData" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DocumentMeta" (
	"id" text PRIMARY KEY NOT NULL,
	"subject" text,
	"message" text,
	"timezone" text DEFAULT 'Etc/UTC',
	"dateFormat" text DEFAULT 'yyyy-MM-dd hh:mm a',
	"redirectUrl" text,
	"signingOrder" "DocumentSigningOrder" DEFAULT 'PARALLEL' NOT NULL,
	"allowDictateNextSigner" boolean DEFAULT false NOT NULL,
	"typedSignatureEnabled" boolean DEFAULT true NOT NULL,
	"uploadSignatureEnabled" boolean DEFAULT true NOT NULL,
	"drawSignatureEnabled" boolean DEFAULT true NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"distributionMethod" "DocumentDistributionMethod" DEFAULT 'EMAIL' NOT NULL,
	"emailSettings" jsonb,
	"emailReplyTo" text,
	"envelopeExpirationPeriod" jsonb,
	"reminderSettings" jsonb,
	"allowDocumentRejection" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DocumentShareLink" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"slug" text NOT NULL,
	"envelopeId" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "DocumentShareLink_slug_unique" UNIQUE("slug"),
	CONSTRAINT "DocumentShareLink_envelopeId_email_key" UNIQUE("envelopeId","email")
);
--> statement-breakpoint
CREATE TABLE "EnvelopeAttachment" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"label" text NOT NULL,
	"data" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"envelopeId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EnvelopeContent" (
	"id" text PRIMARY KEY NOT NULL,
	"envelopeId" text NOT NULL,
	"envelopeItemId" text NOT NULL,
	"contentMeta" jsonb NOT NULL,
	"dataContentId" text
);
--> statement-breakpoint
CREATE TABLE "EnvelopeItem" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"order" integer NOT NULL,
	"documentDataId" text NOT NULL,
	"envelopeId" text NOT NULL,
	CONSTRAINT "EnvelopeItem_documentDataId_key" UNIQUE("documentDataId")
);
--> statement-breakpoint
CREATE TABLE "Envelope" (
	"id" text PRIMARY KEY NOT NULL,
	"secondaryId" text NOT NULL,
	"externalId" text,
	"type" "EnvelopeType" NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"completedAt" timestamp (3),
	"deletedAt" timestamp (3),
	"title" text NOT NULL,
	"status" "DocumentStatus" DEFAULT 'DRAFT' NOT NULL,
	"source" "DocumentSource" NOT NULL,
	"qrToken" text,
	"signatureLevel" text NOT NULL,
	"internalVersion" integer NOT NULL,
	"authOptions" jsonb,
	"formValues" jsonb,
	"visibility" "DocumentVisibility" DEFAULT 'EVERYONE' NOT NULL,
	"templateType" "TemplateType" DEFAULT 'PRIVATE' NOT NULL,
	"publicTitle" text DEFAULT '' NOT NULL,
	"publicDescription" text DEFAULT '' NOT NULL,
	"templateId" integer,
	"userId" integer NOT NULL,
	"teamId" integer NOT NULL,
	"folderId" text,
	"documentMetaId" text NOT NULL,
	CONSTRAINT "Envelope_secondaryId_unique" UNIQUE("secondaryId"),
	CONSTRAINT "Envelope_documentMetaId_unique" UNIQUE("documentMetaId")
);
--> statement-breakpoint
CREATE TABLE "Folder" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"userId" integer NOT NULL,
	"teamId" integer NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"parentId" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	"visibility" "DocumentVisibility" DEFAULT 'EVERYONE' NOT NULL,
	"type" "FolderType" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Field" (
	"id" serial PRIMARY KEY NOT NULL,
	"secondaryId" text NOT NULL,
	"externalId" varchar(255),
	"groupId" varchar(255),
	"envelopeId" text NOT NULL,
	"envelopeItemId" text NOT NULL,
	"recipientId" integer NOT NULL,
	"type" "FieldType" NOT NULL,
	"page" integer NOT NULL,
	"positionX" numeric(65, 30) DEFAULT '0' NOT NULL,
	"positionY" numeric(65, 30) DEFAULT '0' NOT NULL,
	"width" numeric(65, 30) DEFAULT '-1' NOT NULL,
	"height" numeric(65, 30) DEFAULT '-1' NOT NULL,
	"customText" text NOT NULL,
	"inserted" boolean NOT NULL,
	"fieldMeta" jsonb,
	CONSTRAINT "Field_secondaryId_unique" UNIQUE("secondaryId")
);
--> statement-breakpoint
CREATE TABLE "Signature" (
	"id" serial PRIMARY KEY NOT NULL,
	"created" timestamp (3) DEFAULT now() NOT NULL,
	"recipientId" integer NOT NULL,
	"fieldId" integer NOT NULL,
	"signatureImageAsBase64" text,
	"typedSignature" text,
	CONSTRAINT "Signature_fieldId_unique" UNIQUE("fieldId")
);
--> statement-breakpoint
CREATE TABLE "BackgroundJobTask" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"status" "BackgroundJobTaskStatus" DEFAULT 'PENDING' NOT NULL,
	"result" jsonb,
	"retried" integer DEFAULT 0 NOT NULL,
	"maxRetries" integer DEFAULT 3 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"completedAt" timestamp (3),
	"jobId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "BackgroundJob" (
	"id" text PRIMARY KEY NOT NULL,
	"status" "BackgroundJobStatus" DEFAULT 'PENDING' NOT NULL,
	"payload" jsonb,
	"retried" integer DEFAULT 0 NOT NULL,
	"maxRetries" integer DEFAULT 3 NOT NULL,
	"jobId" text NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"submittedAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"completedAt" timestamp (3),
	"lastRetriedAt" timestamp (3)
);
--> statement-breakpoint
CREATE TABLE "Counter" (
	"id" text PRIMARY KEY NOT NULL,
	"value" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "RateLimit" (
	"key" text NOT NULL,
	"action" text NOT NULL,
	"bucket" timestamp (3) NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "RateLimit_key_action_bucket_pk" PRIMARY KEY("key","action","bucket")
);
--> statement-breakpoint
CREATE TABLE "SiteSettings" (
	"id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"data" jsonb NOT NULL,
	"lastModifiedByUserId" integer,
	"lastModifiedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "OrganisationAuthenticationPortal" (
	"id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"clientId" text DEFAULT '' NOT NULL,
	"clientSecret" text DEFAULT '' NOT NULL,
	"wellKnownUrl" text DEFAULT '' NOT NULL,
	"defaultOrganisationRole" "OrganisationMemberRole" DEFAULT 'MEMBER' NOT NULL,
	"autoProvisionUsers" boolean DEFAULT true NOT NULL,
	"allowedDomains" text[] DEFAULT '{}' NOT NULL,
	"allowPersonalOrganisations" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "OrganisationClaim" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"originalSubscriptionClaimId" text,
	"teamCount" integer NOT NULL,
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
CREATE TABLE "OrganisationGlobalSettings" (
	"id" text PRIMARY KEY NOT NULL,
	"documentVisibility" "DocumentVisibility" DEFAULT 'EVERYONE' NOT NULL,
	"documentLanguage" text DEFAULT 'en' NOT NULL,
	"includeSenderDetails" boolean DEFAULT true NOT NULL,
	"includeSigningCertificate" boolean DEFAULT true NOT NULL,
	"includeAuditLog" boolean DEFAULT false NOT NULL,
	"documentTimezone" text,
	"documentDateFormat" text DEFAULT 'yyyy-MM-dd hh:mm a' NOT NULL,
	"delegateDocumentOwnership" boolean DEFAULT false NOT NULL,
	"allowDocumentRejection" boolean DEFAULT true NOT NULL,
	"typedSignatureEnabled" boolean DEFAULT true NOT NULL,
	"uploadSignatureEnabled" boolean DEFAULT true NOT NULL,
	"drawSignatureEnabled" boolean DEFAULT true NOT NULL,
	"defaultRecipients" jsonb,
	"emailReplyTo" text,
	"emailDocumentSettings" jsonb NOT NULL,
	"brandingEnabled" boolean DEFAULT false NOT NULL,
	"brandingLogo" text DEFAULT '' NOT NULL,
	"brandingUrl" text DEFAULT '' NOT NULL,
	"brandingCompanyDetails" text DEFAULT '' NOT NULL,
	"brandingColors" jsonb,
	"brandingCss" text DEFAULT '' NOT NULL,
	"envelopeExpirationPeriod" jsonb,
	"reminderSettings" jsonb,
	"aiFeaturesEnabled" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "OrganisationGroupMember" (
	"id" text PRIMARY KEY NOT NULL,
	"groupId" text NOT NULL,
	"organisationMemberId" text NOT NULL,
	CONSTRAINT "OrganisationGroupMember_organisationMemberId_groupId_key" UNIQUE("organisationMemberId","groupId")
);
--> statement-breakpoint
CREATE TABLE "OrganisationGroup" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"type" "OrganisationGroupType" NOT NULL,
	"organisationRole" "OrganisationMemberRole" NOT NULL,
	"organisationId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "OrganisationMemberInvite" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"email" text NOT NULL,
	"token" text NOT NULL,
	"status" "OrganisationMemberInviteStatus" DEFAULT 'PENDING' NOT NULL,
	"organisationId" text NOT NULL,
	"organisationRole" "OrganisationMemberRole" NOT NULL,
	CONSTRAINT "OrganisationMemberInvite_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "OrganisationMember" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"userId" integer NOT NULL,
	"organisationId" text NOT NULL,
	CONSTRAINT "OrganisationMember_userId_organisationId_key" UNIQUE("userId","organisationId")
);
--> statement-breakpoint
CREATE TABLE "OrganisationMonthlyStat" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"organisationId" text NOT NULL,
	"period" text NOT NULL,
	"documentCount" integer DEFAULT 0 NOT NULL,
	"emailCount" integer DEFAULT 0 NOT NULL,
	"apiCount" integer DEFAULT 0 NOT NULL,
	"emailReports" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "OrganisationMonthlyStat_organisationId_period_key" UNIQUE("organisationId","period")
);
--> statement-breakpoint
CREATE TABLE "Organisation" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"type" "OrganisationType" NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"avatarImageId" text,
	"organisationClaimId" text NOT NULL,
	"ownerUserId" integer NOT NULL,
	"organisationGlobalSettingsId" text NOT NULL,
	"organisationAuthenticationPortalId" text NOT NULL,
	CONSTRAINT "Organisation_url_unique" UNIQUE("url"),
	CONSTRAINT "Organisation_organisationClaimId_unique" UNIQUE("organisationClaimId"),
	CONSTRAINT "Organisation_organisationGlobalSettingsId_unique" UNIQUE("organisationGlobalSettingsId"),
	CONSTRAINT "Organisation_organisationAuthenticationPortalId_unique" UNIQUE("organisationAuthenticationPortalId")
);
--> statement-breakpoint
CREATE TABLE "SubscriptionClaim" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"name" text NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"teamCount" integer NOT NULL,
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
CREATE TABLE "CscCredential" (
	"id" text PRIMARY KEY NOT NULL,
	"providerId" text NOT NULL,
	"credentialId" text NOT NULL,
	"certCache" "bytea",
	"signatureAlgorithm" text NOT NULL,
	"keyType" text NOT NULL,
	"digestAlgorithm" text NOT NULL,
	"keyLenBits" integer,
	"signAlgoParams" text,
	"serviceTokenCiphertext" "bytea",
	"serviceTokenExpiresAt" timestamp (3),
	"recipientId" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "CscCredential_recipientId_unique" UNIQUE("recipientId")
);
--> statement-breakpoint
CREATE TABLE "CscSession" (
	"id" text PRIMARY KEY NOT NULL,
	"envelopeId" text NOT NULL,
	"signingTime" timestamp (3) NOT NULL,
	"itemsJson" jsonb NOT NULL,
	"encryptedSad" "bytea",
	"sadExpiresAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"recipientId" integer NOT NULL,
	CONSTRAINT "CscSession_recipientId_unique" UNIQUE("recipientId")
);
--> statement-breakpoint
CREATE TABLE "Recipient" (
	"id" serial PRIMARY KEY NOT NULL,
	"envelopeId" text NOT NULL,
	"email" varchar(255) NOT NULL,
	"name" varchar(255) DEFAULT '' NOT NULL,
	"token" text NOT NULL,
	"documentDeletedAt" timestamp (3),
	"expired" timestamp (3),
	"expiresAt" timestamp (3),
	"expirationNotifiedAt" timestamp (3),
	"sentAt" timestamp (3),
	"signedAt" timestamp (3),
	"lastReminderSentAt" timestamp (3),
	"nextReminderAt" timestamp (3),
	"reminderCount" integer DEFAULT 0 NOT NULL,
	"authOptions" jsonb,
	"signingOrder" integer,
	"rejectionReason" text,
	"role" "RecipientRole" DEFAULT 'SIGNER' NOT NULL,
	"readStatus" "ReadStatus" DEFAULT 'NOT_OPENED' NOT NULL,
	"signingStatus" "SigningStatus" DEFAULT 'NOT_SIGNED' NOT NULL,
	"sendStatus" "SendStatus" DEFAULT 'NOT_SENT' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "TeamEmailVerification" (
	"teamId" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"token" text NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "TeamEmailVerification_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "TeamEmail" (
	"teamId" integer PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	CONSTRAINT "TeamEmail_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "TeamGlobalSettings" (
	"id" text PRIMARY KEY NOT NULL,
	"documentVisibility" "DocumentVisibility",
	"documentLanguage" text,
	"documentTimezone" text,
	"documentDateFormat" text,
	"delegateDocumentOwnership" boolean,
	"allowDocumentRejection" boolean,
	"includeSenderDetails" boolean,
	"includeSigningCertificate" boolean,
	"includeAuditLog" boolean,
	"typedSignatureEnabled" boolean,
	"uploadSignatureEnabled" boolean,
	"drawSignatureEnabled" boolean,
	"defaultRecipients" jsonb,
	"emailReplyTo" text,
	"emailDocumentSettings" jsonb,
	"brandingEnabled" boolean,
	"brandingLogo" text,
	"brandingUrl" text,
	"brandingCompanyDetails" text,
	"brandingColors" jsonb,
	"brandingCss" text,
	"envelopeExpirationPeriod" jsonb,
	"reminderSettings" jsonb,
	"aiFeaturesEnabled" boolean
);
--> statement-breakpoint
CREATE TABLE "TeamGroup" (
	"id" text PRIMARY KEY NOT NULL,
	"organisationGroupId" text NOT NULL,
	"teamRole" "TeamMemberRole" NOT NULL,
	"teamId" integer NOT NULL,
	CONSTRAINT "TeamGroup_teamId_organisationGroupId_key" UNIQUE("teamId","organisationGroupId")
);
--> statement-breakpoint
CREATE TABLE "Team" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"avatarImageId" text,
	"organisationId" text NOT NULL,
	"teamGlobalSettingsId" text NOT NULL,
	CONSTRAINT "Team_url_unique" UNIQUE("url"),
	CONSTRAINT "Team_teamGlobalSettingsId_unique" UNIQUE("teamGlobalSettingsId")
);
--> statement-breakpoint
CREATE TABLE "AvatarImage" (
	"id" text PRIMARY KEY NOT NULL,
	"bytes" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "TeamProfile" (
	"id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"teamId" integer NOT NULL,
	"bio" text,
	CONSTRAINT "TeamProfile_teamId_unique" UNIQUE("teamId")
);
--> statement-breakpoint
CREATE TABLE "UserSecurityAuditLog" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"type" "UserSecurityAuditLogType" NOT NULL,
	"userAgent" text,
	"ipAddress" text
);
--> statement-breakpoint
CREATE TABLE "User" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text,
	"email" text NOT NULL,
	"emailVerified" timestamp (3),
	"password" text,
	"source" text,
	"signature" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	"lastSignedIn" timestamp (3) DEFAULT now() NOT NULL,
	"roles" "Role"[] DEFAULT '{"USER"}' NOT NULL,
	"identityProvider" "IdentityProvider" DEFAULT 'GRAFFITI' NOT NULL,
	"avatarImageId" text,
	"disabled" boolean DEFAULT false NOT NULL,
	"twoFactorSecret" text,
	"twoFactorEnabled" boolean DEFAULT false NOT NULL,
	"twoFactorBackupCodes" text,
	CONSTRAINT "User_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "WebhookCall" (
	"id" text PRIMARY KEY NOT NULL,
	"status" "WebhookCallStatus" NOT NULL,
	"url" text NOT NULL,
	"event" "WebhookTriggerEvents",
	"eventType" text,
	"eventId" text,
	"requestBody" jsonb NOT NULL,
	"responseCode" integer NOT NULL,
	"responseHeaders" jsonb,
	"responseBody" jsonb,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"webhookId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Webhook" (
	"id" text PRIMARY KEY NOT NULL,
	"webhookUrl" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"eventTriggers" "WebhookTriggerEvents"[] NOT NULL,
	"events" text[] DEFAULT '{}' NOT NULL,
	"secret" text,
	"enabled" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	"userId" integer NOT NULL,
	"teamId" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "account_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" integer NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp with time zone,
	"refreshTokenExpiresAt" timestamp with time zone,
	"scope" text,
	"password" text,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "session_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"expiresAt" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"userId" integer NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "user_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean NOT NULL,
	"image" text,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "verification_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone NOT NULL,
	"updatedAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AdminRuleMatch" ADD CONSTRAINT "AdminRuleMatch_ruleId_AdminRule_id_fk" FOREIGN KEY ("ruleId") REFERENCES "public"."AdminRule"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AdminRuleMatch" ADD CONSTRAINT "AdminRuleMatch_actorUserId_User_id_fk" FOREIGN KEY ("actorUserId") REFERENCES "public"."User"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AdminTag" ADD CONSTRAINT "AdminTag_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AdminTag" ADD CONSTRAINT "AdminTag_organisationId_Organisation_id_fk" FOREIGN KEY ("organisationId") REFERENCES "public"."Organisation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AdminTag" ADD CONSTRAINT "AdminTag_createdByUserId_User_id_fk" FOREIGN KEY ("createdByUserId") REFERENCES "public"."User"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AdminTag" ADD CONSTRAINT "AdminTag_adminRuleId_AdminRule_id_fk" FOREIGN KEY ("adminRuleId") REFERENCES "public"."AdminRule"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Passkey" ADD CONSTRAINT "Passkey_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VerificationToken" ADD CONSTRAINT "VerificationToken_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "DocumentAuditLog" ADD CONSTRAINT "DocumentAuditLog_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "DocumentShareLink" ADD CONSTRAINT "DocumentShareLink_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeAttachment" ADD CONSTRAINT "EnvelopeAttachment_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeContent" ADD CONSTRAINT "EnvelopeContent_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeContent" ADD CONSTRAINT "EnvelopeContent_envelopeItemId_EnvelopeItem_id_fk" FOREIGN KEY ("envelopeItemId") REFERENCES "public"."EnvelopeItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeContent" ADD CONSTRAINT "EnvelopeContent_dataContentId_DataContent_id_fk" FOREIGN KEY ("dataContentId") REFERENCES "public"."DataContent"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD CONSTRAINT "EnvelopeItem_documentDataId_DocumentData_id_fk" FOREIGN KEY ("documentDataId") REFERENCES "public"."DocumentData"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD CONSTRAINT "EnvelopeItem_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_folderId_Folder_id_fk" FOREIGN KEY ("folderId") REFERENCES "public"."Folder"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_documentMetaId_DocumentMeta_id_fk" FOREIGN KEY ("documentMetaId") REFERENCES "public"."DocumentMeta"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Folder" ADD CONSTRAINT "Folder_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Folder" ADD CONSTRAINT "Folder_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Folder" ADD CONSTRAINT "Folder_parentId_Folder_id_fk" FOREIGN KEY ("parentId") REFERENCES "public"."Folder"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_envelopeItemId_EnvelopeItem_id_fk" FOREIGN KEY ("envelopeItemId") REFERENCES "public"."EnvelopeItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_fieldId_Field_id_fk" FOREIGN KEY ("fieldId") REFERENCES "public"."Field"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "BackgroundJobTask" ADD CONSTRAINT "BackgroundJobTask_jobId_BackgroundJob_id_fk" FOREIGN KEY ("jobId") REFERENCES "public"."BackgroundJob"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "SiteSettings" ADD CONSTRAINT "SiteSettings_lastModifiedByUserId_User_id_fk" FOREIGN KEY ("lastModifiedByUserId") REFERENCES "public"."User"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OrganisationGroupMember" ADD CONSTRAINT "OrganisationGroupMember_groupId_OrganisationGroup_id_fk" FOREIGN KEY ("groupId") REFERENCES "public"."OrganisationGroup"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OrganisationGroupMember" ADD CONSTRAINT "OrganisationGroupMember_organisationMemberId_OrganisationMember_id_fk" FOREIGN KEY ("organisationMemberId") REFERENCES "public"."OrganisationMember"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OrganisationGroup" ADD CONSTRAINT "OrganisationGroup_organisationId_Organisation_id_fk" FOREIGN KEY ("organisationId") REFERENCES "public"."Organisation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OrganisationMemberInvite" ADD CONSTRAINT "OrganisationMemberInvite_organisationId_Organisation_id_fk" FOREIGN KEY ("organisationId") REFERENCES "public"."Organisation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OrganisationMember" ADD CONSTRAINT "OrganisationMember_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OrganisationMember" ADD CONSTRAINT "OrganisationMember_organisationId_Organisation_id_fk" FOREIGN KEY ("organisationId") REFERENCES "public"."Organisation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "OrganisationMonthlyStat" ADD CONSTRAINT "OrganisationMonthlyStat_organisationId_Organisation_id_fk" FOREIGN KEY ("organisationId") REFERENCES "public"."Organisation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Organisation" ADD CONSTRAINT "Organisation_avatarImageId_AvatarImage_id_fk" FOREIGN KEY ("avatarImageId") REFERENCES "public"."AvatarImage"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Organisation" ADD CONSTRAINT "Organisation_organisationClaimId_OrganisationClaim_id_fk" FOREIGN KEY ("organisationClaimId") REFERENCES "public"."OrganisationClaim"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Organisation" ADD CONSTRAINT "Organisation_ownerUserId_User_id_fk" FOREIGN KEY ("ownerUserId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Organisation" ADD CONSTRAINT "Organisation_organisationGlobalSettingsId_OrganisationGlobalSettings_id_fk" FOREIGN KEY ("organisationGlobalSettingsId") REFERENCES "public"."OrganisationGlobalSettings"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Organisation" ADD CONSTRAINT "Organisation_organisationAuthenticationPortalId_OrganisationAuthenticationPortal_id_fk" FOREIGN KEY ("organisationAuthenticationPortalId") REFERENCES "public"."OrganisationAuthenticationPortal"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CscCredential" ADD CONSTRAINT "CscCredential_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CscSession" ADD CONSTRAINT "CscSession_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamEmailVerification" ADD CONSTRAINT "TeamEmailVerification_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamEmail" ADD CONSTRAINT "TeamEmail_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamGroup" ADD CONSTRAINT "TeamGroup_organisationGroupId_OrganisationGroup_id_fk" FOREIGN KEY ("organisationGroupId") REFERENCES "public"."OrganisationGroup"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamGroup" ADD CONSTRAINT "TeamGroup_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_avatarImageId_AvatarImage_id_fk" FOREIGN KEY ("avatarImageId") REFERENCES "public"."AvatarImage"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_organisationId_Organisation_id_fk" FOREIGN KEY ("organisationId") REFERENCES "public"."Organisation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_teamGlobalSettingsId_TeamGlobalSettings_id_fk" FOREIGN KEY ("teamGlobalSettingsId") REFERENCES "public"."TeamGlobalSettings"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamProfile" ADD CONSTRAINT "TeamProfile_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "UserSecurityAuditLog" ADD CONSTRAINT "UserSecurityAuditLog_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "User" ADD CONSTRAINT "User_avatarImageId_AvatarImage_id_fk" FOREIGN KEY ("avatarImageId") REFERENCES "public"."AvatarImage"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "WebhookCall" ADD CONSTRAINT "WebhookCall_webhookId_Webhook_id_fk" FOREIGN KEY ("webhookId") REFERENCES "public"."Webhook"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Webhook" ADD CONSTRAINT "Webhook_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Webhook" ADD CONSTRAINT "Webhook_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "AdminRuleMatch_ruleId_createdAt_idx" ON "AdminRuleMatch" USING btree ("ruleId","createdAt");--> statement-breakpoint
CREATE INDEX "AdminRuleMatch_createdAt_idx" ON "AdminRuleMatch" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "AdminRule_trigger_mode_priority_idx" ON "AdminRule" USING btree ("trigger","mode","priority");--> statement-breakpoint
CREATE INDEX "AdminTag_userId_idx" ON "AdminTag" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "AdminTag_organisationId_idx" ON "AdminTag" USING btree ("organisationId");--> statement-breakpoint
CREATE INDEX "Session_userId_idx" ON "Session" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "Session_sessionToken_idx" ON "Session" USING btree ("sessionToken");--> statement-breakpoint
CREATE INDEX "DocumentAuditLog_envelopeId_idx" ON "DocumentAuditLog" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "EnvelopeAttachment_envelopeId_idx" ON "EnvelopeAttachment" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "EnvelopeContent_envelopeId_idx" ON "EnvelopeContent" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "EnvelopeContent_envelopeItemId_idx" ON "EnvelopeContent" USING btree ("envelopeItemId");--> statement-breakpoint
CREATE INDEX "EnvelopeItem_envelopeId_idx" ON "EnvelopeItem" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "Envelope_type_idx" ON "Envelope" USING btree ("type");--> statement-breakpoint
CREATE INDEX "Envelope_status_idx" ON "Envelope" USING btree ("status");--> statement-breakpoint
CREATE INDEX "Envelope_userId_idx" ON "Envelope" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "Envelope_teamId_idx" ON "Envelope" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "Envelope_folderId_idx" ON "Envelope" USING btree ("folderId");--> statement-breakpoint
CREATE INDEX "Envelope_createdAt_idx" ON "Envelope" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Folder_userId_idx" ON "Folder" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "Folder_teamId_idx" ON "Folder" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "Folder_parentId_idx" ON "Folder" USING btree ("parentId");--> statement-breakpoint
CREATE INDEX "Folder_type_idx" ON "Folder" USING btree ("type");--> statement-breakpoint
CREATE INDEX "Field_envelopeId_idx" ON "Field" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "Field_envelopeItemId_idx" ON "Field" USING btree ("envelopeItemId");--> statement-breakpoint
CREATE INDEX "Field_recipientId_idx" ON "Field" USING btree ("recipientId");--> statement-breakpoint
CREATE INDEX "Signature_recipientId_idx" ON "Signature" USING btree ("recipientId");--> statement-breakpoint
CREATE INDEX "RateLimit_createdAt_idx" ON "RateLimit" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "OrganisationGroupMember_groupId_idx" ON "OrganisationGroupMember" USING btree ("groupId");--> statement-breakpoint
CREATE INDEX "OrganisationGroupMember_organisationMemberId_idx" ON "OrganisationGroupMember" USING btree ("organisationMemberId");--> statement-breakpoint
CREATE INDEX "OrganisationGroup_organisationId_idx" ON "OrganisationGroup" USING btree ("organisationId");--> statement-breakpoint
CREATE INDEX "OrganisationMember_organisationId_idx" ON "OrganisationMember" USING btree ("organisationId");--> statement-breakpoint
CREATE INDEX "OrganisationMonthlyStat_organisationId_idx" ON "OrganisationMonthlyStat" USING btree ("organisationId");--> statement-breakpoint
CREATE INDEX "Organisation_name_idx" ON "Organisation" USING btree ("name");--> statement-breakpoint
CREATE INDEX "Organisation_ownerUserId_idx" ON "Organisation" USING btree ("ownerUserId");--> statement-breakpoint
CREATE INDEX "Recipient_token_idx" ON "Recipient" USING btree ("token");--> statement-breakpoint
CREATE INDEX "Recipient_email_idx" ON "Recipient" USING btree ("email");--> statement-breakpoint
CREATE INDEX "Recipient_envelopeId_idx" ON "Recipient" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "Recipient_signedAt_idx" ON "Recipient" USING btree ("signedAt");--> statement-breakpoint
CREATE INDEX "Recipient_expiresAt_idx" ON "Recipient" USING btree ("expiresAt");--> statement-breakpoint
CREATE INDEX "Recipient_email_documentDeletedAt_envelopeId_idx" ON "Recipient" USING btree ("email","documentDeletedAt","envelopeId");--> statement-breakpoint
CREATE INDEX "Recipient_email_envelopeId_idx" ON "Recipient" USING btree ("email","envelopeId");--> statement-breakpoint
CREATE INDEX "Recipient_email_signingStatus_envelopeId_role_idx" ON "Recipient" USING btree ("email","signingStatus","envelopeId","role");--> statement-breakpoint
CREATE INDEX "Recipient_nextReminderAt_idx" ON "Recipient" USING btree ("nextReminderAt");--> statement-breakpoint
CREATE INDEX "Recipient_email_trgm_idx" ON "Recipient" USING gin ("email" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "Recipient_name_trgm_idx" ON "Recipient" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "TeamGroup_teamId_idx" ON "TeamGroup" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "TeamGroup_organisationGroupId_idx" ON "TeamGroup" USING btree ("organisationGroupId");--> statement-breakpoint
CREATE INDEX "Team_name_idx" ON "Team" USING btree ("name");--> statement-breakpoint
CREATE INDEX "Team_organisationId_idx" ON "Team" USING btree ("organisationId");--> statement-breakpoint
CREATE INDEX "User_email_idx" ON "User" USING btree ("email");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");