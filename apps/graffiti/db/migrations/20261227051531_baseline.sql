-- The trigram indexes use gin_trgm_ops, which needs the extension before they are created.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TYPE "public"."DocumentDistributionMethod" AS ENUM('EMAIL', 'NONE');--> statement-breakpoint
CREATE TYPE "public"."DocumentSigningOrder" AS ENUM('PARALLEL', 'SEQUENTIAL');--> statement-breakpoint
CREATE TYPE "public"."DocumentStatus" AS ENUM('DRAFT', 'PENDING', 'COMPLETED', 'REJECTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."EstateMemberInviteStatus" AS ENUM('ACCEPTED', 'PENDING', 'DECLINED');--> statement-breakpoint
CREATE TYPE "public"."EstateMemberRole" AS ENUM('AGENT', 'COUNCIL');--> statement-breakpoint
CREATE TYPE "public"."FieldType" AS ENUM('SIGNATURE', 'INITIALS', 'NAME', 'EMAIL', 'DATE', 'TEXT', 'CHECKBOX');--> statement-breakpoint
CREATE TYPE "public"."FileCategoryStatus" AS ENUM('APPLIED', 'REMOVED', 'UNSURE');--> statement-breakpoint
CREATE TYPE "public"."FileVersionKind" AS ENUM('UPLOADED', 'SIGNED');--> statement-breakpoint
CREATE TYPE "public"."FiledValueSetBy" AS ENUM('AI', 'PERSON');--> statement-breakpoint
CREATE TYPE "public"."IdentityConfirmationMethod" AS ENUM('PASSWORD', 'PASSKEY', 'EMAIL_CODE');--> statement-breakpoint
CREATE TYPE "public"."IdentityConfirmationPurpose" AS ENUM('SIGN', 'ADD_PASSKEY', 'SIGN_IN');--> statement-breakpoint
CREATE TYPE "public"."IssueStatus" AS ENUM('TODO', 'DOING', 'DONE');--> statement-breakpoint
CREATE TYPE "public"."ReadStatus" AS ENUM('NOT_OPENED', 'OPENED');--> statement-breakpoint
CREATE TYPE "public"."RecipientRole" AS ENUM('CC', 'SIGNER');--> statement-breakpoint
CREATE TYPE "public"."SendStatus" AS ENUM('NOT_SENT', 'SENT');--> statement-breakpoint
CREATE TYPE "public"."SigningStatus" AS ENUM('NOT_SIGNED', 'SIGNED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."SuggestionStatus" AS ENUM('SUGGESTED', 'APPROVED');--> statement-breakpoint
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
	"timezone" text DEFAULT 'Asia/Singapore',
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
	"estateId" integer NOT NULL,
	"documentMetaId" text NOT NULL,
	CONSTRAINT "Envelope_documentMetaId_unique" UNIQUE("documentMetaId")
);
--> statement-breakpoint
CREATE TABLE "Equipment" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"name" text NOT NULL,
	"icon" text NOT NULL,
	"location" text NOT NULL,
	"vendorId" text,
	"model" text NOT NULL,
	"notes" text NOT NULL,
	"count" integer,
	"retiredAt" timestamp (3),
	"retiredById" integer,
	"createdById" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "Equipment_count_check" CHECK ("Equipment"."count" > 0),
	CONSTRAINT "Equipment_retired_check" CHECK (("Equipment"."retiredAt" IS NULL) = ("Equipment"."retiredById" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "EquipmentFile" (
	"id" text PRIMARY KEY NOT NULL,
	"equipmentId" text NOT NULL,
	"itemId" text,
	"unitId" text,
	"fileId" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "EquipmentFile_link_key" UNIQUE NULLS NOT DISTINCT("equipmentId","itemId","unitId","fileId"),
	CONSTRAINT "EquipmentFile_unit_check" CHECK ("EquipmentFile"."unitId" IS NULL OR "EquipmentFile"."itemId" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "EquipmentItem" (
	"id" text PRIMARY KEY NOT NULL,
	"equipmentId" text NOT NULL,
	"name" text NOT NULL,
	"location" text NOT NULL,
	"retiredAt" timestamp (3),
	"retiredById" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "EquipmentItem_retired_check" CHECK (("EquipmentItem"."retiredAt" IS NULL) = ("EquipmentItem"."retiredById" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "EquipmentUnit" (
	"id" text PRIMARY KEY NOT NULL,
	"itemId" text NOT NULL,
	"serialNumber" text NOT NULL,
	"installedOn" date,
	"replacedOn" date,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "EquipmentUnit_days_check" CHECK ("EquipmentUnit"."replacedOn" >= "EquipmentUnit"."installedOn")
);
--> statement-breakpoint
CREATE TABLE "Event" (
	"id" serial PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"kind" text NOT NULL,
	"actorId" integer,
	"actorName" text,
	"actorEmail" text,
	"thingType" text NOT NULL,
	"thingId" text NOT NULL,
	"data" jsonb NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "FeedCommentReaction" (
	"commentId" text NOT NULL,
	"postId" text NOT NULL,
	"userId" integer NOT NULL,
	"emoji" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "FeedCommentReaction_commentId_userId_emoji_pk" PRIMARY KEY("commentId","userId","emoji")
);
--> statement-breakpoint
CREATE TABLE "FeedComment" (
	"id" text PRIMARY KEY NOT NULL,
	"postId" text NOT NULL,
	"authorId" integer NOT NULL,
	"text" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "FeedPostEvent" (
	"eventId" integer PRIMARY KEY NOT NULL,
	"postId" text NOT NULL,
	"data" jsonb
);
--> statement-breakpoint
CREATE TABLE "FeedPost" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"key" text NOT NULL,
	"thingType" text NOT NULL,
	"thingId" text,
	"activeAt" timestamp (3) NOT NULL,
	"activeById" integer
);
--> statement-breakpoint
CREATE TABLE "FeedReaction" (
	"postId" text NOT NULL,
	"userId" integer NOT NULL,
	"emoji" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "FeedReaction_postId_userId_emoji_pk" PRIMARY KEY("postId","userId","emoji")
);
--> statement-breakpoint
CREATE TABLE "FeedRead" (
	"estateId" integer NOT NULL,
	"userId" integer NOT NULL,
	"readAt" timestamp (3) NOT NULL,
	CONSTRAINT "FeedRead_estateId_userId_pk" PRIMARY KEY("estateId","userId")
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
CREATE TABLE "Category" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "FileCategory" (
	"fileId" text NOT NULL,
	"categoryId" text NOT NULL,
	"status" "FileCategoryStatus" NOT NULL,
	"setBy" "FiledValueSetBy" NOT NULL,
	CONSTRAINT "FileCategory_fileId_categoryId_pk" PRIMARY KEY("fileId","categoryId")
);
--> statement-breakpoint
CREATE TABLE "FileVersion" (
	"id" text PRIMARY KEY NOT NULL,
	"fileId" text NOT NULL,
	"kind" "FileVersionKind" NOT NULL,
	"storageKey" text NOT NULL,
	"previewKey" text,
	"sampleKey" text,
	"text" text,
	"contentPageCount" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "FileVersion_contentPageCount_check" CHECK (("FileVersion"."kind" = 'SIGNED') = ("FileVersion"."contentPageCount" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "File" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"uploadedById" integer NOT NULL,
	"bidId" text,
	"contentType" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"descriptionSetBy" "FiledValueSetBy",
	"vendorId" text,
	"vendorSetBy" "FiledValueSetBy",
	"categoriesCheckedAt" timestamp (3),
	"signedAt" timestamp (3),
	"deletedAt" timestamp (3),
	"deletedById" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "File_deleted_check" CHECK (("File"."deletedAt" IS NULL) = ("File"."deletedById" IS NULL)),
	CONSTRAINT "File_signedStays_check" CHECK ("File"."deletedAt" IS NULL OR "File"."signedAt" IS NULL)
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
CREATE TABLE "IssueCategory" (
	"issueId" text NOT NULL,
	"categoryId" text NOT NULL,
	CONSTRAINT "IssueCategory_issueId_categoryId_pk" PRIMARY KEY("issueId","categoryId")
);
--> statement-breakpoint
CREATE TABLE "IssueCommentText" (
	"id" text PRIMARY KEY NOT NULL,
	"commentId" text NOT NULL,
	"text" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "IssueComment" (
	"id" text PRIMARY KEY NOT NULL,
	"issueId" text NOT NULL,
	"authorId" integer NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	"editedAt" timestamp (3),
	"deletedAt" timestamp (3),
	"deletedById" integer,
	"erasedAt" timestamp (3),
	"erasedById" integer
);
--> statement-breakpoint
CREATE TABLE "IssueFile" (
	"issueId" text NOT NULL,
	"fileId" text NOT NULL,
	"commentId" text,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "IssueFile_issueId_fileId_pk" PRIMARY KEY("issueId","fileId")
);
--> statement-breakpoint
CREATE TABLE "IssueFollower" (
	"issueId" text NOT NULL,
	"userId" integer NOT NULL,
	CONSTRAINT "IssueFollower_issueId_userId_pk" PRIMARY KEY("issueId","userId")
);
--> statement-breakpoint
CREATE TABLE "IssueRead" (
	"issueId" text NOT NULL,
	"userId" integer NOT NULL,
	"readAt" timestamp (3) NOT NULL,
	CONSTRAINT "IssueRead_issueId_userId_pk" PRIMARY KEY("issueId","userId")
);
--> statement-breakpoint
CREATE TABLE "IssueTender" (
	"issueId" text NOT NULL,
	"tenderId" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "IssueTender_issueId_tenderId_pk" PRIMARY KEY("issueId","tenderId")
);
--> statement-breakpoint
CREATE TABLE "IssueVendor" (
	"issueId" text NOT NULL,
	"vendorId" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "IssueVendor_issueId_vendorId_pk" PRIMARY KEY("issueId","vendorId")
);
--> statement-breakpoint
CREATE TABLE "Issue" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"number" integer NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" "IssueStatus" DEFAULT 'TODO' NOT NULL,
	"ownerId" integer NOT NULL,
	"dueOn" date,
	"createdById" integer,
	"lastUpdateAt" timestamp (3) NOT NULL,
	"quietReportedAt" timestamp (3),
	"closedAt" timestamp (3),
	"closedById" integer,
	"createdAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EstateMap" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"drawing" jsonb NOT NULL,
	"importedById" integer NOT NULL,
	"importedAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "MapPin" (
	"id" text PRIMARY KEY NOT NULL,
	"mapId" text NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"note" text,
	"equipmentId" text,
	"equipmentItemId" text,
	"floorId" text NOT NULL,
	"x" double precision NOT NULL,
	"y" double precision NOT NULL,
	"placeId" text,
	"level" integer,
	"facing" double precision,
	"createdById" integer NOT NULL,
	"updatedById" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "MapPin_equipment_check" CHECK (num_nonnulls("MapPin"."equipmentId", "MapPin"."equipmentItemId") = CASE WHEN "MapPin"."kind" = 'equipment' THEN 1 ELSE 0 END)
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
CREATE TABLE "Notification" (
	"id" serial PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"userId" integer NOT NULL,
	"kind" text NOT NULL,
	"actorId" integer,
	"actorName" text,
	"thingId" text NOT NULL,
	"sourceId" text,
	"data" jsonb NOT NULL,
	"at" timestamp (3) NOT NULL,
	"readAt" timestamp (3)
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
CREATE TABLE "SearchLog" (
	"id" serial PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"query" text NOT NULL,
	"resultCount" integer NOT NULL,
	"pickedKind" text,
	"pickedId" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EstateEmailVerification" (
	"estateId" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"token" text NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "EstateEmailVerification_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "EstateEmail" (
	"estateId" integer PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	CONSTRAINT "EstateEmail_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "EstateGlobalSettings" (
	"id" text PRIMARY KEY NOT NULL,
	"mcstNumber" text,
	"includeSenderDetails" boolean DEFAULT true NOT NULL,
	"includeSigningCertificate" boolean DEFAULT true NOT NULL,
	"documentTimezone" text DEFAULT 'Asia/Singapore',
	"documentDateFormat" text DEFAULT 'yyyy-MM-dd hh:mm a' NOT NULL,
	"delegateDocumentOwnership" boolean DEFAULT false NOT NULL,
	"defaultRecipients" jsonb,
	"issueOwnerId" integer
);
--> statement-breakpoint
CREATE TABLE "EstateMemberInvite" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"email" text NOT NULL,
	"token" text NOT NULL,
	"status" "EstateMemberInviteStatus" DEFAULT 'PENDING' NOT NULL,
	"role" "EstateMemberRole" NOT NULL,
	"isAdmin" boolean DEFAULT false NOT NULL,
	"estateId" integer NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"resentAt" timestamp (3),
	CONSTRAINT "EstateMemberInvite_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "EstateMember" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"role" "EstateMemberRole" NOT NULL,
	"isAdmin" boolean DEFAULT false NOT NULL,
	"userId" integer NOT NULL,
	"estateId" integer NOT NULL,
	"endedAt" timestamp (3),
	CONSTRAINT "EstateMember_userId_estateId_key" UNIQUE("userId","estateId")
);
--> statement-breakpoint
CREATE TABLE "EstateMonthlyStat" (
	"id" text PRIMARY KEY NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"estateId" integer NOT NULL,
	"period" text NOT NULL,
	"documentCount" integer DEFAULT 0 NOT NULL,
	"emailCount" integer DEFAULT 0 NOT NULL,
	"apiCount" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "EstateMonthlyStat_estateId_period_key" UNIQUE("estateId","period")
);
--> statement-breakpoint
CREATE TABLE "Estate" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"avatarImageId" text,
	"ownerUserId" integer NOT NULL,
	"estateGlobalSettingsId" text NOT NULL,
	CONSTRAINT "Estate_url_unique" UNIQUE("url"),
	CONSTRAINT "Estate_estateGlobalSettingsId_unique" UNIQUE("estateGlobalSettingsId")
);
--> statement-breakpoint
CREATE TABLE "TenderBid" (
	"id" text PRIMARY KEY NOT NULL,
	"inviteId" text NOT NULL,
	"storageKey" text NOT NULL,
	"fileName" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text,
	"uen" text,
	"acraName" text,
	"acraStatus" text,
	"submittedAt" timestamp (3) with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "TenderInvite" (
	"id" text PRIMARY KEY NOT NULL,
	"tenderId" text NOT NULL,
	"vendorId" text,
	"vendorName" text NOT NULL,
	"email" text NOT NULL,
	"tokenHash" text NOT NULL,
	"sentAt" timestamp (3),
	"declinedAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Tender" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"createdById" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"closesAt" timestamp (3) with time zone NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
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
CREATE TABLE "VendorCategory" (
	"vendorId" text NOT NULL,
	"categoryId" text NOT NULL,
	CONSTRAINT "VendorCategory_vendorId_categoryId_pk" PRIMARY KEY("vendorId","categoryId")
);
--> statement-breakpoint
CREATE TABLE "VendorAlias" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "VendorAlias_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"estateId" integer NOT NULL,
	"vendorId" text NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "VendorContact" (
	"id" text PRIMARY KEY NOT NULL,
	"vendorId" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "VendorContact_known_check" CHECK ("VendorContact"."name" <> '' OR "VendorContact"."email" <> '' OR "VendorContact"."phone" <> '')
);
--> statement-breakpoint
CREATE TABLE "Vendor" (
	"id" text PRIMARY KEY NOT NULL,
	"estateId" integer NOT NULL,
	"name" text NOT NULL,
	"uen" text,
	"status" "SuggestionStatus" NOT NULL,
	"logoImageId" text,
	"logoWebsite" text,
	"isLogoChosen" boolean DEFAULT false NOT NULL,
	"archivedAt" timestamp (3),
	"archivedById" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "Vendor_archived_check" CHECK (("Vendor"."archivedAt" IS NULL) = ("Vendor"."archivedById" IS NULL))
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
	"whatsappNumber" text,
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
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Envelope" ADD CONSTRAINT "Envelope_documentMetaId_DocumentMeta_id_fk" FOREIGN KEY ("documentMetaId") REFERENCES "public"."DocumentMeta"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_retiredById_user_id_fk" FOREIGN KEY ("retiredById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_equipmentId_Equipment_id_fk" FOREIGN KEY ("equipmentId") REFERENCES "public"."Equipment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_itemId_EquipmentItem_id_fk" FOREIGN KEY ("itemId") REFERENCES "public"."EquipmentItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_unitId_EquipmentUnit_id_fk" FOREIGN KEY ("unitId") REFERENCES "public"."EquipmentUnit"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentItem" ADD CONSTRAINT "EquipmentItem_equipmentId_Equipment_id_fk" FOREIGN KEY ("equipmentId") REFERENCES "public"."Equipment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentItem" ADD CONSTRAINT "EquipmentItem_retiredById_user_id_fk" FOREIGN KEY ("retiredById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentUnit" ADD CONSTRAINT "EquipmentUnit_itemId_EquipmentItem_id_fk" FOREIGN KEY ("itemId") REFERENCES "public"."EquipmentItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Event" ADD CONSTRAINT "Event_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedCommentReaction" ADD CONSTRAINT "FeedCommentReaction_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedCommentReaction" ADD CONSTRAINT "FeedCommentReaction_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedComment" ADD CONSTRAINT "FeedComment_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedComment" ADD CONSTRAINT "FeedComment_authorId_user_id_fk" FOREIGN KEY ("authorId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedPostEvent" ADD CONSTRAINT "FeedPostEvent_eventId_Event_id_fk" FOREIGN KEY ("eventId") REFERENCES "public"."Event"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedPostEvent" ADD CONSTRAINT "FeedPostEvent_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedPost" ADD CONSTRAINT "FeedPost_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedReaction" ADD CONSTRAINT "FeedReaction_postId_FeedPost_id_fk" FOREIGN KEY ("postId") REFERENCES "public"."FeedPost"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedReaction" ADD CONSTRAINT "FeedReaction_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedRead" ADD CONSTRAINT "FeedRead_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedRead" ADD CONSTRAINT "FeedRead_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_senderId_user_id_fk" FOREIGN KEY ("senderId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedbackFile" ADD CONSTRAINT "FeedbackFile_feedbackId_Feedback_id_fk" FOREIGN KEY ("feedbackId") REFERENCES "public"."Feedback"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_envelopeItemId_EnvelopeItem_id_fk" FOREIGN KEY ("envelopeItemId") REFERENCES "public"."EnvelopeItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Field" ADD CONSTRAINT "Field_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Signature" ADD CONSTRAINT "Signature_fieldId_Field_id_fk" FOREIGN KEY ("fieldId") REFERENCES "public"."Field"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Category" ADD CONSTRAINT "Category_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD CONSTRAINT "FileCategory_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD CONSTRAINT "FileCategory_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FileVersion" ADD CONSTRAINT "FileVersion_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_uploadedById_user_id_fk" FOREIGN KEY ("uploadedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_bidId_TenderBid_id_fk" FOREIGN KEY ("bidId") REFERENCES "public"."TenderBid"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_deletedById_user_id_fk" FOREIGN KEY ("deletedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_sessionId_session_id_fk" FOREIGN KEY ("sessionId") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueCategory" ADD CONSTRAINT "IssueCategory_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueCategory" ADD CONSTRAINT "IssueCategory_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueCommentText" ADD CONSTRAINT "IssueCommentText_commentId_IssueComment_id_fk" FOREIGN KEY ("commentId") REFERENCES "public"."IssueComment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueComment" ADD CONSTRAINT "IssueComment_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueComment" ADD CONSTRAINT "IssueComment_authorId_user_id_fk" FOREIGN KEY ("authorId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueComment" ADD CONSTRAINT "IssueComment_deletedById_user_id_fk" FOREIGN KEY ("deletedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueComment" ADD CONSTRAINT "IssueComment_erasedById_user_id_fk" FOREIGN KEY ("erasedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueFile" ADD CONSTRAINT "IssueFile_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueFile" ADD CONSTRAINT "IssueFile_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueFile" ADD CONSTRAINT "IssueFile_commentId_IssueComment_id_fk" FOREIGN KEY ("commentId") REFERENCES "public"."IssueComment"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueFollower" ADD CONSTRAINT "IssueFollower_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueFollower" ADD CONSTRAINT "IssueFollower_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueRead" ADD CONSTRAINT "IssueRead_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueRead" ADD CONSTRAINT "IssueRead_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueTender" ADD CONSTRAINT "IssueTender_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueTender" ADD CONSTRAINT "IssueTender_tenderId_Tender_id_fk" FOREIGN KEY ("tenderId") REFERENCES "public"."Tender"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD CONSTRAINT "IssueVendor_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD CONSTRAINT "IssueVendor_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_ownerId_user_id_fk" FOREIGN KEY ("ownerId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_closedById_user_id_fk" FOREIGN KEY ("closedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMap" ADD CONSTRAINT "EstateMap_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMap" ADD CONSTRAINT "EstateMap_importedById_user_id_fk" FOREIGN KEY ("importedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_mapId_EstateMap_id_fk" FOREIGN KEY ("mapId") REFERENCES "public"."EstateMap"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_equipmentId_Equipment_id_fk" FOREIGN KEY ("equipmentId") REFERENCES "public"."Equipment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_equipmentItemId_EquipmentItem_id_fk" FOREIGN KEY ("equipmentItemId") REFERENCES "public"."EquipmentItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_updatedById_user_id_fk" FOREIGN KEY ("updatedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "SiteSettings" ADD CONSTRAINT "SiteSettings_lastModifiedByUserId_user_id_fk" FOREIGN KEY ("lastModifiedByUserId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CscCredential" ADD CONSTRAINT "CscCredential_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CscSession" ADD CONSTRAINT "CscSession_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_envelopeId_Envelope_id_fk" FOREIGN KEY ("envelopeId") REFERENCES "public"."Envelope"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "SearchLog" ADD CONSTRAINT "SearchLog_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateEmailVerification" ADD CONSTRAINT "EstateEmailVerification_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateEmail" ADD CONSTRAINT "EstateEmail_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateGlobalSettings" ADD CONSTRAINT "EstateGlobalSettings_issueOwnerId_user_id_fk" FOREIGN KEY ("issueOwnerId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMemberInvite" ADD CONSTRAINT "EstateMemberInvite_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMember" ADD CONSTRAINT "EstateMember_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMember" ADD CONSTRAINT "EstateMember_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMonthlyStat" ADD CONSTRAINT "EstateMonthlyStat_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Estate" ADD CONSTRAINT "Estate_avatarImageId_AvatarImage_id_fk" FOREIGN KEY ("avatarImageId") REFERENCES "public"."AvatarImage"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Estate" ADD CONSTRAINT "Estate_ownerUserId_user_id_fk" FOREIGN KEY ("ownerUserId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Estate" ADD CONSTRAINT "Estate_estateGlobalSettingsId_EstateGlobalSettings_id_fk" FOREIGN KEY ("estateGlobalSettingsId") REFERENCES "public"."EstateGlobalSettings"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TenderBid" ADD CONSTRAINT "TenderBid_inviteId_TenderInvite_id_fk" FOREIGN KEY ("inviteId") REFERENCES "public"."TenderInvite"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TenderInvite" ADD CONSTRAINT "TenderInvite_tenderId_Tender_id_fk" FOREIGN KEY ("tenderId") REFERENCES "public"."Tender"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TenderInvite" ADD CONSTRAINT "TenderInvite_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Tender" ADD CONSTRAINT "Tender_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Tender" ADD CONSTRAINT "Tender_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "UserSecurityAuditLog" ADD CONSTRAINT "UserSecurityAuditLog_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorCategory" ADD CONSTRAINT "VendorCategory_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorCategory" ADD CONSTRAINT "VendorCategory_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorAlias" ADD CONSTRAINT "VendorAlias_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorAlias" ADD CONSTRAINT "VendorAlias_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorContact" ADD CONSTRAINT "VendorContact_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_estateId_Estate_id_fk" FOREIGN KEY ("estateId") REFERENCES "public"."Estate"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_logoImageId_AvatarImage_id_fk" FOREIGN KEY ("logoImageId") REFERENCES "public"."AvatarImage"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_archivedById_user_id_fk" FOREIGN KEY ("archivedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passkey" ADD CONSTRAINT "passkey_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "twoFactor" ADD CONSTRAINT "twoFactor_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "DocumentAuditLog_envelopeId_idx" ON "DocumentAuditLog" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "EnvelopeItem_fileId_idx" ON "EnvelopeItem" USING btree ("fileId");--> statement-breakpoint
CREATE INDEX "Envelope_status_idx" ON "Envelope" USING btree ("status");--> statement-breakpoint
CREATE INDEX "Envelope_userId_idx" ON "Envelope" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "Envelope_estateId_idx" ON "Envelope" USING btree ("estateId");--> statement-breakpoint
CREATE INDEX "Envelope_createdAt_idx" ON "Envelope" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Equipment_estateId_idx" ON "Equipment" USING btree ("estateId");--> statement-breakpoint
CREATE INDEX "Equipment_vendorId_idx" ON "Equipment" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "EquipmentFile_itemId_idx" ON "EquipmentFile" USING btree ("itemId");--> statement-breakpoint
CREATE INDEX "EquipmentFile_unitId_idx" ON "EquipmentFile" USING btree ("unitId");--> statement-breakpoint
CREATE INDEX "EquipmentFile_fileId_idx" ON "EquipmentFile" USING btree ("fileId");--> statement-breakpoint
CREATE INDEX "EquipmentItem_equipmentId_idx" ON "EquipmentItem" USING btree ("equipmentId");--> statement-breakpoint
CREATE INDEX "EquipmentUnit_itemId_idx" ON "EquipmentUnit" USING btree ("itemId");--> statement-breakpoint
CREATE UNIQUE INDEX "EquipmentUnit_itemId_current_key" ON "EquipmentUnit" USING btree ("itemId") WHERE "EquipmentUnit"."replacedOn" IS NULL;--> statement-breakpoint
CREATE INDEX "Event_estateId_createdAt_id_idx" ON "Event" USING btree ("estateId","createdAt","id");--> statement-breakpoint
CREATE INDEX "Event_thingId_idx" ON "Event" USING btree ("thingId");--> statement-breakpoint
CREATE INDEX "FeedCommentReaction_postId_idx" ON "FeedCommentReaction" USING btree ("postId");--> statement-breakpoint
CREATE INDEX "FeedComment_postId_createdAt_idx" ON "FeedComment" USING btree ("postId","createdAt");--> statement-breakpoint
CREATE INDEX "FeedPostEvent_postId_idx" ON "FeedPostEvent" USING btree ("postId");--> statement-breakpoint
CREATE UNIQUE INDEX "FeedPost_estateId_key_key" ON "FeedPost" USING btree ("estateId","key");--> statement-breakpoint
CREATE INDEX "FeedPost_estateId_activeAt_id_idx" ON "FeedPost" USING btree ("estateId","activeAt","id");--> statement-breakpoint
CREATE INDEX "Feedback_createdAt_idx" ON "Feedback" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Feedback_senderId_idx" ON "Feedback" USING btree ("senderId");--> statement-breakpoint
CREATE INDEX "FeedbackFile_feedbackId_idx" ON "FeedbackFile" USING btree ("feedbackId");--> statement-breakpoint
CREATE INDEX "FeedbackFile_createdAt_idx" ON "FeedbackFile" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Field_envelopeId_idx" ON "Field" USING btree ("envelopeId");--> statement-breakpoint
CREATE INDEX "Field_envelopeItemId_idx" ON "Field" USING btree ("envelopeItemId");--> statement-breakpoint
CREATE INDEX "Field_recipientId_idx" ON "Field" USING btree ("recipientId");--> statement-breakpoint
CREATE INDEX "Signature_recipientId_idx" ON "Signature" USING btree ("recipientId");--> statement-breakpoint
CREATE UNIQUE INDEX "Category_estateId_name_key" ON "Category" USING btree ("estateId",lower("name"));--> statement-breakpoint
CREATE INDEX "FileCategory_categoryId_idx" ON "FileCategory" USING btree ("categoryId");--> statement-breakpoint
CREATE UNIQUE INDEX "FileVersion_fileId_storageKey_key" ON "FileVersion" USING btree ("fileId","storageKey");--> statement-breakpoint
CREATE INDEX "FileVersion_text_idx" ON "FileVersion" USING gin (to_tsvector('simple', "text"));--> statement-breakpoint
CREATE INDEX "File_estateId_createdAt_idx" ON "File" USING btree ("estateId","createdAt");--> statement-breakpoint
CREATE UNIQUE INDEX "File_bidId_key" ON "File" USING btree ("bidId");--> statement-breakpoint
CREATE INDEX "File_vendorId_idx" ON "File" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "File_deletedAt_idx" ON "File" USING btree ("deletedAt");--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_userId_sessionId_idx" ON "IdentityConfirmation" USING btree ("userId","sessionId");--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_sessionId_idx" ON "IdentityConfirmation" USING btree ("sessionId");--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_recipientId_idx" ON "IdentityConfirmation" USING btree ("recipientId");--> statement-breakpoint
CREATE INDEX "IssueCategory_categoryId_idx" ON "IssueCategory" USING btree ("categoryId");--> statement-breakpoint
CREATE INDEX "IssueCommentText_commentId_createdAt_idx" ON "IssueCommentText" USING btree ("commentId","createdAt");--> statement-breakpoint
CREATE INDEX "IssueComment_issueId_createdAt_idx" ON "IssueComment" USING btree ("issueId","createdAt");--> statement-breakpoint
CREATE INDEX "IssueFile_fileId_idx" ON "IssueFile" USING btree ("fileId");--> statement-breakpoint
CREATE INDEX "IssueTender_tenderId_idx" ON "IssueTender" USING btree ("tenderId");--> statement-breakpoint
CREATE INDEX "IssueVendor_vendorId_idx" ON "IssueVendor" USING btree ("vendorId");--> statement-breakpoint
CREATE UNIQUE INDEX "Issue_estateId_number_key" ON "Issue" USING btree ("estateId","number");--> statement-breakpoint
CREATE INDEX "Issue_ownerId_idx" ON "Issue" USING btree ("ownerId");--> statement-breakpoint
CREATE UNIQUE INDEX "EstateMap_estateId_key" ON "EstateMap" USING btree ("estateId");--> statement-breakpoint
CREATE INDEX "MapPin_mapId_idx" ON "MapPin" USING btree ("mapId");--> statement-breakpoint
CREATE UNIQUE INDEX "MapPin_equipmentId_key" ON "MapPin" USING btree ("equipmentId");--> statement-breakpoint
CREATE UNIQUE INDEX "MapPin_equipmentItemId_key" ON "MapPin" USING btree ("equipmentItemId");--> statement-breakpoint
CREATE INDEX "RateLimit_createdAt_idx" ON "RateLimit" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Notification_userId_at_idx" ON "Notification" USING btree ("userId","at");--> statement-breakpoint
CREATE INDEX "Notification_sourceId_idx" ON "Notification" USING btree ("sourceId");--> statement-breakpoint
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
CREATE INDEX "SearchLog_createdAt_idx" ON "SearchLog" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "EstateMemberInvite_estateId_idx" ON "EstateMemberInvite" USING btree ("estateId");--> statement-breakpoint
CREATE INDEX "EstateMember_estateId_idx" ON "EstateMember" USING btree ("estateId");--> statement-breakpoint
CREATE INDEX "EstateMonthlyStat_estateId_idx" ON "EstateMonthlyStat" USING btree ("estateId");--> statement-breakpoint
CREATE INDEX "Estate_name_idx" ON "Estate" USING btree ("name");--> statement-breakpoint
CREATE INDEX "Estate_ownerUserId_idx" ON "Estate" USING btree ("ownerUserId");--> statement-breakpoint
CREATE UNIQUE INDEX "TenderBid_inviteId_key" ON "TenderBid" USING btree ("inviteId");--> statement-breakpoint
CREATE INDEX "TenderInvite_vendorId_idx" ON "TenderInvite" USING btree ("vendorId");--> statement-breakpoint
CREATE UNIQUE INDEX "TenderInvite_tokenHash_key" ON "TenderInvite" USING btree ("tokenHash");--> statement-breakpoint
CREATE UNIQUE INDEX "TenderInvite_tenderId_email_key" ON "TenderInvite" USING btree ("tenderId",lower("email"));--> statement-breakpoint
CREATE INDEX "Tender_estateId_closesAt_idx" ON "Tender" USING btree ("estateId","closesAt");--> statement-breakpoint
CREATE INDEX "VendorCategory_categoryId_idx" ON "VendorCategory" USING btree ("categoryId");--> statement-breakpoint
CREATE UNIQUE INDEX "VendorAlias_estateId_name_key" ON "VendorAlias" USING btree ("estateId",lower("name"));--> statement-breakpoint
CREATE INDEX "VendorAlias_vendorId_idx" ON "VendorAlias" USING btree ("vendorId");--> statement-breakpoint
CREATE UNIQUE INDEX "VendorContact_vendorId_email_key" ON "VendorContact" USING btree ("vendorId",lower("email")) WHERE "VendorContact"."email" <> '';--> statement-breakpoint
CREATE INDEX "VendorContact_vendorId_idx" ON "VendorContact" USING btree ("vendorId");--> statement-breakpoint
CREATE UNIQUE INDEX "Vendor_estateId_name_key" ON "Vendor" USING btree ("estateId",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "Vendor_estateId_uen_key" ON "Vendor" USING btree ("estateId","uen");--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "passkey_userId_idx" ON "passkey" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "passkey_credentialID_idx" ON "passkey" USING btree ("credentialID");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "twoFactor_secret_idx" ON "twoFactor" USING btree ("secret");--> statement-breakpoint
CREATE INDEX "twoFactor_userId_idx" ON "twoFactor" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint

-- What happened stays as it was written. A delete from inside another trigger is the estate's own, cascading.
-- `void db seed` drops the tables but not this function, so it may already be here.
CREATE OR REPLACE FUNCTION "refuse_event_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
		RETURN OLD;
	END IF;

	RAISE EXCEPTION 'Events cannot be changed or deleted';
END;
$$;--> statement-breakpoint

CREATE TRIGGER "Event_refuse_change" BEFORE UPDATE OR DELETE ON "Event" FOR EACH ROW EXECUTE FUNCTION "refuse_event_change"();--> statement-breakpoint

-- A delete or update from inside another trigger is the estate's or user's own, cascading.
-- `void db seed` drops the tables but not these functions, so they may already be here.
CREATE OR REPLACE FUNCTION "refuse_tender_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF pg_trigger_depth() > 1 THEN
		IF TG_OP = 'DELETE' THEN
			RETURN OLD;
		END IF;

		RETURN NEW;
	END IF;

	RAISE EXCEPTION 'Tenders cannot be changed or deleted';
END;
$$;--> statement-breakpoint

CREATE TRIGGER "Tender_refuse_change" BEFORE UPDATE OR DELETE ON "Tender" FOR EACH ROW EXECUTE FUNCTION "refuse_tender_change"();--> statement-breakpoint

-- Sending a new link changes only its hash and when it was sent. Another email or tender would hand over the bid.
CREATE TRIGGER "TenderInvite_refuse_change" BEFORE UPDATE OF "id", "tenderId", "vendorName", "email" OR DELETE ON "TenderInvite" FOR EACH ROW EXECUTE FUNCTION "refuse_tender_change"();--> statement-breakpoint

-- A bid can be sent and replaced until its tender closes, by the database's clock, and never after.
CREATE OR REPLACE FUNCTION "refuse_late_bid"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	closes timestamptz;
BEGIN
	IF TG_OP = 'DELETE' THEN
		IF pg_trigger_depth() > 1 THEN
			RETURN OLD;
		END IF;

		RAISE EXCEPTION 'Bids cannot be deleted';
	END IF;

	IF TG_OP = 'UPDATE' AND (NEW."id" <> OLD."id" OR NEW."inviteId" <> OLD."inviteId") THEN
		RAISE EXCEPTION 'Bids cannot be moved to another vendor';
	END IF;

	SELECT t."closesAt" INTO closes
	FROM "TenderInvite" i JOIN "Tender" t ON t."id" = i."tenderId"
	WHERE i."id" = NEW."inviteId";

	IF closes <= clock_timestamp() THEN
		RAISE EXCEPTION 'This tender has closed' USING ERRCODE = 'TD001';
	END IF;

	RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER "TenderBid_refuse_late" BEFORE INSERT OR UPDATE OR DELETE ON "TenderBid" FOR EACH ROW EXECUTE FUNCTION "refuse_late_bid"();--> statement-breakpoint

-- The signing history is evidence, so it stays as it was written. Deleting a draft or an estate clears `envelopeId` from
-- inside the foreign key's own trigger, and that is the only change let through.
-- `void db seed` drops the tables but not this function, so it may already be here.
CREATE OR REPLACE FUNCTION "refuse_document_audit_log_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF TG_OP = 'UPDATE'
		AND pg_trigger_depth() > 1
		AND to_jsonb(NEW) - 'envelopeId' = to_jsonb(OLD) - 'envelopeId'
	THEN
		RETURN NEW;
	END IF;

	RAISE EXCEPTION 'The signing history cannot be changed or deleted';
END;
$$;--> statement-breakpoint

CREATE TRIGGER "DocumentAuditLog_refuse_change" BEFORE UPDATE OR DELETE ON "DocumentAuditLog" FOR EACH ROW EXECUTE FUNCTION "refuse_document_audit_log_change"();
