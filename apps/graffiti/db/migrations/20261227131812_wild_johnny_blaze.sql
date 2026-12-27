CREATE TABLE "EquipmentCategory" (
	"equipmentId" text NOT NULL,
	"categoryId" text NOT NULL,
	CONSTRAINT "EquipmentCategory_equipmentId_categoryId_pk" PRIMARY KEY("equipmentId","categoryId")
);
--> statement-breakpoint
ALTER TABLE "EquipmentCategory" ADD CONSTRAINT "EquipmentCategory_equipmentId_Equipment_id_fk" FOREIGN KEY ("equipmentId") REFERENCES "public"."Equipment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "EquipmentCategory" ADD CONSTRAINT "EquipmentCategory_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "EquipmentCategory_categoryId_idx" ON "EquipmentCategory" USING btree ("categoryId");