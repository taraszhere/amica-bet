-- Set in the same transaction that makes a bet settled or void.
-- Stats use it to order results: streaks and drawdown.
ALTER TABLE bet
  ADD COLUMN resolved_at TIMESTAMPTZ,
  ADD CONSTRAINT bet_resolved_at_check
    CHECK ((status IN ('settled', 'void')) = (resolved_at IS NOT NULL));
