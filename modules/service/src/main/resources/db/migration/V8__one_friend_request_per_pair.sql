-- Two bettors have at most one friend request between them, whoever sent it.
-- So a second request in either direction inserts nothing, and a rejected request stays rejected.
CREATE UNIQUE INDEX friend_request_pair_idx
  ON friend_request (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id));

-- Nobody can send a friend request to themselves.
ALTER TABLE friend_request
  ADD CONSTRAINT friend_request_not_to_self CHECK (sender_id <> receiver_id);
