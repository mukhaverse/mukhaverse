// Everything the guestbook reads and writes in the database.
export const STATUSES = ['waiting', 'live', 'hidden', 'deleted']
export const MODES = ['review', 'live', 'closed']
const BIN_DAYS = 30

export const publicNote = ({ id, c, n, t, at }) => ({ id, c, n, t, at })

/** One page of notes with this status, newest first. */
export async function list(db, status, limit, before = Number.MAX_SAFE_INTEGER) {
  const { results } = await db
    .prepare('SELECT * FROM notes WHERE status = ? AND seq < ? ORDER BY seq DESC LIMIT ?')
    .bind(status, before, limit + 1)
    .all()
  const notes = results.slice(0, limit)
  return { notes, next: results.length > limit ? String(notes.at(-1).seq) : null }
}

export async function counts(db) {
  const { results } = await db.prepare('SELECT status, COUNT(*) AS total FROM notes GROUP BY status').all()
  return Object.fromEntries(STATUSES.map((status) => [status, results.find((row) => row.status === status)?.total ?? 0]))
}

export const countLive = (db) => db.prepare("SELECT COUNT(*) AS total FROM notes WHERE status = 'live'").first('total')

export const byKey = (db, key) => db.prepare('SELECT * FROM notes WHERE key = ?').bind(key).first()
export const byId = (db, id) => db.prepare('SELECT * FROM notes WHERE id = ?').bind(id).first()

/** Saves a note. If its key is already there, gives back the first one instead. */
export async function add(db, { key, c, n, t }, status, trap = false) {
  const at = new Date().toISOString()
  const note = await db
    .prepare(
      `INSERT INTO notes (id, key, c, n, t, at, status, trap, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (key) DO NOTHING RETURNING *`
    )
    .bind(crypto.randomUUID(), key, c, n, t, at, status, trap ? 1 : 0, status === 'deleted' ? at : null)
    .first()
  return note ? { note, isNew: true } : { note: await byKey(db, key), isNew: false }
}

export const move = (db, id, status) =>
  db
    .prepare('UPDATE notes SET status = ?, deleted_at = ? WHERE id = ?')
    .bind(status, status === 'deleted' ? new Date().toISOString() : null, id)
    .run()

export async function getMode(db) {
  const mode = await db.prepare("SELECT value FROM settings WHERE name = 'new_notes'").first('value')
  return MODES.includes(mode) ? mode : 'review'
}

export const setMode = (db, mode) =>
  db.prepare("INSERT INTO settings (name, value) VALUES ('new_notes', ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value").bind(mode).run()

/** Every night: notes a month in the bin go for good, and so do finished limits. */
export const tidy = (db, now = Date.now()) =>
  db.batch([
    db.prepare("DELETE FROM notes WHERE status = 'deleted' AND deleted_at < ?").bind(new Date(now - BIN_DAYS * 86_400_000).toISOString()),
    db.prepare('DELETE FROM limits WHERE ends <= ?').bind(now),
  ])
