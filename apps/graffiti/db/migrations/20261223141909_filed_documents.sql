CREATE TYPE "public"."FiledValueSetBy" AS ENUM('AI', 'PERSON');--> statement-breakpoint
CREATE TYPE "public"."SuggestionStatus" AS ENUM('SUGGESTED', 'APPROVED');--> statement-breakpoint
CREATE TABLE "FiledDocumentFile" (
	"id" text PRIMARY KEY NOT NULL,
	"filedDocumentId" text NOT NULL,
	"storageKey" text NOT NULL,
	"title" text NOT NULL,
	"order" integer NOT NULL,
	"contentPageCount" integer NOT NULL,
	CONSTRAINT "FiledDocumentFile_storageKey_unique" UNIQUE("storageKey")
);
--> statement-breakpoint
CREATE TABLE "FiledDocument" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"sourceTool" text NOT NULL,
	"sourceId" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"descriptionSetBy" "FiledValueSetBy",
	"vendorId" text,
	"vendorSetBy" "FiledValueSetBy",
	"areaId" text,
	"areaSetBy" "FiledValueSetBy",
	"signedAt" timestamp (3) NOT NULL,
	"startsOn" date,
	"endsOn" date,
	"datesSetBy" "FiledValueSetBy",
	"datesConfirmedAt" timestamp (3),
	"datesConfirmedById" integer,
	"endedAt" timestamp (3),
	"endedById" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "FiledDocument_sourceTool_sourceId_key" UNIQUE("sourceTool","sourceId"),
	CONSTRAINT "FiledDocument_dates_check" CHECK ("FiledDocument"."endsOn" >= "FiledDocument"."startsOn"),
	CONSTRAINT "FiledDocument_datesConfirmed_check" CHECK (("FiledDocument"."datesConfirmedAt" IS NULL) = ("FiledDocument"."datesConfirmedById" IS NULL)),
	CONSTRAINT "FiledDocument_ended_check" CHECK (("FiledDocument"."endedAt" IS NULL) = ("FiledDocument"."endedById" IS NULL))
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
ALTER TABLE "FiledDocumentFile" ADD CONSTRAINT "FiledDocumentFile_filedDocumentId_FiledDocument_id_fk" FOREIGN KEY ("filedDocumentId") REFERENCES "public"."FiledDocument"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FiledDocument" ADD CONSTRAINT "FiledDocument_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FiledDocument" ADD CONSTRAINT "FiledDocument_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FiledDocument" ADD CONSTRAINT "FiledDocument_areaId_WorkArea_id_fk" FOREIGN KEY ("areaId") REFERENCES "public"."WorkArea"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FiledDocument" ADD CONSTRAINT "FiledDocument_datesConfirmedById_user_id_fk" FOREIGN KEY ("datesConfirmedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FiledDocument" ADD CONSTRAINT "FiledDocument_endedById_user_id_fk" FOREIGN KEY ("endedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "WorkArea" ADD CONSTRAINT "WorkArea_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "FiledDocumentFile_filedDocumentId_idx" ON "FiledDocumentFile" USING btree ("filedDocumentId");--> statement-breakpoint
CREATE INDEX "FiledDocument_teamId_signedAt_idx" ON "FiledDocument" USING btree ("teamId","signedAt");--> statement-breakpoint
CREATE INDEX "FiledDocument_vendorId_idx" ON "FiledDocument" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "FiledDocument_areaId_idx" ON "FiledDocument" USING btree ("areaId");--> statement-breakpoint
CREATE UNIQUE INDEX "Vendor_teamId_name_key" ON "Vendor" USING btree ("teamId",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "WorkArea_teamId_name_key" ON "WorkArea" USING btree ("teamId",lower("name"));--> statement-breakpoint
-- A new estate gets these from `insertTeam`; this is for the ones there already are.
INSERT INTO "WorkArea" ("id", "teamId", "name", "status")
SELECT 'work_area_' || replace(gen_random_uuid()::text, '-', ''), "Team"."id", "area"."name", 'APPROVED'
FROM "Team"
CROSS JOIN (VALUES
	('Cleaning'),
	('Security'),
	('Lifts'),
	('Landscaping'),
	('Pest control'),
	('Plumbing and electrical'),
	('Fire safety'),
	('Building repairs'),
	('Insurance'),
	('Managing agent'),
	('Other')
) AS "area" ("name");
