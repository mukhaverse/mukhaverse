// Starts the real Worker with an empty local database for a test file.
import { after, before, beforeEach } from 'node:test'
import { createTestHarness } from 'wrangler'

export const SITE = 'https://shumokh.dev'
export const HERE = 'https://guestbook.test'
export const OWNER = '178550280'

export function start(vars = {}) {
  const server = createTestHarness({
    workers: [
      {
        configPath: './wrangler.jsonc',
        vars: { DEV: 'false', SIGN_IN: 'github', GITHUB_CLIENT_ID: 'test-client', ADMIN_PASSWORD: '', ...vars },
        secrets: { SESSION_SECRET: 'test-secret', GITHUB_CLIENT_SECRET: 'test-github-secret' },
      },
    ],
  })
  const it = {}
  let visitors = 0

  before(() => server.listen())
  after(() => server.close())
  beforeEach(async () => {
    await server.reset()
    it.worker = server.getWorker()
    await it.worker.applyD1Migrations('DB')
    it.db = (await it.worker.getEnv()).DB
  })

  // A new address every time, so tests don't use up each other's limits.
  it.newVisitor = () => `203.0.113.${++visitors}`

  it.fetch = (path, { headers, ...init } = {}) =>
    it.worker.fetch(path.startsWith('http') ? path : HERE + path, { redirect: 'manual', ...init, headers: { 'cf-connecting-ip': '198.51.100.1', ...headers } })

  it.send = async (change = {}, { visitor = it.newVisitor(), origin = SITE, raw } = {}) => {
    const response = await it.fetch('/api/notes', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': visitor, ...(origin && { origin }) },
      body: raw ?? JSON.stringify({ key: crypto.randomUUID(), c: 41, n: 'Nora', t: 'Hello', website: '', ...change }),
    })
    return { status: response.status, headers: response.headers, body: await response.json() }
  }

  it.read = async (query = '', headers = { origin: SITE }) => {
    const response = await it.fetch(`/api/notes${query}`, { headers })
    return { status: response.status, headers: response.headers, body: await response.json() }
  }

  it.mode = (value) => it.db.prepare("UPDATE settings SET value = ? WHERE name = 'new_notes'").bind(value).run()
  it.rows = async (sql = 'SELECT * FROM notes ORDER BY seq') => (await it.db.prepare(sql).all()).results
  it.logs = () => server.getLogs()
  return it
}
