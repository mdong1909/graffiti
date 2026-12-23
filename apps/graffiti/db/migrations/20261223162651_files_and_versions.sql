-- void:allow-destructive
CREATE TYPE "public"."FileVersionKind" AS ENUM('UPLOADED', 'SIGNED');--> statement-breakpoint
CREATE TABLE "FileVersion" (
	"id" text PRIMARY KEY NOT NULL,
	"fileId" text NOT NULL,
	"kind" "FileVersionKind" NOT NULL,
	"storageKey" text NOT NULL,
	"contentPageCount" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "FileVersion_storageKey_unique" UNIQUE("storageKey"),
	CONSTRAINT "FileVersion_contentPageCount_check" CHECK (("FileVersion"."kind" = 'SIGNED') = ("FileVersion"."contentPageCount" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "File" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"uploadedById" integer NOT NULL,
	"contentType" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"descriptionSetBy" "FiledValueSetBy",
	"vendorId" text,
	"vendorSetBy" "FiledValueSetBy",
	"areaId" text,
	"areaSetBy" "FiledValueSetBy",
	"signedAt" timestamp (3),
	"startsOn" date,
	"endsOn" date,
	"datesSetBy" "FiledValueSetBy",
	"datesConfirmedAt" timestamp (3),
	"datesConfirmedById" integer,
	"endedAt" timestamp (3),
	"endedById" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "File_dates_check" CHECK ("File"."endsOn" >= "File"."startsOn"),
	CONSTRAINT "File_datesConfirmed_check" CHECK (("File"."datesConfirmedAt" IS NULL) = ("File"."datesConfirmedById" IS NULL)),
	CONSTRAINT "File_ended_check" CHECK (("File"."endedAt" IS NULL) = ("File"."endedById" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "FiledDocumentFile" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "FiledDocument" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "FiledDocumentFile" CASCADE;--> statement-breakpoint
DROP TABLE "FiledDocument" CASCADE;--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD COLUMN "fileId" text;--> statement-breakpoint
ALTER TABLE "FileVersion" ADD CONSTRAINT "FileVersion_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_uploadedById_user_id_fk" FOREIGN KEY ("uploadedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_areaId_WorkArea_id_fk" FOREIGN KEY ("areaId") REFERENCES "public"."WorkArea"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_datesConfirmedById_user_id_fk" FOREIGN KEY ("datesConfirmedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "File" ADD CONSTRAINT "File_endedById_user_id_fk" FOREIGN KEY ("endedById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "FileVersion_fileId_idx" ON "FileVersion" USING btree ("fileId");--> statement-breakpoint
CREATE INDEX "File_teamId_createdAt_idx" ON "File" USING btree ("teamId","createdAt");--> statement-breakpoint
CREATE INDEX "File_vendorId_idx" ON "File" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "File_areaId_idx" ON "File" USING btree ("areaId");--> statement-breakpoint
ALTER TABLE "EnvelopeItem" ADD CONSTRAINT "EnvelopeItem_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "EnvelopeItem_fileId_idx" ON "EnvelopeItem" USING btree ("fileId");