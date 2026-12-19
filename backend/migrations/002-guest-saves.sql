-- Bound each guest's JSON document, including the two games and their restore points.
-- A failed update rolls back to the previous playable save.
ALTER TABLE game_sessions ADD CONSTRAINT guest_save_size
  CHECK (octet_length(value::text) <= 4194304) NOT VALID;
