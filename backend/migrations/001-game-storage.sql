CREATE TABLE game_sessions (
    session_key text PRIMARY KEY,
    value jsonb,
    expires_at timestamptz NOT NULL
);

CREATE INDEX game_sessions_expiry ON game_sessions (expires_at);

CREATE TABLE game_model_budget (
    singleton boolean PRIMARY KEY CHECK (singleton),
    calls bigint NOT NULL DEFAULT 0 CHECK (calls >= 0)
);

INSERT INTO game_model_budget (singleton) VALUES (true);
