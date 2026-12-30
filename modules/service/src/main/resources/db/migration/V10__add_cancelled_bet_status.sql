-- The creator can cancel a pending bet. The bet stays, with status 'cancelled',
-- so the refund row in token_transaction still points to it.
ALTER TABLE bet
  DROP CONSTRAINT bet_status_check,
  ADD CONSTRAINT bet_status_check CHECK (status IN
    ('pending', 'rejected', 'cancelled', 'active', 'settled', 'void'));
