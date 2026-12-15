CREATE TABLE room (id INTEGER PRIMARY KEY, started INTEGER);
--> statement-breakpoint
CREATE TABLE player (token TEXT PRIMARY KEY, room INTEGER NOT NULL, name TEXT COLLATE NOCASE NOT NULL, UNIQUE(room,name));
--> statement-breakpoint
CREATE TABLE answer (token TEXT NOT NULL, q INTEGER NOT NULL, points INTEGER NOT NULL, PRIMARY KEY(token,q));
--> statement-breakpoint
CREATE TABLE host (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
