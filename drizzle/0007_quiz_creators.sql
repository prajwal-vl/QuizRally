ALTER TABLE room ADD COLUMN owner_hash TEXT;
--> statement-breakpoint
CREATE INDEX room_owner_lobby ON room(owner_hash,lobby);
