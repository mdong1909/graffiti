CREATE TABLE "SearchLog" (
	"id" serial PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"query" text NOT NULL,
	"resultCount" integer NOT NULL,
	"pickedKind" text,
	"pickedId" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "SearchLog" ADD CONSTRAINT "SearchLog_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "SearchLog_createdAt_idx" ON "SearchLog" USING btree ("createdAt");