-- Two Recipient indexes use gin_trgm_ops, which needs the extension before they are created.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TYPE "public"."DocumentDistributionMethod" AS ENUM('EMAIL', 'NONE');--> statement-breakpoint
CREATE TYPE "public"."DocumentSigningOrder" AS ENUM('PARALLEL', 'SEQUENTIAL');--> statement-breakpoint
CREATE TYPE "public"."DocumentStatus" AS ENUM('DRAFT', 'PENDING', 'COMPLETED', 'REJECTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."FieldType" AS ENUM('SIGNATURE', 'INITIALS', 'NAME', 'EMAIL', 'DATE', 'TEXT', 'CHECKBOX');--> statement-breakpoint
CREATE TYPE "public"."FileVersionKind" AS ENUM('UPLOADED', 'SIGNED');--> statement-breakpoint
CREATE TYPE "public"."FiledValueSetBy" AS ENUM('AI', 'PERSON');--> statement-breakpoint
CREATE TYPE "public"."IdentityConfirmationMethod" AS ENUM('PASSWORD', 'PASSKEY', 'EMAIL_CODE');--> statement-breakpoint
CREATE TYPE "public"."IdentityConfirmationPurpose" AS ENUM('SIGN', 'ADD_PASSKEY');--> statement-breakpoint
CREATE TYPE "public"."ReadStatus" AS ENUM('NOT_OPENED', 'OPENED');--> statement-breakpoint
CREATE TYPE "public"."RecipientRole" AS ENUM('CC', 'SIGNER');--> statement-breakpoint
CREATE TYPE "public"."SendStatus" AS ENUM('NOT_SENT', 'SENT');--> statement-breakpoint
CREATE TYPE "public"."SigningStatus" AS ENUM('NOT_SIGNED', 'SIGNED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."SuggestionStatus" AS ENUM('SUGGESTED', 'APPROVED');--> statement-breakpoint
CREATE TYPE "public"."TeamMemberInviteStatus" AS ENUM('ACCEPTED', 'PENDING', 'DECLINED');--> statement-breakpoint
CREATE TYPE "public"."TeamMemberRole" AS ENUM('ADMIN', 'AGENT', 'COUNCIL');--> statement-breakpoint
CREATE TYPE "public"."UserSecurityAuditLogType" AS ENUM('ACCOUNT_PROFILE_UPDATE', 'ACCOUNT_SSO_LINK', 'ACCOUNT_SSO_UNLINK', 'AUTH_2FA_DISABLE', 'AUTH_2FA_ENABLE', 'PASSKEY_CREATED', 'PASSKEY_DELETED', 'PASSKEY_UPDATED', 'PASSWORD_RESET', 'PASSWORD_UPDATE', 'SESSION_REVOKED', 'SIGN_OUT', 'SIGN_IN', 'SIGN_IN_FAIL', 'SIGN_IN_2FA_FAIL', 'SIGN_IN_PASSKEY_FAIL');--> statement-breakpoint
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
	"data" text NOT NULL,
	"initialData" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DocumentMeta" (
	"id" text PRIMARY KEY NOT NULL,
	"message" text,
	"timezone" text DEFAULT 'Etc/UTC',
	"dateFormat" text DEFAULT 'yyyy-MM-dd hh:mm a',
	"signingOrder" "DocumentSigningOrder" DEFAULT 'PARALLEL' NOT NULL,
	"distributionMethod" "DocumentDistributionMethod" DEFAULT 'EMAIL' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EnvelopeItem" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"documentDataId" text NOT NULL,
	"envelopeId" text NOT NULL,
	"fileId" text NOT NULL,
	CONSTRAINT "EnvelopeItem_documentDataId_key" UNIQUE("documentDataId"),
	CONSTRAINT "EnvelopeItem_envelopeId_key" UNIQUE("envelopeId")
);
--> statement-breakpoint
CREATE TABLE "Envelope" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"completedAt" timestamp (3),
	"deletedAt" timestamp (3),
	"title" text NOT NULL,
	"status" "DocumentStatus" DEFAULT 'DRAFT' NOT NULL,
	"qrToken" text,
	"signatureLevel" text NOT NULL,
	"authOptions" jsonb,
	"formValues" jsonb,
	"userId" integer NOT NULL,
	"teamId" integer NOT NULL,
	"documentMetaId" text NOT NULL,
	CONSTRAINT "Envelope_documentMetaId_unique" UNIQUE("documentMetaId")
);
--> statement-breakpoint
CREATE TABLE "Feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"page" jsonb,
	"section" jsonb,
	"context" jsonb NOT NULL,
	"senderId" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"filesDeletedAt" timestamp (3)
);
--> statement-breakpoint
CREATE TABLE "FeedbackFile" (
	"id" serial PRIMARY KEY NOT NULL,
	"feedbackId" text NOT NULL,
	"storageKey" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"size" integer NOT NULL,
	"isScreenshot" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Field" (
	"id" text PRIMARY KEY NOT NULL,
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
	"fieldMeta" jsonb
);
--> statement-breakpoint
CREATE TABLE "Signature" (
	"id" serial PRIMARY KEY NOT NULL,
	"created" timestamp (3) DEFAULT now() NOT NULL,
	"recipientId" integer NOT NULL,
	"fieldId" text NOT NULL,
	"signatureImageAsBase64" text,
	"typedSignature" text,
	CONSTRAINT "Signature_fieldId_unique" UNIQUE("fieldId")
);
--> statement-breakpoint
CREATE TABLE "FileVersion" (
	"id" text PRIMARY KEY NOT NULL,
	"fileId" text NOT NULL,
	"kind" "FileVersionKind" NOT NULL,
	"storageKey" text NOT NULL,
	"contentPageCount" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "FileVersion_contentPageCount_check" CHECK (("FileVersion"."kind" = 'SIGNED') = ("FileVersion"."contentPageCount" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "File" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"uploadedById" integer NOT NULL,
	"contentType" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"descriptionSetBy" "FiledValueSetBy",
	"vendorId" text,
	"vendorSetBy" "FiledValueSetBy",
	"areaId" text,
	"areaSetBy" "FiledValueSetBy",
	"signedAt" timestamp (3),
	"startsOn" date,
	"endsOn" date,
	"datesSetBy" "FiledValueSetBy",
	"datesConfirmedAt" timestamp (3),
	"datesConfirmedById" integer,
	"endedAt" timestamp (3),
	"endedById" integer,
	"deletedAt" timestamp (3),
	"deletedById" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "File_dates_check" CHECK ("File"."endsOn" >= "File"."startsOn"),
	CONSTRAINT "File_datesConfirmed_check" CHECK (("File"."datesConfirmedAt" IS NULL) = ("File"."datesConfirmedById" IS NULL)),
	CONSTRAINT "File_ended_check" CHECK (("File"."endedAt" IS NULL) = ("File"."endedById" IS NULL)),
	CONSTRAINT "File_deleted_check" CHECK (("File"."deletedAt" IS NULL) = ("File"."deletedById" IS NULL)),
	CONSTRAINT "File_signedStays_check" CHECK ("File"."deletedAt" IS NULL OR "File"."signedAt" IS NULL)
);
--> statement-breakpoint
CREATE TABLE "Vendor" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"name" text NOT NULL,
	"status" "SuggestionStatus" NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "WorkArea" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"name" text NOT NULL,
	"status" "SuggestionStatus" NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "IdentityConfirmation" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" integer NOT NULL,
	"sessionId" integer NOT NULL,
	"purpose" "IdentityConfirmationPurpose" NOT NULL,
	"recipientId" integer,
	"challenge" text,
	"codeHash" text,
	"method" "IdentityConfirmationMethod",
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"passedAt" timestamp (3),
	"usedAt" timestamp (3),
	CONSTRAINT "IdentityConfirmation_recipient_check" CHECK (("IdentityConfirmation"."purpose" = 'SIGN') = ("IdentityConfirmation"."recipientId" IS NOT NULL)),
	CONSTRAINT "IdentityConfirmation_method_check" CHECK ("IdentityConfirmation"."purpose" <> 'SIGN' OR "IdentityConfirmation"."method" IS DISTINCT FROM 'EMAIL_CODE'),
	CONSTRAINT "IdentityConfirmation_passed_check" CHECK (("IdentityConfirmation"."passedAt" IS NULL) = ("IdentityConfirmation"."method" IS NULL) AND ("IdentityConfirmation"."usedAt" IS NULL OR "IdentityConfirmation"."passedAt" IS NOT NULL))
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
	"confirmedWith" "IdentityConfirmationMethod",
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"recipientId" integer NOT NULL,
	CONSTRAINT "CscSession_recipientId_unique" UNIQUE("recipientId")
);
--> statement-breakpoint
CREATE TABLE "Recipient" (
	"id" serial PRIMARY KEY NOT NULL,
	"envelopeId" text NOT NULL,
	"userId" integer,
	"email" varchar(255) NOT NULL,
	"name" varchar(255) DEFAULT '' NOT NULL,
	"token" text NOT NULL,
	"documentDeletedAt" timestamp (3),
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
	"sendStatus" "SendStatus" DEFAULT 'NOT_SENT' NOT NULL,
	CONSTRAINT "Recipient_signingOrder_required_check" CHECK ("Recipient"."role" = 'CC' OR "Recipient"."signingOrder" IS NOT NULL)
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
	"includeSenderDetails" boolean DEFAULT true NOT NULL,
	"includeSigningCertificate" boolean DEFAULT true NOT NULL,
	"documentTimezone" text,
	"documentDateFormat" text DEFAULT 'yyyy-MM-dd hh:mm a' NOT NULL,
	"delegateDocumentOwnership" boolean DEFAULT false NOT NULL,
	"defaultRecipients" jsonb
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
	"expiresAt" timestamp (3) NOT NULL,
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
	"endedAt" timestamp (3),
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
	CONSTRAINT "TeamMonthlyStat_teamId_period_key" UNIQUE("teamId","period")
);
--> statement-breakpoint
CREATE TABLE "Team" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"avatarImageId" text,
	"ownerUserId" integer NOT NULL,
	"teamGlobalSettingsId" text NOT NULL,
	CONSTRAINT "Team_url_unique" UNIQUE("url"),
	CONSTRAINT "Team_teamGlobalSettingsId_unique" UNIQUE("teamGlobalSettingsId")
);
--> statement-breakpoint
CREATE TABLE "AvatarImage" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL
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
CREATE TABLE "passkey" (
	"id" integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "passkey_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text,
	"publicKey" text NOT NULL,
	"userId" integer NOT NULL,
	"credentialID" text NOT NULL,
	"counter" integer NOT NULL,
	"deviceType" text NOT NULL,
	"backedUp" boolean NOT NULL,
	"transports" text,
	"createdAt" timestamp with time zone,
	"aaguid" text
);
--> statement-breakpoint
CREATE TABLE "rateLimit" (
	"id" integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "rateLimit_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"lastRequest" bigint NOT NULL,
	CONSTRAINT "rateLimit_key_unique" UNIQUE("key")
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
	"impersonatedBy" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "twoFactor" (
	"id" integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "twoFactor_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"secret" text NOT NULL,
	"backupCodes" text NOT NULL,
	"userId" integer NOT NULL,
	"verified" boolean,
	"failedVerificationCount" integer,
	"lockedUntil" timestamp with time zone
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
	"role" text,
	"banned" boolean,
	"banReason" text,
	"banExpires" timestamp with time zone,
	"twoFactorEnabled" boolean,
	"signature" text,
	"avatarImageId" text,
	"lastSignedIn" timestamp with time zone,
	"source" text,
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
ALTER TABLE "DocumentAuditLog" ADD CONSTRAINT "DocumentAuditLog_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD CONSTRAINT "EnvelopeItem_documentDataId_DocumentData_id_fk" FOREIGN KEY ("documentDataId") REFERENCES "public"."DocumentData"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD CONSTRAINT "EnvelopeItem_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD CONSTRAINT "EnvelopeItem_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_documentMetaId_DocumentMeta_id_fk" FOREIGN KEY ("documentMetaId") REFERENCES "public"."DocumentMeta"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_senderId_user_id_fk" FOREIGN KEY ("senderId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedbackFile" ADD CONSTRAINT "FeedbackFile_feedbackId_Feedback_id_fk" FOREIGN KEY ("feedbackId") REFERENCES "public"."Feedback"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_envelopeItemId_EnvelopeItem_id_fk" FOREIGN KEY ("envelopeItemId") REFERENCES "public"."EnvelopeItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_fieldId_Field_id_fk" FOREIGN KEY ("fieldId") REFERENCES "public"."Field"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FileVersion" ADD CONSTRAINT "FileVersion_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_uploadedById_user_id_fk" FOREIGN KEY ("uploadedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_areaId_WorkArea_id_fk" FOREIGN KEY ("areaId") REFERENCES "public"."WorkArea"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_datesConfirmedById_user_id_fk" FOREIGN KEY ("datesConfirmedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_endedById_user_id_fk" FOREIGN KEY ("endedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_deletedById_user_id_fk" FOREIGN KEY ("deletedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "WorkArea" ADD CONSTRAINT "WorkArea_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_sessionId_session_id_fk" FOREIGN KEY ("sessionId") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "SiteSettings" ADD CONSTRAINT "SiteSettings_lastModifiedByUserId_user_id_fk" FOREIGN KEY ("lastModifiedByUserId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CscCredential" ADD CONSTRAINT "CscCredential_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CscSession" ADD CONSTRAINT "CscSession_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamEmailVerification" ADD CONSTRAINT "TeamEmailVerification_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamEmail" ADD CONSTRAINT "TeamEmail_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMemberInvite" ADD CONSTRAINT "TeamMemberInvite_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TeamMonthlyStat" ADD CONSTRAINT "TeamMonthlyStat_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_avatarImageId_AvatarImage_id_fk" FOREIGN KEY ("avatarImageId") REFERENCES "public"."AvatarImage"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_ownerUserId_user_id_fk" FOREIGN KEY ("ownerUserId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Team" ADD CONSTRAINT "Team_teamGlobalSettingsId_TeamGlobalSettings_id_fk" FOREIGN KEY ("teamGlobalSettingsId") REFERENCES "public"."TeamGlobalSettings"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "UserSecurityAuditLog" ADD CONSTRAINT "UserSecurityAuditLog_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passkey" ADD CONSTRAINT "passkey_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "twoFactor" ADD CONSTRAINT "twoFactor_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "DocumentAuditLog_envelopeId_idx" ON "DocumentAuditLog" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "EnvelopeItem_fileId_idx" ON "EnvelopeItem" USING btree ("fileId");--> statement-breakpoint
CREATE INDEX "Envelope_status_idx" ON "Envelope" USING btree ("status");--> statement-breakpoint
CREATE INDEX "Envelope_userId_idx" ON "Envelope" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "Envelope_teamId_idx" ON "Envelope" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "Envelope_createdAt_idx" ON "Envelope" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Feedback_createdAt_idx" ON "Feedback" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Feedback_senderId_idx" ON "Feedback" USING btree ("senderId");--> statement-breakpoint
CREATE INDEX "FeedbackFile_feedbackId_idx" ON "FeedbackFile" USING btree ("feedbackId");--> statement-breakpoint
CREATE INDEX "FeedbackFile_createdAt_idx" ON "FeedbackFile" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Field_envelopeId_idx" ON "Field" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "Field_envelopeItemId_idx" ON "Field" USING btree ("envelopeItemId");--> statement-breakpoint
CREATE INDEX "Field_recipientId_idx" ON "Field" USING btree ("recipientId");--> statement-breakpoint
CREATE INDEX "Signature_recipientId_idx" ON "Signature" USING btree ("recipientId");--> statement-breakpoint
CREATE UNIQUE INDEX "FileVersion_fileId_storageKey_key" ON "FileVersion" USING btree ("fileId","storageKey");--> statement-breakpoint
CREATE INDEX "File_teamId_createdAt_idx" ON "File" USING btree ("teamId","createdAt");--> statement-breakpoint
CREATE INDEX "File_vendorId_idx" ON "File" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "File_areaId_idx" ON "File" USING btree ("areaId");--> statement-breakpoint
CREATE INDEX "File_deletedAt_idx" ON "File" USING btree ("deletedAt");--> statement-breakpoint
CREATE UNIQUE INDEX "Vendor_teamId_name_key" ON "Vendor" USING btree ("teamId",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "WorkArea_teamId_name_key" ON "WorkArea" USING btree ("teamId",lower("name"));--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_userId_sessionId_idx" ON "IdentityConfirmation" USING btree ("userId","sessionId");--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_sessionId_idx" ON "IdentityConfirmation" USING btree ("sessionId");--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_recipientId_idx" ON "IdentityConfirmation" USING btree ("recipientId");--> statement-breakpoint
CREATE INDEX "RateLimit_createdAt_idx" ON "RateLimit" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Recipient_token_idx" ON "Recipient" USING btree ("token");--> statement-breakpoint
CREATE INDEX "Recipient_userId_idx" ON "Recipient" USING btree ("userId");--> statement-breakpoint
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
CREATE INDEX "TeamMemberInvite_teamId_idx" ON "TeamMemberInvite" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "TeamMember_teamId_idx" ON "TeamMember" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "TeamMonthlyStat_teamId_idx" ON "TeamMonthlyStat" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "Team_name_idx" ON "Team" USING btree ("name");--> statement-breakpoint
CREATE INDEX "Team_ownerUserId_idx" ON "Team" USING btree ("ownerUserId");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "passkey_userId_idx" ON "passkey" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "passkey_credentialID_idx" ON "passkey" USING btree ("credentialID");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "twoFactor_secret_idx" ON "twoFactor" USING btree ("secret");--> statement-breakpoint
CREATE INDEX "twoFactor_userId_idx" ON "twoFactor" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");