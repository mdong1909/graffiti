CREATE TYPE "public"."FileCategoryStatus" AS ENUM('APPLIED', 'REMOVED');--> statement-breakpoint
CREATE TABLE "Category" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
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
ALTER TABLE "Category" ADD CONSTRAINT "Category_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD CONSTRAINT "FileCategory_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FileCategory" ADD CONSTRAINT "FileCategory_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "Category_teamId_name_key" ON "Category" USING btree ("teamId",lower("name"));--> statement-breakpoint
CREATE INDEX "FileCategory_categoryId_idx" ON "FileCategory" USING btree ("categoryId");--> statement-breakpoint
-- Areas of work become categories, and keep their ids. "Other" doesn't: a file nobody can place has no category.
-- The old table and columns stay, so the version of the app that is running keeps working until the new one is up.
INSERT INTO "Category" ("id", "teamId", "name", "description", "createdAt")
SELECT "WorkArea"."id", "WorkArea"."teamId", "WorkArea"."name", coalesce("Starting"."description", ''), "WorkArea"."createdAt"
FROM "WorkArea" LEFT JOIN (VALUES
	('Cleaning', 'Contracts, quotations, invoices and reports for cleaning the estate'),
	('Security', 'Contracts, quotations, invoices and reports for security guards and systems'),
	('Lifts', 'Contracts, quotations, invoices and reports for lift maintenance and repair'),
	('Landscaping', 'Contracts, quotations, invoices and reports for gardening and landscaping'),
	('Pest control', 'Contracts, quotations, invoices and reports for pest control'),
	('Plumbing and electrical', 'Contracts, quotations, invoices and reports for plumbing and electrical work'),
	('Fire safety', 'Contracts, quotations, invoices and reports for fire alarms, extinguishers and fire safety'),
	('Building repairs', 'Contracts, quotations, invoices and reports for small repairs to the building, such as leaks, doors and tiles, but not a project to repair and repaint the whole estate'),
	('Insurance', 'The estate''s insurance policies, certificates and claims'),
	('Managing agent', 'The managing agent''s appointment, contract and fees')
) AS "Starting" ("name", "description") ON lower("Starting"."name") = lower("WorkArea"."name")
WHERE lower("WorkArea"."name") <> 'other';--> statement-breakpoint
INSERT INTO "Category" ("id", "teamId", "name", "description")
SELECT 'category_' || replace(gen_random_uuid()::text, '-', ''), "Team"."id", "Starting"."name", "Starting"."description"
FROM "Team" CROSS JOIN (VALUES
	('Finance', 'The estate''s money records: monthly financial statements with any bank statements and ledgers attached, payment listings with their invoices, budgets and audits'),
	('Meeting', 'The notice, agenda or minutes of a council meeting or general meeting')
) AS "Starting" ("name", "description")
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "FileCategory" ("fileId", "categoryId", "status", "setBy")
SELECT "File"."id", "Category"."id", 'APPLIED', coalesce("File"."areaSetBy", 'PERSON')
FROM "File" INNER JOIN "Category" ON "Category"."id" = "File"."areaId";
