CREATE TABLE IF NOT EXISTS inbox (
 seq bigserial PRIMARY KEY, source text NOT NULL, external_id text NOT NULL,
 body jsonb NOT NULL, processed boolean DEFAULT false, UNIQUE(source,external_id)
);
CREATE TABLE IF NOT EXISTS ledger (
 singleton boolean PRIMARY KEY CHECK(singleton), version bigint NOT NULL, state jsonb NOT NULL
);
INSERT INTO ledger VALUES(true,0,'{}') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS outbox (
 key text PRIMARY KEY, payload jsonb NOT NULL, status text DEFAULT 'pending', attempts int DEFAULT 0
);
CREATE TABLE IF NOT EXISTS receipts (
 key text PRIMARY KEY, payload jsonb NOT NULL, created timestamptz DEFAULT now()
);