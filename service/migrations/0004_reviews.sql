-- What players say about photos whose bird is not certain yet (D-106), once for each player and
-- photo. A part that the player cannot tell is empty.
CREATE TABLE reviews (
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  photo TEXT NOT NULL,
  species TEXT,
  sex TEXT,
  age TEXT,
  eclipse TEXT,
  PRIMARY KEY (account, photo)
) WITHOUT ROWID;
