// The guestbook's notes: the newest one big at the top, the rest in columns (3, 2 on tablets, 1 on phones),
// older ones a batch at a time. It also makes room when someone stamps a new one: the big note shrinks into
// the first free column and leaves its place empty for the print.
import { el, calm, rtl, glide, print } from "./guestbook-kit.js";

const gsap = window.gsap;

const FIRST = 10;              // how many notes show to begin with
const BATCH = 12, MOST = 96;   // each "older notes" brings twice as many as the last, up to this
const SHUT = "inset(0% -10% 100% -10%)", OPEN = "inset(-12% -10% -25% -10%)";   // where lines of text hide and show

// long notes are set smaller (.is-xl to .is-s in css/guestbook.css)
export const SIZES = ["is-xl", "is-l", "is-m", "is-s"];
export const sizeOf = (t) => t.length <= 12 ? "is-xl" : t.length <= 42 ? "is-l" : t.length <= 90 ? "is-m" : "is-s";

export function createNotes(root, store) {
    root.innerHTML = `<div class="gb-page"></div>
        <p class="gb-older" hidden>
            <button type="button" class="gb-more"></button><button type="button" class="gb-less">Back to the newest</button>
            <span class="gb-count" role="status"></span>
        </p>`;
    const page = root.querySelector(".gb-page"), foot = root.querySelector(".gb-older");
    const more = root.querySelector(".gb-more"), less = root.querySelector(".gb-less"), tally = root.querySelector(".gb-count");
    const three = matchMedia("(min-width: 1100px)"), two = matchMedia("(min-width: 700px)");
    const across = () => three.matches ? 3 : two.matches ? 2 : 1;

    let notes = [];            // every note we have, newest first. One being written comes first, with mine: true
    let shown = 0, batch = BATCH;
    let total = 0, behind = 0, next = null;   // how many there are, and how many the server still holds
    let state = "loading";     // loading, failed or ready
    let lead = null, cols = [], moving = null;


    /* ---------- one note ---------- */

    function person(n, big) {
        const right = rtl(n.t), it = el(`<${big ? "article" : "li"} class="gb-person"><div class="gb-words"><p class="gb-note"></p><cite></cite></div></${big ? "article" : "li"}>`);
        it.dir = right ? "rtl" : "ltr";
        it.art = print(n.c, right);
        it.words = it.firstChild;
        it.data = n;
        it.prepend(it.art);
        write(it);
        if (big) it.classList.add("gb-lead", sizeOf(n.t));
        return it;
    }
    // people's words only ever go in as text
    function write(it) {
        const { n, t, waiting } = it.data;
        for (const [e, text] of [[it.words.querySelector(".gb-note"), t], [it.words.querySelector("cite"), n || "no name"]]) {
            e.textContent = text;
            e.dir = rtl(text) ? "rtl" : "ltr";
        }
        it.words.classList.toggle("is-rtl", rtl(t));
        it.words.querySelector(".gb-state")?.remove();
        if (waiting) it.words.append(el(`<p class="gb-state">Saved. Shumokh reads it first, then everyone can see it.</p>`));
    }

    // the big note is set smaller only when one of its words would not fit on a line
    function fit() {
        if (!lead) return;
        const p = lead.querySelector(".gb-words .gb-note");
        p.style.fontSize = "";
        p.classList.add("is-measured");
        let px = parseFloat(getComputedStyle(p).fontSize);
        while (p.scrollWidth > p.clientWidth && px > 20) p.style.fontSize = (px *= .94) + "px";
        p.classList.remove("is-measured");
    }


    /* ---------- the page ---------- */

    const older = () => notes.length - shown + behind;
    function label() {
        const left = older(), n = Math.min(batch, left);
        foot.hidden = !notes.length;
        more.hidden = left <= 0;
        more.textContent = `Show ${n} older ${n === 1 ? "note" : "notes"}`;
        less.hidden = shown <= FIRST + 6 || left > 0 && shown <= FIRST + 12;
        tally.textContent = total ? `${total} so far${store.samples ? ", all samples" : ""}` : "";
        root.classList.toggle("has-more-than-one", shown > 1);
    }

    // a note goes to the shortest column and stays in it for good
    const shortest = () => cols.reduce((a, b) => b.tall < a.tall - 4 ? b : a);
    const guess = (n) => 275 + 26 * Math.ceil(n.t.length / 29);
    function measure() {
        const top = page.getBoundingClientRect().top;
        for (const c of cols) c.tall = (c.lastElementChild?.getBoundingClientRect().bottom ?? c.getBoundingClientRect().top) - top;
    }

    function put(upto, laid = true) {
        const made = [];
        if (laid) measure();
        for (; shown < Math.min(upto, notes.length); shown++) {
            const n = notes[shown];
            if (shown === 0) {
                lead = person(n, true);
                page.prepend(lead);
                fit();
                continue;
            }
            const it = person(n), c = shortest();
            c.append(it);
            c.tall += guess(n);
            made.push(it);
        }
        label();
        return made;
    }

    // lay the page out again. The big note stays the very same element while it's still the newest, so words
    // being typed in it are never touched
    function build(upto) {
        settle();
        const same = lead && lead.data === notes[0];
        for (const e of [...page.children]) if (!same || e !== lead) e.remove();
        const n = across();
        cols = Array.from({ length: n }, (_, i) => {
            const o = el(`<ol class="gb-col"></ol>`);
            o.tall = n === 3 && i === 2 ? 0 : 372;   // the first two start under the big note
            page.append(o);
            return o;
        });
        if (!same) lead = null;
        shown = same ? 1 : 0;
        if (!notes.length) message();
        put(upto, false);   // nothing to measure yet: the heights are guessed, the same way every time
        fit();
    }

    function message() {
        const text = { loading: "Getting the notes…", failed: "The notes didn't load.", ready: "Nobody yet. The first seat is yours." }[state];
        const p = el(`<div class="gb-none" role="status"><p>${text}</p></div>`);
        if (state === "loading") p.classList.add("is-late");   // only shows when it takes a while
        if (state === "failed") {
            const again = el(`<button type="button" class="gb-again">Try again</button>`);
            again.addEventListener("click", load);
            p.append(again);
        }
        page.prepend(p);
    }


    /* ---------- from the server ---------- */

    async function fetchMore(limit) {
        const got = await store.read({ limit: Math.min(MOST, limit), before: next });
        const have = new Set(notes.map((n) => n.id));
        notes.push(...got.notes.filter((n) => !have.has(n.id)));
        const all = got.notes.length;
        behind = got.next ? Math.max(1, (next ? behind : got.total) - all) : 0;
        if (!next) total = Math.max(got.total, total);
        next = got.next;
    }
    async function load() {
        state = "loading";
        if (!notes.length) build(0);
        try {
            await fetchMore(FIRST);
            state = "ready";
        } catch {
            state = "failed";
        }
        // someone may have stamped while it loaded: theirs stays where it is
        if (state === "ready" || !notes.length) build(FIRST + (lead ? 1 : 0));
    }

    let asking = false;
    more.addEventListener("click", async () => {
        if (moving || asking) return;
        if (notes.length < shown + batch && next) {
            asking = true;
            more.setAttribute("aria-disabled", "true");
            const slow = setTimeout(() => { tally.textContent = "Getting older notes…"; }, 400);
            try {
                await fetchMore(shown + batch - notes.length);
            } catch {
                tally.textContent = "They didn't load. Try again.";
                return;
            } finally {
                clearTimeout(slow);
                asking = false;
                more.removeAttribute("aria-disabled");
            }
        }
        const had = document.activeElement === more;
        const made = put(shown + batch);
        batch = Math.min(batch * 2, MOST);
        label();
        if (had && more.hidden && made.length) {   // the button just went, so the keyboard carries on from the notes
            made[0].tabIndex = -1;
            made[0].focus({ preventScroll: true });
        }
        if (calm()) return;
        const top = (e) => e.getBoundingClientRect().top;
        const near = made.filter((e) => top(e) < innerHeight * 2).sort((a, b) => top(a) - top(b));
        if (!near.length) return;
        // their suits are printed and they come up out of them
        const art = near.map((e) => e.art);
        gsap.from(art, { "--gb-s": 0, duration: .5, ease: "power3.out", stagger: .035, clearProps: "--gb-s" });
        gsap.from(art, { "--gb-y": 112, duration: .8, ease: "power4.out", stagger: .035, delay: .18, clearProps: "--gb-y" });
        gsap.from(near.map((e) => e.words), { clipPath: "inset(0% 0% 100% 0%)", y: -10, duration: .6, ease: "power3.out", stagger: .04, delay: .12, clearProps: "all" });
    });

    less.addEventListener("click", () => {
        if (moving) return;
        glide(root.closest("section").getBoundingClientRect().top + scrollY);
        setTimeout(() => {
            batch = BATCH;
            build(FIRST);
            more.focus({ preventScroll: true });
        }, calm() ? 0 : 850);
    });


    /* ---------- making room for a new one ---------- */

    // bring the big spot onto the screen, then go on
    function seen() {
        const r = lead.getBoundingClientRect();
        if (r.top > 40 && r.top + Math.min(r.height, 260) < innerHeight) return Promise.resolve(lead);
        glide(r.top + scrollY - (innerWidth < 700 ? 64 : Math.max(64, (innerHeight - r.height) / 2)));
        return new Promise((done) => {
            let last = -1, still = 0, n = 0;
            const wait = () => {
                still = Math.abs(scrollY - last) < 1 ? still + 1 : 0;
                last = scrollY;
                still > 5 || n++ > 90 ? done(lead) : requestAnimationFrame(wait);
            };
            requestAnimationFrame(wait);
        });
    }

    // an empty big spot for character c. Resolves to it once the page has moved over
    async function makeRoom(c) {
        settle();
        const mine = { c, n: "", t: "", mine: true };
        const alone = !lead;
        if (!alone && !calm()) await seen();
        notes.unshift(mine);
        if (alone || calm()) {
            build(Math.max(shown + 1, 1));
            blank(lead);
            return seen();
        }
        return new Promise((ready) => handOver(mine, ready));
    }
    function blank(it) {
        it.words.style.visibility = "hidden";
        it.art.style.visibility = "hidden";
    }

    const at = (e) => {
        const r = e.getBoundingClientRect(), p = root.getBoundingClientRect();
        return { x: r.left - p.left, y: r.top - p.top };
    };
    function lines(p) {
        if (!window.SplitText) return { els: [p], done() {} };
        gsap.registerPlugin(SplitText);
        const s = new SplitText(p, { type: "lines" });
        return { els: s.lines, done: () => s.revert() };
    }

    // the old big note closes its words, shrinks into its column, and the column moves down for it
    function handOver(mine, ready) {
        const old = lead, was = old.data, from = at(old.art), width = old.art.offsetWidth, room = person(mine, true);
        blank(room);
        measure();
        const col = cols.length === 1 ? cols[0] : shortest(), seat = person(was), top = (e) => e.getBoundingClientRect().top;
        const below = [...col.children].filter((e) => top(e) < innerHeight + 400), tops = below.map(top), footTop = top(foot);
        shown++;

        let after = null;
        const closing = gsap.timeline()
            .to([...lines(old.querySelector(".gb-words .gb-note")).els, ...old.words.querySelectorAll("cite, .gb-state")],
                { clipPath: SHUT, y: -8, duration: .32, ease: "power2.in", stagger: .025 })
            .add(() => { after ??= move(); }, .42);

        const move = () => {
            old.replaceWith(room);
            lead = room;
            col.prepend(seat);
            label();
            const push = below.map((e, i) => tops[i] - top(e)), end = at(seat.art), ghost = print(was.c, old.dir === "rtl");
            ghost.classList.add("gb-traveller");
            ghost.style.width = width + "px";
            root.append(ghost);
            root.classList.add("is-moving");
            seat.art.style.visibility = "hidden";
            gsap.set(seat.words, { clipPath: SHUT });
            return gsap.timeline()
                .fromTo(foot, { y: footTop - top(foot) }, { y: 0, duration: .9, ease: "expo.inOut", clearProps: "transform" }, 0)
                .fromTo(below, { y: (i) => push[i] }, { y: 0, duration: .9, ease: "expo.inOut", clearProps: "transform" }, 0)
                .fromTo(ghost, { ...from, scale: 1 }, { ...end, scale: seat.art.offsetWidth / width, duration: .95, ease: "expo.inOut" }, 0)
                .to(seat.words, { clipPath: OPEN, duration: .5, ease: "power3.out", clearProps: "clipPath" }, .8)
                .add(() => ready(room), .9)
                .add(() => { ghost.remove(); seat.art.style.visibility = ""; }, .96)
                .add(() => { root.classList.remove("is-moving"); moving = null; }, 1.35);
        };
        moving = { finish() { closing.progress(1); after ??= move(); after.progress(1); moving = null; } };
    }
    const settle = () => { const m = moving; moving = null; m?.finish(); };


    /* ---------- the note in the big spot ---------- */

    // stamp somebody into it (again)
    function wear(c) {
        const art = print(c);
        lead.art.replaceWith(art);
        lead.art = art;
        lead.data.c = c;
        return art;
    }
    // the visitor changed their mind
    function undo() {
        settle();
        notes.shift();
        build(Math.max(shown - 1, Math.min(FIRST, notes.length)));
    }
    // it's saved: the note as the server has it takes the place of the one being written
    function saved(note, waiting) {
        const { c } = lead.data;
        if (note.c !== c) wear(note.c);
        delete lead.data.mine;
        Object.assign(lead.data, note, { waiting });
        if (!waiting) total++;
        lead.classList.remove(...SIZES);
        lead.classList.add(sizeOf(note.t));
        write(lead);
        fit();
        label();
        if (state === "failed") load();
    }
    // its words open line by line
    function open() {
        const words = lines(lead.querySelector(".gb-words .gb-note")), rest = [...lead.words.querySelectorAll("cite, .gb-state")];
        gsap.set([...words.els, ...rest], { clipPath: SHUT });
        gsap.timeline()
            .fromTo(words.els, { clipPath: SHUT, y: 22 }, { clipPath: OPEN, y: 0, duration: .75, ease: "expo.out", stagger: .08 }, 0)
            .fromTo(rest, { clipPath: SHUT, y: 10 }, { clipPath: OPEN, y: 0, duration: .6, ease: "expo.out", clearProps: "all" }, .3)
            .add(() => { words.done(); fit(); }, "+=.05");
    }

    for (const m of [three, two]) m.addEventListener("change", () => build(shown));
    addEventListener("resize", fit);
    document.fonts?.addEventListener("loadingdone", fit);

    return { load, seen, makeRoom, wear, undo, saved, open, get lead() { return lead; } };
}
