CREATE TYPE "public"."IssueStatus" AS ENUM('TODO', 'DOING', 'DONE');--> statement-breakpoint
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
CREATE TABLE "Issue" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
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
ALTER TABLE "TeamGlobalSettings" ADD COLUMN "issueOwnerId" integer;--> statement-breakpoint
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
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_ownerId_user_id_fk" FOREIGN KEY ("ownerId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Issue" ADD CONSTRAINT "Issue_closedById_user_id_fk" FOREIGN KEY ("closedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "IssueCategory_categoryId_idx" ON "IssueCategory" USING btree ("categoryId");--> statement-breakpoint
CREATE INDEX "IssueCommentText_commentId_createdAt_idx" ON "IssueCommentText" USING btree ("commentId","createdAt");--> statement-breakpoint
CREATE INDEX "IssueComment_issueId_createdAt_idx" ON "IssueComment" USING btree ("issueId","createdAt");--> statement-breakpoint
CREATE INDEX "IssueFile_fileId_idx" ON "IssueFile" USING btree ("fileId");--> statement-breakpoint
CREATE UNIQUE INDEX "Issue_teamId_number_key" ON "Issue" USING btree ("teamId","number");--> statement-breakpoint
CREATE INDEX "Issue_ownerId_idx" ON "Issue" USING btree ("ownerId");--> statement-breakpoint
ALTER TABLE "TeamGlobalSettings" ADD CONSTRAINT "TeamGlobalSettings_issueOwnerId_user_id_fk" FOREIGN KEY ("issueOwnerId") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;