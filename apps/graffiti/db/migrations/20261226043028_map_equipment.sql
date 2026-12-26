ALTER TABLE "MapPin" ADD COLUMN "equipmentId" text;--> statement-breakpoint
ALTER TABLE "MapPin" ADD COLUMN "equipmentItemId" text;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_equipmentId_Equipment_id_fk" FOREIGN KEY ("equipmentId") REFERENCES "public"."Equipment"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_equipmentItemId_EquipmentItem_id_fk" FOREIGN KEY ("equipmentItemId") REFERENCES "public"."EquipmentItem"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "MapPin_equipmentId_key" ON "MapPin" USING btree ("equipmentId");--> statement-breakpoint
CREATE UNIQUE INDEX "MapPin_equipmentItemId_key" ON "MapPin" USING btree ("equipmentItemId");--> statement-breakpoint
ALTER TABLE "MapPin" ADD CONSTRAINT "MapPin_equipment_check" CHECK (num_nonnulls("MapPin"."equipmentId", "MapPin"."equipmentItemId") = CASE WHEN "MapPin"."kind" = 'equipment' THEN 1 ELSE 0 END);