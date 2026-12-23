-- The primary key serves lookups by bettor_id.
-- UNIQUE (bet_id) serves lookups by bet_id.
CREATE TABLE opponent (
  bettor_id UUID NOT NULL REFERENCES bettor(id),
  bet_id    UUID NOT NULL UNIQUE REFERENCES bet(id),
  PRIMARY KEY (bettor_id, bet_id)
);
