CREATE TABLE friend_request (
  sender_id   UUID NOT NULL REFERENCES bettor(id),
  receiver_id UUID NOT NULL REFERENCES bettor(id),
  status      TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  PRIMARY KEY (sender_id, receiver_id)
);

-- The primary key already serves lookups by sender_id.
-- This index serves "requests sent to me".
CREATE INDEX friend_request_receiver_id_idx ON friend_request (receiver_id);
