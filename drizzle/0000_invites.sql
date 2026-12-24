CREATE TABLE invite_rooms (
  room TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  listing TEXT NOT NULL,
  network TEXT,
  name TEXT NOT NULL,
  players INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX room_search ON invite_rooms(network, expires);
--> statement-breakpoint
CREATE INDEX room_expiry ON invite_rooms(expires);
--> statement-breakpoint
CREATE TABLE invite_offers (
  room TEXT NOT NULL REFERENCES invite_rooms(room) ON DELETE CASCADE,
  id TEXT NOT NULL,
  offer TEXT NOT NULL,
  answer TEXT,
  expires INTEGER NOT NULL,
  PRIMARY KEY (room, id)
);
--> statement-breakpoint
CREATE INDEX offer_expiry ON invite_offers(expires);
--> statement-breakpoint
CREATE TABLE invite_limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  hits INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX limit_expiry ON invite_limits(expires);
