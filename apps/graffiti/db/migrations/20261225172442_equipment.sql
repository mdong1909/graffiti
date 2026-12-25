CREATE TABLE "Equipment" (
	"id" text PRIMARY KEY NOT NULL,
	"teamId" integer NOT NULL,
	"name" text NOT NULL,
	"icon" text NOT NULL,
	"location" text NOT NULL,
	"vendorId" text,
	"model" text NOT NULL,
	"notes" text NOT NULL,
	"count" integer,
	"retiredAt" timestamp (3),
	"retiredById" integer,
	"createdById" integer NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "Equipment_count_check" CHECK ("Equipment"."count" > 0),
	CONSTRAINT "Equipment_retired_check" CHECK (("Equipment"."retiredAt" IS NULL) = ("Equipment"."retiredById" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "EquipmentFile" (
	"id" text PRIMARY KEY NOT NULL,
	"equipmentId" text NOT NULL,
	"itemId" text,
	"unitId" text,
	"fileId" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "EquipmentFile_link_key" UNIQUE NULLS NOT DISTINCT("equipmentId","itemId","unitId","fileId"),
	CONSTRAINT "EquipmentFile_unit_check" CHECK ("EquipmentFile"."unitId" IS NULL OR "EquipmentFile"."itemId" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "EquipmentItem" (
	"id" text PRIMARY KEY NOT NULL,
	"equipmentId" text NOT NULL,
	"name" text NOT NULL,
	"location" text NOT NULL,
	"retiredAt" timestamp (3),
	"retiredById" integer,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "EquipmentItem_retired_check" CHECK (("EquipmentItem"."retiredAt" IS NULL) = ("EquipmentItem"."retiredById" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "EquipmentUnit" (
	"id" text PRIMARY KEY NOT NULL,
	"itemId" text NOT NULL,
	"serialNumber" text NOT NULL,
	"installedOn" date,
	"replacedOn" date,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "EquipmentUnit_days_check" CHECK ("EquipmentUnit"."replacedOn" >= "EquipmentUnit"."installedOn")
);
--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_teamId_Team_id_fk" FOREIGN KEY ("teamId") REFERENCES "public"."Team"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_vendorId_Vendor_id_fk" FOREIGN KEY ("vendorId") REFERENCES "public"."Vendor"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_retiredById_user_id_fk" FOREIGN KEY ("retiredById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_createdById_user_id_fk" FOREIGN KEY ("createdById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_equipmentId_Equipment_id_fk" FOREIGN KEY ("equipmentId") REFERENCES "public"."Equipment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_itemId_EquipmentItem_id_fk" FOREIGN KEY ("itemId") REFERENCES "public"."EquipmentItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_unitId_EquipmentUnit_id_fk" FOREIGN KEY ("unitId") REFERENCES "public"."EquipmentUnit"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentFile" ADD CONSTRAINT "EquipmentFile_fileId_File_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."File"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentItem" ADD CONSTRAINT "EquipmentItem_equipmentId_Equipment_id_fk" FOREIGN KEY ("equipmentId") REFERENCES "public"."Equipment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentItem" ADD CONSTRAINT "EquipmentItem_retiredById_user_id_fk" FOREIGN KEY ("retiredById") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentUnit" ADD CONSTRAINT "EquipmentUnit_itemId_EquipmentItem_id_fk" FOREIGN KEY ("itemId") REFERENCES "public"."EquipmentItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Equipment_teamId_idx" ON "Equipment" USING btree ("teamId");--> statement-breakpoint
CREATE INDEX "Equipment_vendorId_idx" ON "Equipment" USING btree ("vendorId");--> statement-breakpoint
CREATE INDEX "EquipmentFile_itemId_idx" ON "EquipmentFile" USING btree ("itemId");--> statement-breakpoint
CREATE INDEX "EquipmentFile_unitId_idx" ON "EquipmentFile" USING btree ("unitId");--> statement-breakpoint
CREATE INDEX "EquipmentFile_fileId_idx" ON "EquipmentFile" USING btree ("fileId");--> statement-breakpoint
CREATE INDEX "EquipmentItem_equipmentId_idx" ON "EquipmentItem" USING btree ("equipmentId");--> statement-breakpoint
CREATE INDEX "EquipmentUnit_itemId_idx" ON "EquipmentUnit" USING btree ("itemId");--> statement-breakpoint
CREATE UNIQUE INDEX "EquipmentUnit_itemId_current_key" ON "EquipmentUnit" USING btree ("itemId") WHERE "EquipmentUnit"."replacedOn" IS NULL;