ALTER TABLE "Category" ADD COLUMN "color" text DEFAULT 'blue' NOT NULL;--> statement-breakpoint
WITH "starting" ("name", "color") AS (
	VALUES
		('finance', 'green'),
		('meeting', 'yellow'),
		('cleaning', 'cyan'),
		('security', 'indigo'),
		('lifts', 'plum'),
		('landscaping', 'lime'),
		('pest control', 'teal'),
		('plumbing and electrical', 'cyan'),
		('fire safety', 'pink'),
		('building repairs', 'violet'),
		('insurance', 'blue'),
		('managing agent', 'grape')
), "picked" AS (
	SELECT
		"Category"."id",
		coalesce(
			"starting"."color",
			(ARRAY['blue', 'lime', 'pink', 'teal', 'violet', 'yellow', 'indigo', 'green', 'grape', 'cyan', 'plum'])[
				(row_number() OVER (PARTITION BY "estateId", "starting"."name" IS NULL ORDER BY "createdAt", "id") - 1) % 11 + 1
			]
		) AS "color"
	FROM "Category"
	LEFT JOIN "starting" ON "starting"."name" = lower("Category"."name")
)
UPDATE "Category"
SET "color" = "picked"."color"
FROM "picked"
WHERE "picked"."id" = "Category"."id";
