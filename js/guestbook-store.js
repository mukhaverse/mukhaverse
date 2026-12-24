// Where the guestbook's notes come from and go to. One client, two servers: the real one, and a stand-in with
// sample notes (js/guestbook-sample.js) that only ever answers on this computer.
//
// GET  /api/notes?limit=&before=              { notes: [{ id, c, n, t, at }], total, next }
// POST /api/notes  { key, c, n, t, website }  { note, status: "live" | "waiting" }, or { error, field, retry_after }

// The backend's address, without a slash at the end. Empty it ("") to take the guestbook off the real site.
const API = "https://shumokh-guestbook.shumokhalsharif.workers.dev";

// it only answers the real site, so on this computer the notes come from the stand-in or from a backend running here
const LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const LOCAL_API = "http://localhost:8787";
const PATIENCE = 15000;   // ms before a request counts as lost

// code: offline, down, closed, slow_down (then after says how many seconds), not_allowed, too_big or invalid
// (then field says which part)
export class GuestbookError extends Error {
    constructor(code, { field = "", after = 0 } = {}) {
        super(code);
        Object.assign(this, { code, field, after });
    }
}

// Resolves to null when there is nowhere to keep notes. On this computer ?guestbook=slow (or waiting, empty, offline,
// down, closed, noload, 429, 422, with commas between) plays that out with the stand-in, and ?guestbook=server
// talks to the backend running here.
export async function openStore() {
    if (!LOCAL) return API ? client(at(API), false) : null;
    const play = new URLSearchParams(location.search).get("guestbook") || "";
    if (play === "server") return client(at(LOCAL_API), false);
    const { standIn } = await import("./guestbook-sample.js");
    return client(standIn(play), true);
}
const at = (address) => (path, init) => fetch(address + path, init);

function client(send, samples) {
    async function ask(path, init = {}) {
        const stop = new AbortController();
        const timer = setTimeout(() => stop.abort(), PATIENCE);
        try {
            const res = await send(path, { credentials: "omit", signal: stop.signal, ...init });
            const body = await res.json().catch(() => null);
            if (res.ok && body) return body;
            if (res.status === 429) throw new GuestbookError("slow_down", { after: Number(body?.retry_after || res.headers.get("Retry-After")) || 60 });
            if (res.status === 422) throw new GuestbookError("not_allowed");
            if (res.status === 413) throw new GuestbookError("too_big");
            if (res.status === 400) throw new GuestbookError("invalid", { field: body?.field });
            throw new GuestbookError(body?.error === "closed" ? "closed" : "down");   // anything unknown is "down"
        } catch (e) {
            if (e instanceof GuestbookError) throw e;
            throw new GuestbookError(stop.signal.aborted ? "down" : "offline");   // too slow, or never got there
        } finally {
            clearTimeout(timer);
        }
    }
    return {
        samples,
        async read({ limit, before }) {
            const page = await ask(`/api/notes?limit=${limit}` + (before ? `&before=${encodeURIComponent(before)}` : ""));
            return { notes: (page.notes || []).filter(sound), total: Number(page.total) || 0, next: page.next || null };
        },
        async write({ key, c, n, t, website }) {
            const { note, status } = await ask("/api/notes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ key, c, n, t, website }),
            });
            if (!sound(note)) throw new GuestbookError("down");
            return { note, waiting: status === "waiting" };
        },
    };
}

// a note the page can draw
const sound = (m) => !!m && Number.isInteger(m.c) && m.c >= 0 && m.c < 48 && typeof m.t === "string" && typeof m.n === "string";
