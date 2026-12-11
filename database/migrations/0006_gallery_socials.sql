-- 0006 (Dec 2026): a gallery piece can link to several social posts, chosen from a list in the CRM.
-- socials = JSON list, e.g. [{"platform":"instagram","url":"https://instagram.com/p/…"},{"platform":"tiktok","url":"…"}]
-- platform ids: see crm/src/lib/types.ts → SOCIAL_PLATFORMS (and src/data/brand-glyphs.ts → platforms).
-- The old single platform / post_url columns stay, filled with the first link, so older code keeps working.
-- Run once:  npx wrangler d1 execute jaytech9 --remote --file=database/migrations/0006_gallery_socials.sql
ALTER TABLE gallery_items ADD COLUMN socials TEXT;

-- Move links saved the old way into the new list.
UPDATE gallery_items
   SET socials = json_array(json_object('platform', platform, 'url', post_url))
 WHERE socials IS NULL AND platform IS NOT NULL AND post_url IS NOT NULL AND post_url <> '';
