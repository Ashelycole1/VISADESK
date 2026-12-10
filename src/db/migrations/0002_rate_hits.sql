-- Sliding-window rate limits that hold across serverless instances (sign-in codes, uploads).
CREATE TABLE rate_hits (
  key text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rate_hits_key_at ON rate_hits (key, at);
