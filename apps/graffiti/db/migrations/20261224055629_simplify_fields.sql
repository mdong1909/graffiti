-- void:allow-destructive
ALTER TABLE "Field" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
-- A read-only field on a document already sent was drawn from its settings. Its value moves to where a signer's goes.
UPDATE "Field" SET "inserted" = true, "customText" = "Field"."fieldMeta"->>(CASE "Field"."type" WHEN 'TEXT' THEN 'text' WHEN 'NUMBER' THEN 'value' ELSE 'defaultValue' END)
FROM "Envelope"
WHERE "Envelope"."id" = "Field"."envelopeId" AND "Envelope"."status" <> 'DRAFT' AND "Field"."fieldMeta" @> '{"readOnly": true}'
	AND (
		("Field"."type" = 'TEXT' AND "Field"."fieldMeta"->>'text' <> '')
		OR ("Field"."type" = 'NUMBER' AND "Field"."fieldMeta"->>'value' <> '')
		OR ("Field"."type" = 'DROPDOWN' AND "Field"."fieldMeta"->'values' @> jsonb_build_array(jsonb_build_object('value', "Field"."fieldMeta"->'defaultValue')))
	);--> statement-breakpoint
-- The ticked options are stored by their position. A radio field has one, a checkbox field a list.
UPDATE "Field" SET "inserted" = true, "customText" = (
	SELECT CASE "Field"."type" WHEN 'RADIO' THEN min("position" - 1)::text ELSE jsonb_agg("position" - 1 ORDER BY "position")::text END
	FROM jsonb_array_elements("Field"."fieldMeta"->'values') WITH ORDINALITY AS "options" ("option", "position")
	WHERE "option" @> '{"checked": true}'
)
FROM "Envelope"
WHERE "Envelope"."id" = "Field"."envelopeId" AND "Envelope"."status" <> 'DRAFT' AND "Field"."type" IN ('RADIO', 'CHECKBOX')
	AND "Field"."fieldMeta" @> '{"readOnly": true, "values": [{"checked": true}]}';--> statement-breakpoint
-- A number or a chosen option is already stored as its text.
UPDATE "Field" SET "type" = 'TEXT', "fieldMeta" = CASE WHEN jsonb_typeof("fieldMeta") = 'object' THEN jsonb_strip_nulls(jsonb_build_object(
	'type', 'text',
	'label', "fieldMeta"->'label',
	'placeholder', "fieldMeta"->'placeholder',
	'required', "fieldMeta"->'required',
	'fontSize', "fieldMeta"->'fontSize'
)) END
WHERE "type" IN ('NUMBER', 'DROPDOWN');--> statement-breakpoint
-- A group could need one tick across all its fields. On their own, each of them would need one, so they become optional.
UPDATE "Field" SET "fieldMeta" = "fieldMeta" - ARRAY['required', 'validationRule', 'validationLength']
WHERE "type" IN ('RADIO', 'CHECKBOX') AND "groupId" IS NOT NULL AND jsonb_typeof("fieldMeta") = 'object';--> statement-breakpoint
UPDATE "Field" SET
	"type" = 'CHECKBOX',
	"customText" = CASE WHEN "customText" = '' THEN '' ELSE '[' || "customText" || ']' END,
	"fieldMeta" = CASE WHEN jsonb_typeof("fieldMeta") = 'object' THEN "fieldMeta" || '{"type": "checkbox", "validationRule": "Select at most", "validationLength": 1}' END
WHERE "type" = 'RADIO';--> statement-breakpoint
UPDATE "Field" SET "fieldMeta" = jsonb_set("fieldMeta", '{values}', (
	SELECT coalesce(jsonb_agg("option" - 'checked' ORDER BY "position"), '[]')
	FROM jsonb_array_elements("fieldMeta"->'values') WITH ORDINALITY AS "options" ("option", "position")
))
WHERE "type" = 'CHECKBOX' AND jsonb_typeof("fieldMeta"->'values') = 'array';--> statement-breakpoint
UPDATE "Field" SET "fieldMeta" = "fieldMeta" - ARRAY['readOnly', 'overflow', 'textAlign', 'verticalAlign', 'lineHeight', 'letterSpacing', 'characterLimit', 'text']
WHERE jsonb_typeof("fieldMeta") = 'object';--> statement-breakpoint
DROP TYPE "public"."FieldType";--> statement-breakpoint
CREATE TYPE "public"."FieldType" AS ENUM('SIGNATURE', 'FREE_SIGNATURE', 'INITIALS', 'NAME', 'EMAIL', 'DATE', 'TEXT', 'CHECKBOX');--> statement-breakpoint
ALTER TABLE "Field" ALTER COLUMN "type" SET DATA TYPE "public"."FieldType" USING "type"::"public"."FieldType";--> statement-breakpoint
ALTER TABLE "Field" DROP COLUMN "externalId";--> statement-breakpoint
ALTER TABLE "Field" DROP COLUMN "groupId";
