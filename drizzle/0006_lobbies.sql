ALTER TABLE room ADD COLUMN lobby TEXT NOT NULL DEFAULT 'main';
--> statement-breakpoint
CREATE INDEX room_lobby_round ON room(lobby,id);
