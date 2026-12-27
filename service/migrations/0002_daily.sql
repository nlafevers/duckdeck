-- Made-up names from a list, only for players who have joined the leaderboard (D-104).
ALTER TABLE accounts ADD COLUMN name TEXT;
CREATE UNIQUE INDEX accounts_by_name ON accounts (name);

-- The daily challenge, picked once for each day (D-103). The questions include the right answers.
CREATE TABLE rounds (
  date TEXT PRIMARY KEY,
  id TEXT NOT NULL,
  questions TEXT NOT NULL
) WITHOUT ROWID;

-- The points of players on the leaderboard for each day, in tenths. Only the first try counts.
CREATE TABLE scores (
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  points INTEGER NOT NULL,
  PRIMARY KEY (account, date)
) WITHOUT ROWID;

-- Their sums for each week and month, so that a ranking reads few rows. A period is "week" or
-- "month" with its first day.
CREATE TABLE totals (
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  starts TEXT NOT NULL,
  points INTEGER NOT NULL,
  PRIMARY KEY (account, period, starts)
) WITHOUT ROWID;
CREATE INDEX totals_by_points ON totals (period, starts, points DESC);
