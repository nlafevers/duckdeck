-- Accounts hold no name, email address, or birthday (D-095). Months are enough for knowing how
-- long an account has not been used.
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  recovery_hash TEXT NOT NULL UNIQUE,
  agreed INTEGER NOT NULL,
  profile TEXT NOT NULL,
  records INTEGER NOT NULL DEFAULT 0,
  created_month TEXT NOT NULL,
  used_month TEXT NOT NULL
) WITHOUT ROWID;

-- The public halves of the players' passkeys.
CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL,
  transports TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX passkeys_by_account ON passkeys (account);

-- Only hashes, so that a copy of the database does not let anyone sign in.
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  used_month TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX sessions_by_account ON sessions (account);

-- Each one is used once, within minutes. The account is the one that a new passkey is for.
CREATE TABLE challenges (
  challenge TEXT PRIMARY KEY,
  account TEXT,
  expires INTEGER NOT NULL
) WITHOUT ROWID;

-- Answers, hunts, and surveys, compressed together as the device sent them. One row for a whole
-- round takes much less of the free plan's allowance than one for each answer.
CREATE TABLE batches (
  seq INTEGER PRIMARY KEY,
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  hash TEXT NOT NULL,
  records INTEGER NOT NULL,
  body BLOB NOT NULL
);
CREATE UNIQUE INDEX batches_by_account ON batches (account, hash);
