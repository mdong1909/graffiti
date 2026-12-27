CREATE TABLE "TagRuleReview" (
	"id" text PRIMARY KEY NOT NULL,
	"categoryId" text NOT NULL,
	"reviewerId" integer,
	"pattern" text NOT NULL,
	"approved" boolean NOT NULL,
	"reviewedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "FileCategory" ADD COLUMN "reviewerId" integer;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD COLUMN "baseline" double precision;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD COLUMN "adjustment" double precision;--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "tagFingerprint" text;--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "tagPredictions" jsonb;--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "tagUndo" jsonb;--> statement-breakpoint
ALTER TABLE "TagRuleReview" ADD CONSTRAINT "TagRuleReview_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TagRuleReview" ADD CONSTRAINT "TagRuleReview_reviewerId_user_id_fk" FOREIGN KEY ("reviewerId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "TagRuleReview_decision" ON "TagRuleReview" USING btree ("categoryId","pattern");--> statement-breakpoint
ALTER TABLE "FileCategory" ADD CONSTRAINT "FileCategory_reviewerId_user_id_fk" FOREIGN KEY ("reviewerId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;