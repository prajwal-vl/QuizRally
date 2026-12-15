ALTER TABLE room ADD COLUMN title TEXT NOT NULL DEFAULT 'India Current Affairs';
--> statement-breakpoint
ALTER TABLE room ADD COLUMN bank TEXT;
--> statement-breakpoint
ALTER TABLE room ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
