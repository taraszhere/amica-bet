-- One row for every change to a bettor's balance. bettor.balance stays as the current total,
-- and the app changes both in the same database transaction, so balance = SUM(amount).
CREATE TABLE token_transaction (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bettor_id  UUID NOT NULL REFERENCES bettor(id),
  bet_id     UUID REFERENCES bet(id),
  amount     INTEGER NOT NULL CHECK (amount <> 0),
  reason     TEXT NOT NULL CHECK (reason IN ('start', 'wager', 'win', 'refund')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Only the start tokens come without a bet
  CHECK ((reason = 'start') = (bet_id IS NULL))
);

-- Serves "my transactions", newest first
CREATE INDEX token_transaction_bettor_id_idx ON token_transaction (bettor_id, created_at);

-- Bettors who registered before this table get their current balance as start tokens
INSERT INTO token_transaction (bettor_id, amount, reason)
SELECT id, balance, 'start'
FROM bettor
WHERE balance > 0;
