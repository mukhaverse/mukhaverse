// The slower limits, counted in the database so they hold everywhere at once.
// A shared connection (a campus, a phone network) counts as one visitor, so the
// numbers for one visitor are not too tight.
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

const VISITOR = [
  { name: 'visitor-short', most: 5, lasts: 10 * MINUTE },
  { name: 'visitor-day', most: 15, lasts: DAY },
]
const EVERYONE = [
  { name: 'all-hour', most: 40, lasts: 60 * MINUTE },
  { name: 'all-day', most: 100, lasts: DAY },
]
const TRAP = { name: 'trap-day', most: 20, lasts: DAY }

/** Counts one use. Gives 0 if it fits, or the seconds left until it does. */
async function use(db, { name, most, lasts }, now) {
  const row = await db
    .prepare(
      `INSERT INTO limits (name, used, ends) VALUES (?1, 1, ?2)
       ON CONFLICT (name) DO UPDATE SET
         used = CASE WHEN ends <= ?3 THEN 1 ELSE used + 1 END,
         ends = CASE WHEN ends <= ?3 THEN ?2 ELSE ends END
       WHERE ends <= ?3 OR used < ?4
       RETURNING ends`
    )
    .bind(name, now + lasts, now, most)
    .first()
  if (row) return 0
  const full = await db.prepare('SELECT ends FROM limits WHERE name = ?').bind(name).first()
  return Math.max(1, Math.ceil(((full?.ends ?? now) - now) / 1000))
}

/** One note from this visitor. 0 if it may be saved, else seconds to wait. */
export async function countNote(db, visitor, now = Date.now()) {
  for (const limit of VISITOR) {
    const wait = await use(db, { ...limit, name: `${limit.name}:${visitor}` }, now)
    if (wait) return wait
  }
  for (const limit of EVERYONE) {
    const wait = await use(db, limit, now)
    if (wait) return wait
  }
  return 0
}

/** Bots in the trap have their own allowance, so they can't use up everyone's. */
export const countTrap = async (db, now = Date.now()) => (await use(db, TRAP, now)) === 0
