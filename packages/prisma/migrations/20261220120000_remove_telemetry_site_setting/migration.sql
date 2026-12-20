-- The telemetry site setting schema was removed; a leftover row would fail site settings parsing.
DELETE FROM "SiteSettings" WHERE "id" = 'telemetry.installation';
