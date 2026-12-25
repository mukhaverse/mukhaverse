-- status: waiting (only Shumokh sees it), live (on the page), hidden, deleted (in the bin).
-- seq is the order notes arrived in. id is the public name of a note.
CREATE TABLE notes (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  key TEXT NOT NULL UNIQUE,
  c INTEGER NOT NULL,
  n TEXT NOT NULL,
  t TEXT NOT NULL,
  at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('waiting', 'live', 'hidden', 'deleted')),
  trap INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT
);
CREATE INDEX notes_by_status ON notes (status, seq);

-- How many notes a visitor (a scrambled IP address) or everyone sent lately.
CREATE TABLE limits (
  name TEXT PRIMARY KEY,
  used INTEGER NOT NULL,
  ends INTEGER NOT NULL
);

-- new_notes: review (wait for Shumokh), live (show right away), closed.
CREATE TABLE settings (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO settings (name, value) VALUES ('new_notes', 'review');
