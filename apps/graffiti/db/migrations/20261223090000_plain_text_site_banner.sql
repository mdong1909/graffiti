-- The site banner is plain text in a tone now, not HTML in its own colors. Its tags would show as typed, so they go and
-- the common entities become their characters. The old colors stay, because the version before this one needs them
-- until it's replaced; the next edit drops them.
UPDATE "SiteSettings"
SET "data" = "data" || jsonb_build_object(
	'content', trim(replace(replace(replace(replace(replace(replace(
		regexp_replace(
			regexp_replace("data"->>'content', '<(br|/p|/div|/li)[^>]*>', ' ', 'gi'),
			'</?[a-z][^>]*>', '', 'gi'
		),
		'&nbsp;', ' '), '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&#39;', ''''), '&amp;', '&')),
	'tone', 'info'
)
WHERE "id" = 'site.banner' AND "data" ? 'content' AND NOT "data" ? 'tone';
