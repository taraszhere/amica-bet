CREATE TABLE vote (
  bettor_id        UUID NOT NULL REFERENCES bettor(id),
  bet_id           UUID NOT NULL REFERENCES bet(id),
  chosen_winner_id UUID NOT NULL REFERENCES bettor(id),
  PRIMARY KEY (bettor_id, bet_id)
);

-- The primary key already serves lookups by bettor_id.
-- This index serves "all votes on this bet", used to settle a bet.
CREATE INDEX vote_bet_id_idx ON vote (bet_id);
