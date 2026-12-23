CREATE TABLE bettor (
  id            UUID PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  balance       INTEGER NOT NULL DEFAULT 100 CHECK (balance >= 0)
);
