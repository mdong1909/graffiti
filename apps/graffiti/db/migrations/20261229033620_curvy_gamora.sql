ALTER TYPE "public"."EstateMemberRole" ADD VALUE 'CONTRACTOR';--> statement-breakpoint
ALTER TABLE "File" ADD COLUMN "uploadedByVendorId" text;--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD COLUMN "sharedAt" timestamp (3);--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD COLUMN "sharedById" integer;--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD COLUMN "unsharedAt" timestamp (3);--> statement-breakpoint
ALTER TABLE "EstateMemberInvite" ADD COLUMN "vendorId" text;--> statement-breakpoint
ALTER TABLE "EstateMember" ADD COLUMN "vendorId" text;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_uploadedByVendorId_Vendor_id_fk" FOREIGN KEY ("uploadedByVendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD CONSTRAINT "IssueVendor_sharedById_user_id_fk" FOREIGN KEY ("sharedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMemberInvite" ADD CONSTRAINT "EstateMemberInvite_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EstateMember" ADD CONSTRAINT "EstateMember_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "File_uploadedByVendorId_idx" ON "File" USING btree ("uploadedByVendorId");--> statement-breakpoint
CREATE INDEX "EstateMemberInvite_vendorId_idx" ON "EstateMemberInvite" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "EstateMember_vendorId_idx" ON "EstateMember" USING btree ("vendorId");--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD CONSTRAINT "IssueVendor_shared_check" CHECK (("IssueVendor"."sharedAt" IS NULL) = ("IssueVendor"."sharedById" IS NULL));--> statement-breakpoint
ALTER TABLE "IssueVendor" ADD CONSTRAINT "IssueVendor_unshared_check" CHECK ("IssueVendor"."unsharedAt" IS NULL OR "IssueVendor"."sharedAt" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "EstateMemberInvite" ADD CONSTRAINT "EstateMemberInvite_access_check" CHECK (("EstateMemberInvite"."role"::text = 'CONTRACTOR') = ("EstateMemberInvite"."vendorId" IS NOT NULL) AND NOT ("EstateMemberInvite"."isAdmin" AND "EstateMemberInvite"."vendorId" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "EstateMember" ADD CONSTRAINT "EstateMember_access_check" CHECK (("EstateMember"."role"::text = 'CONTRACTOR') = ("EstateMember"."vendorId" IS NOT NULL) AND NOT ("EstateMember"."isAdmin" AND "EstateMember"."vendorId" IS NOT NULL));