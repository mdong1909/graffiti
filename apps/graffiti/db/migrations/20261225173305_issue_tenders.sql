CREATE TABLE "IssueTender" (
	"issueId" text NOT NULL,
	"tenderId" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "IssueTender_issueId_tenderId_pk" PRIMARY KEY("issueId","tenderId")
);
--> statement-breakpoint
ALTER TABLE "IssueTender" ADD CONSTRAINT "IssueTender_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueTender" ADD CONSTRAINT "IssueTender_tenderId_Tender_id_fk" FOREIGN KEY ("tenderId") REFERENCES "public"."Tender"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "IssueTender_tenderId_idx" ON "IssueTender" USING btree ("tenderId");