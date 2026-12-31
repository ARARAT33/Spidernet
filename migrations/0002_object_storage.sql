-- Move full page bodies to Backblaze B2 while keeping searchable metadata in D1.
ALTER TABLE pages ADD COLUMN object_key TEXT;
ALTER TABLE pages ADD COLUMN content_bytes INTEGER;
