CREATE TYPE "public"."IdentityConfirmationMethod" AS ENUM('PASSWORD', 'PASSKEY', 'EMAIL_CODE');--> statement-breakpoint
CREATE TYPE "public"."IdentityConfirmationPurpose" AS ENUM('SIGN', 'ADD_PASSKEY');--> statement-breakpoint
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
ALTER TABLE "CscSession" ADD COLUMN "confirmedWith" "IdentityConfirmationMethod";--> statement-breakpoint
ALTER TABLE "Recipient" ADD COLUMN "userId" integer;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_sessionId_session_id_fk" FOREIGN KEY ("sessionId") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IdentityConfirmation" ADD CONSTRAINT "IdentityConfirmation_recipientId_Recipient_id_fk" FOREIGN KEY ("recipientId") REFERENCES "public"."Recipient"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_userId_sessionId_idx" ON "IdentityConfirmation" USING btree ("userId","sessionId");--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_sessionId_idx" ON "IdentityConfirmation" USING btree ("sessionId");--> statement-breakpoint
CREATE INDEX "IdentityConfirmation_recipientId_idx" ON "IdentityConfirmation" USING btree ("recipientId");--> statement-breakpoint
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Recipient_userId_idx" ON "Recipient" USING btree ("userId");--> statement-breakpoint
-- Contracts already out for signing: whoever has, or had, a membership in the document's team signs as that account.
-- Finished signatures keep no account, because these signers signed by link.
UPDATE "Recipient" SET "userId" = "user"."id"
FROM "Envelope", "TeamMember", "user"
WHERE "Envelope"."id" = "Recipient"."envelopeId"
	AND "TeamMember"."teamId" = "Envelope"."teamId"
	AND "user"."id" = "TeamMember"."userId"
	AND lower("user"."email") = lower(btrim("Recipient"."email"))
	AND "Recipient"."signingStatus" = 'NOT_SIGNED';
