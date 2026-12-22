-- void:allow-destructive
ALTER TABLE "AdminTag" DROP CONSTRAINT "AdminTag_adminRuleId_AdminRule_id_fk";--> statement-breakpoint
ALTER TABLE "AdminTag" DROP COLUMN "adminRuleId";--> statement-breakpoint
DROP TABLE "AdminRuleMatch";--> statement-breakpoint
DROP TABLE "AdminRule";--> statement-breakpoint
DROP TYPE "public"."AdminRuleMode";
