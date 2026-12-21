-- void:allow-destructive
ALTER TABLE "WebhookCall" ALTER COLUMN "eventType" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "WebhookCall" ALTER COLUMN "eventId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "WebhookCall" DROP COLUMN "event";--> statement-breakpoint
ALTER TABLE "Webhook" DROP COLUMN "version";--> statement-breakpoint
ALTER TABLE "Webhook" DROP COLUMN "eventTriggers";--> statement-breakpoint
DROP TYPE "public"."WebhookTriggerEvents";