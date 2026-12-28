-- Observations on iNaturalist whose photos players shared (D-105). Nothing says who shared them,
-- because an observation leads to a person's profile there.
CREATE TABLE shared_photos (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  observation INTEGER NOT NULL UNIQUE,
  taxon TEXT NOT NULL,
  month TEXT NOT NULL
);
