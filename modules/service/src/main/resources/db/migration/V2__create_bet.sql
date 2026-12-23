CREATE TABLE bet (
  id          UUID PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT,
  wager       INTEGER NOT NULL CHECK (wager > 0),
  status      TEXT NOT NULL CHECK (status IN
                ('pending', 'rejected', 'active', 'settled', 'void')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
