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
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_senderId_user_id_fk" FOREIGN KEY ("senderId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FeedbackFile" ADD CONSTRAINT "FeedbackFile_feedbackId_Feedback_id_fk" FOREIGN KEY ("feedbackId") REFERENCES "public"."Feedback"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Feedback_createdAt_idx" ON "Feedback" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "Feedback_senderId_idx" ON "Feedback" USING btree ("senderId");--> statement-breakpoint
CREATE INDEX "FeedbackFile_feedbackId_idx" ON "FeedbackFile" USING btree ("feedbackId");--> statement-breakpoint
CREATE INDEX "FeedbackFile_createdAt_idx" ON "FeedbackFile" USING btree ("createdAt");