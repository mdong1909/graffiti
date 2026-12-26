CREATE TABLE "IssueVendor" (
	"issueId" text NOT NULL,
	"vendorId" text NOT NULL,
	"createdAt" timestamp (3) NOT NULL,
	CONSTRAINT "IssueVendor_issueId_vendorId_pk" PRIMARY KEY("issueId","vendorId")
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
	"teamId" integer NOT NULL,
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
ALTER TABLE "Vendor" ADD COLUMN "uen" text;--> statement-breakpoint
ALTER TABLE "Vendor" ADD COLUMN "archivedAt" timestamp (3);--> statement-breakpoint
ALTER TABLE "Vendor" ADD COLUMN "archivedById" integer;--> statement-breakpoint
ALTER TABLE "TenderInvite" ADD COLUMN "vendorId" text;--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD CONSTRAINT "IssueVendor_issueId_Issue_id_fk" FOREIGN KEY ("issueId") REFERENCES "public"."Issue"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD CONSTRAINT "IssueVendor_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorCategory" ADD CONSTRAINT "VendorCategory_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorCategory" ADD CONSTRAINT "VendorCategory_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorAlias" ADD CONSTRAINT "VendorAlias_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorAlias" ADD CONSTRAINT "VendorAlias_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "VendorContact" ADD CONSTRAINT "VendorContact_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "IssueVendor_vendorId_idx" ON "IssueVendor" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "VendorCategory_categoryId_idx" ON "VendorCategory" USING btree ("categoryId");--> statement-breakpoint
CREATE UNIQUE INDEX "VendorAlias_teamId_name_key" ON "VendorAlias" USING btree ("teamId",lower("name"));--> statement-breakpoint
CREATE INDEX "VendorAlias_vendorId_idx" ON "VendorAlias" USING btree ("vendorId");--> statement-breakpoint
CREATE UNIQUE INDEX "VendorContact_vendorId_email_key" ON "VendorContact" USING btree ("vendorId",lower("email")) WHERE "VendorContact"."email" <> '';--> statement-breakpoint
CREATE INDEX "VendorContact_vendorId_idx" ON "VendorContact" USING btree ("vendorId");--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_archivedById_user_id_fk" FOREIGN KEY ("archivedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TenderInvite" ADD CONSTRAINT "TenderInvite_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "Vendor_teamId_uen_key" ON "Vendor" USING btree ("teamId","uen");--> statement-breakpoint
CREATE INDEX "TenderInvite_vendorId_idx" ON "TenderInvite" USING btree ("vendorId");--> statement-breakpoint
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_archived_check" CHECK (("Vendor"."archivedAt" IS NULL) = ("Vendor"."archivedById" IS NULL));--> statement-breakpoint
-- Every invite sent before now gets its vendor: its bid's, else the one with its name, made when there is none.
UPDATE "TenderInvite" i SET "vendorId" = f."vendorId"
FROM "TenderBid" b JOIN "File" f ON f."bidId" = b."id"
WHERE b."inviteId" = i."id" AND f."vendorId" IS NOT NULL;--> statement-breakpoint
INSERT INTO "Vendor" ("id", "teamId", "name", "status")
SELECT 'vendor_' || substr(md5(random()::text || i."id"), 1, 16), t."teamId", i."vendorName", 'APPROVED'
FROM "TenderInvite" i JOIN "Tender" t ON t."id" = i."tenderId"
WHERE i."vendorId" IS NULL
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "TenderInvite" i SET "vendorId" = v."id"
FROM "Tender" t JOIN "Vendor" v ON v."teamId" = t."teamId"
WHERE t."id" = i."tenderId" AND i."vendorId" IS NULL AND lower(v."name") = lower(i."vendorName");--> statement-breakpoint
INSERT INTO "VendorContact" ("id", "vendorId", "email")
SELECT 'vendor_contact_' || substr(md5(random()::text || i."id"), 1, 16), i."vendorId", i."email"
FROM "TenderInvite" i WHERE i."vendorId" IS NOT NULL
ON CONFLICT DO NOTHING;
