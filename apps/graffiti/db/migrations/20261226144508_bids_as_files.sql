ALTER TABLE "File" ADD COLUMN "bidId" text;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_bidId_TenderBid_id_fk" FOREIGN KEY ("bidId") REFERENCES "public"."TenderBid"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "File_bidId_key" ON "File" USING btree ("bidId");--> statement-breakpoint
-- The bids sent before now become files too, as `bid-file.server.ts` adds them.
INSERT INTO "Vendor" ("id", "teamId", "name", "status")
SELECT 'vendor_' || substr(md5(random()::text || b."id"), 1, 16), t."teamId", i."vendorName", 'APPROVED'
FROM "TenderBid" b JOIN "TenderInvite" i ON i."id" = b."inviteId" JOIN "Tender" t ON t."id" = i."tenderId"
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "File" ("id", "teamId", "uploadedById", "bidId", "contentType", "name", "vendorId", "createdAt", "updatedAt")
SELECT 'file_' || substr(md5(random()::text || b."id"), 1, 16), t."teamId", t."createdById", b."id", 'application/pdf',
	left(i."vendorName" || ' - ' || t."title", 255), v."id", t."closesAt" AT TIME ZONE 'UTC', now()
FROM "TenderBid" b JOIN "TenderInvite" i ON i."id" = b."inviteId" JOIN "Tender" t ON t."id" = i."tenderId"
	JOIN "Vendor" v ON v."teamId" = t."teamId" AND lower(v."name") = lower(i."vendorName");--> statement-breakpoint
INSERT INTO "FileVersion" ("id", "fileId", "kind", "storageKey", "createdAt")
SELECT 'file_version_' || substr(md5(random()::text || f."id"), 1, 16), f."id", 'UPLOADED', b."storageKey", f."createdAt"
FROM "File" f JOIN "TenderBid" b ON b."id" = f."bidId";
