// A stand-in for the guestbook's backend, for working on this computer. js/guestbook-store.js never loads it anywhere
// else. It answers the way the real one does, and it can be slow, offline or strict on purpose:
// ?guestbook=slow | waiting | empty | offline | down | closed | noload | 429 | 422 (with commas between to
// combine them). offline, down, noload and 429 fail once and then let you through, so trying again can be tried.

// SAMPLE notes: nobody wrote these. Newest first, as [character, name, note]
const FIRST = [
    [32, "dice roller", "Rolled the dice four times before I noticed they open the résumé."],
    [9, "night owl", "Hi."],
    [40, "someone with a question", "Are the folders in the drawer sorted by date, or by how much sleep each one cost? I have a guess, but I would rather hear it from you."],
    [27, "straw hat", "I picked this one for the hat."],
    [13, "bus 42, window seat", "Reading this on the bus. My stop is next, so I have to be qui"],
    [25, "نورس", "مرحبا من جدة، الجو حار والقهوة باردة"],
    [11, "left-handed visitor", "Which ace is missing from the top of the page, and where did it go?"],
    [18, "221B", "I know what the number is from. I will say nothing."],
    [5, "just passing", "Someone sent me a link with no explanation, so I scrolled all the way down to find one. Now I am at the bottom and I have a character."],
    [47, "tea, no sugar", "Good luck with finals."],
    [2, "a very slow reader", "Still on the second project. Will report back."],
    [20, "row 3, seat 12", "Was here."],
    [34, "counting pixels", "The die in the corner changes with every section. I went back up to check, and it does."],
    [7, "dancing in socks", "Does the one with the crown have a name?"],
];
const MORE = [
    "Hello from the last row.", "Found the die. Now I cannot stop looking at it.", "ok", "Is there a joker?",
    "I turned all four cards over. Then I turned them back, to be polite.", "Checking in from a very quiet library.",
    "My cat walked over the keyboard and opened your résumé. She has no comment.", "Which project took the longest?",
    "صباح الخير", "I only came to see what was behind the cards, and then it was half past one.", "One vote for a spade up there.",
    "This is a longer sample, written only to see what happens when someone uses nearly every letter they are allowed, which some people will do.",
    "Scrolled up. Scrolled down. Signed.", "What does the A113 mean?", "Leaving this here so I can find it later.", "Hm.",
];
const samples = (many) => Array.from({ length: many }, (_, i) => {
    const [c, n, t] = FIRST[i] || [(i * 17 + 5) % 48, "sample " + (many - i), MORE[(i * 7) % MORE.length]];
    return { id: "sample-" + (many - i), c, n, t, at: new Date(Date.now() - (i + 1) * 5.4e6).toISOString() };
});

export function standIn(play) {
    const on = new Set(play.split(",").filter(Boolean));
    const notes = on.has("empty") ? [] : samples(38);
    const kept = new Map();   // key → what was answered, so a repeat never makes a second note
    const once = (what) => on.delete(what);
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    const wait = (ms, signal) => new Promise((done, fail) => {
        const timer = setTimeout(done, ms);
        signal?.addEventListener("abort", () => { clearTimeout(timer); fail(signal.reason); }, { once: true });
    });

    return async (path, { method = "GET", body, signal } = {}) => {
        await wait(on.has("slow") ? 3500 : 180, signal);

        if (method === "GET") {
            if (once("noload")) throw new TypeError("Failed to fetch");
            const q = new URL(path, location.origin).searchParams;
            const limit = Math.min(96, Math.max(1, Number(q.get("limit")) || 11));
            const from = q.has("before") ? notes.findIndex((m) => m.id === q.get("before")) + 1 : 0;
            const page = notes.slice(from, from + limit);
            return json(200, { notes: page, total: notes.length, next: from + limit < notes.length ? page.at(-1).id : null });
        }

        if (once("offline")) throw new TypeError("Failed to fetch");
        if (once("down")) return json(500, { error: "down" });
        if (on.has("closed")) return json(503, { error: "closed" });
        if (once("429")) return json(429, { error: "slow_down", retry_after: 120 });
        const { key, c, n, t } = JSON.parse(body);
        if (kept.has(key)) return json(200, kept.get(key));
        if (on.has("422") || /https?:|www\./i.test(t + n)) return json(422, { error: "not_allowed" });
        if (!t.trim() || [...t].length > 140) return json(400, { error: "invalid", field: "t" });
        if ([...n].length > 24) return json(400, { error: "invalid", field: "n" });
        const note = { id: "yours-" + key, c, n, t, at: new Date().toISOString() };
        const answer = { note, status: on.has("waiting") ? "waiting" : "live" };
        if (answer.status === "live") notes.unshift(note);
        kept.set(key, answer);
        return json(201, answer);
    };
}
