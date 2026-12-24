// The visitor's half: the stamp, its suits and its twelve characters, and the writing.
// Pressing the stamp prints the character in the big spot; the words are written right beside it.
import { el, calm, canHover, count, nameOf, suitName, tone, head, pip, NOTE_MAX, NAME_MAX } from "./guestbook-kit.js";
import { SIZES, sizeOf } from "./guestbook-notes.js";
import { flatStamp } from "./guestbook-stamp-flat.js";

const gsap = window.gsap;
const LATE = 3500;   // ms before the flat stamp stands in for one that is still loading

// seconds, the way people say them
const span = (s) => s < 90 ? "a minute" : s < 5400 ? `${Math.ceil(s / 60)} minutes` : s < 72000 ? `${Math.round(s / 3600)} hours` : "a day";

// what the page says when a note can't be left. The words stay where they are every time
const SORRY = {
    offline: "That didn't go through. Your words are still here, so check your connection and try again.",
    down: "Something broke on this side. Your words are still here, so try again in a moment.",
    slow_down: (e) => `That's a lot of notes in a row. Your words are still here, so try again in ${span(e.after)}.`,
    closed: "The guestbook is closed for now. Your words are still here, so you can copy them and come back later.",
    not_allowed: "This one can't be left as it is: no links or rude words, please. Change it and try again.",
    too_big: "That's too long to send. Make it shorter and try again.",
    invalid: "Something in there can't be saved. Change it a little and try again.",
};

// a half-written note is kept for this tab, so a reload doesn't lose it
const DRAFT = "guestbook-draft";
const remember = (draft) => { try { sessionStorage.setItem(DRAFT, JSON.stringify(draft)); } catch {} };
const recall = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch { return {}; } };

export function createEntry(slot, notes, store) {
    const section = slot.closest(".gb");
    slot.innerHTML = `<div class="gb-stage" role="spinbutton" tabindex="0" aria-label="Character" aria-valuemin="1" aria-valuemax="12"></div>
        <div class="gb-suits" role="group" aria-label="Suit"></div>
        <div class="gb-heads" role="group" aria-label="Characters"></div>
        <button type="button" class="gb-btn gb-press">Stamp it</button>
        <p class="gb-say" role="status"></p>`;
    const [stage, suits, heads, press, said] = slot.children;
    const say = (t) => { said.textContent = t; };

    let c = 41;                // the queen of spades to begin with
    let stamp = null, waiting = null, busy = false, editor = null;


    /* ---------- who the stamp prints ---------- */

    for (let s = 0; s < 4; s++) {
        const b = el(`<button type="button" aria-label="${suitName(s)}">${pip(s)}</button>`);
        b.addEventListener("click", () => turn((c >> 2) * 4 + s));
        suits.append(b);
    }
    let row = -1;
    function mark() {
        const s = c % 4;
        section.style.setProperty("--tone", tone(c));
        if (row !== s) {
            row = s;
            heads.replaceChildren(...Array.from({ length: 12 }, (_, r) => {
                const i = r * 4 + s, b = el(`<button type="button" aria-label="${nameOf(i)}">${head(i)}</button>`);
                b.addEventListener("click", () => turn(i));
                return b;
            }));
        }
        [...suits.children].forEach((b, i) => b.setAttribute("aria-pressed", i === s));
        [...heads.children].forEach((b, i) => b.setAttribute("aria-pressed", i === c >> 2));
        stage.setAttribute("aria-valuenow", (c >> 2) + 1);
        stage.setAttribute("aria-valuetext", nameOf(c));
    }
    function turn(i, dir = 1) {
        if (busy || i === c) return;
        c = i;
        mark();
        stamp?.turn(c, dir);
    }
    const beside = (d) => (((c >> 2) + d + 12) % 12) * 4 + c % 4;

    // a tap goes to the next one, a drag turns the stamp with the finger
    let down = null;
    stage.addEventListener("pointerdown", (e) => {
        if (busy) return;
        down = e.clientX;
        stage.setPointerCapture(e.pointerId);
        stamp?.grab();
    });
    stage.addEventListener("pointermove", (e) => { if (down !== null && !busy) stamp?.drag(e.clientX - down); });
    const drop = (e) => {
        if (down === null) return;
        const d = e.type === "pointerup" ? e.clientX - down : 0, tap = e.type === "pointerup" && Math.abs(d) < 6;
        down = null;
        if (busy) return;
        if (tap) turn(beside(1));
        else if (Math.abs(d) > 40) turn(beside(Math.sign(d)), Math.sign(d));
        else stamp?.release();
    };
    stage.addEventListener("pointerup", drop);
    stage.addEventListener("pointercancel", drop);
    stage.addEventListener("keydown", (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); turn(beside(d), d); }
        if (e.key === "Enter") press.click();
    });


    /* ---------- the stamp itself: 3D, or flat when that can't be had ---------- */

    function use(made) {
        if (busy) { waiting = made; return; }   // never swapped in the middle of a press
        waiting = null;
        stamp?.remove();
        stamp = made;
        stamp.show(c);
    }
    const flat = () => { if (!stamp) use(flatStamp(stage)); };
    const late = setTimeout(flat, LATE);
    import("./guestbook-stamp-3d.js")
        .then((m) => m.solidStamp({ section, stage, big: () => notes.lead?.art }, c))
        .then(use, flat)
        .finally(() => clearTimeout(late));


    /* ---------- the press ---------- */

    press.addEventListener("click", async () => {
        if (busy || editor?.sending) return;
        flat();
        busy = true;
        press.setAttribute("aria-disabled", "true");
        const who = c, again = !!editor;
        stamp.settle();
        const lead = again ? await notes.seen() : await notes.makeRoom(who);
        const print = () => {
            const art = again || lead.data.c !== who ? notes.wear(who) : lead.art;
            art.style.visibility = "";
            if (!again) editor = write(lead);
            say(`Stamped the ${nameOf(who)}. Write your note beside it.`);
        };
        await stamp.press(lead, who, again, print);
        busy = false;
        press.removeAttribute("aria-disabled");
        if (waiting) use(waiting);
    });


    /* ---------- the writing ---------- */

    // right in the big spot, in the same type and sizes as the finished note
    function write(lead) {
        const draft = recall();
        const form = el(`<form class="gb-form" novalidate>
            <div class="gb-note gb-field"><textarea rows="1" placeholder="Say something" aria-label="Your note" dir="auto" enterkeyhint="next"></textarea></div>
            <input class="gb-name" type="text" placeholder="Your name" aria-label="Your name" autocomplete="off" dir="auto">
            <div class="gb-trap" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
            <p class="gb-acts"><button type="submit" class="gb-btn">Leave it</button><button type="button" class="gb-quiet">Not now</button><span class="gb-left" aria-live="polite"></span></p>
            <p class="gb-state" role="status"></p>
        </form>`);
        const box = form.querySelector(".gb-field"), text = form.querySelector("textarea"), name = form.querySelector(".gb-name");
        const trap = form.querySelector(".gb-trap input"), leave = form.querySelector(".gb-btn"), left = form.querySelector(".gb-left"), state = form.querySelector(".gb-state");
        const me = { sending: false };
        let key = null, sent = "";   // one key per note, so trying again never leaves it twice

        lead.words.style.display = "none";
        lead.words.style.visibility = "";
        lead.words.after(form);
        press.textContent = "Stamp again";

        // the type gets smaller as the note gets longer, and smaller still for a word too long for the line
        let px = 0;
        function size(quick) {
            lead.classList.remove(...SIZES);
            lead.classList.add(text.value ? sizeOf(text.value) : "is-m");
            gsap?.killTweensOf(box);
            box.style.fontSize = "";
            box.dataset.v = (text.value || text.placeholder) + " ";
            const was = px;
            px = parseFloat(getComputedStyle(box).fontSize);
            box.classList.add("is-measured");
            while (box.scrollWidth > box.clientWidth && px > 18) box.style.fontSize = (px *= .94) + "px";
            box.classList.remove("is-measured");
            if (was && !quick && Math.abs(was - px) > 1 && !calm()) gsap.fromTo(box, { fontSize: was }, { fontSize: px, duration: .35, ease: "power3.out" });
            else box.style.fontSize = px + "px";
            const r = NOTE_MAX - count(text.value);
            left.textContent = r <= 30 ? `${r} left` : "";
        }

        // like maxlength, but an emoji counts as one, line breaks become spaces, and only what was just typed is cut
        function limit(field, most) {
            const over = count(field.value) - most, broken = /[\r\n]/.test(field.value);
            if (over <= 0 && !broken) return;
            const at = field.selectionStart;
            let before = [...field.value.slice(0, at)];
            const after = field.value.slice(at);
            if (over > 0) before = before.slice(0, Math.max(0, before.length - over));
            const kept = before.join("").replace(/\s*[\r\n]+\s*/g, " ");
            field.value = [...kept + after.replace(/\s*[\r\n]+\s*/g, " ")].slice(0, most).join("");
            field.setSelectionRange(kept.length, kept.length);
        }
        function typed(e) {
            if (e?.isComposing) return size();
            limit(text, NOTE_MAX);
            limit(name, NAME_MAX);
            size();
            state.textContent = "";
            leave.textContent = "Leave it";
            remember({ t: text.value, n: name.value });
        }
        for (const f of [text, name]) {
            f.addEventListener("input", typed);
            f.addEventListener("compositionend", () => typed());
        }
        text.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); name.focus(); }
        });

        const resized = () => size(true);
        addEventListener("resize", resized);
        document.fonts?.addEventListener("loadingdone", resized);
        function close() {
            removeEventListener("resize", resized);
            document.fonts?.removeEventListener("loadingdone", resized);
            form.remove();
            lead.words.style.display = "";
            editor = null;
            press.textContent = "Stamp it";
        }

        function hold(on) {
            me.sending = on;
            text.readOnly = name.readOnly = on;
            for (const b of [leave, press, form.querySelector(".gb-quiet")]) b.setAttribute("aria-disabled", on);
            form.classList.toggle("is-sending", on);
        }

        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (me.sending || busy) return;
            const note = { c: lead.data.c, n: name.value.trim(), t: text.value.trim() };
            if (!note.t) {
                if (!calm()) gsap.fromTo(box, { x: -7 }, { x: 0, duration: .5, ease: "elastic.out(1.2,.3)" });
                text.focus();
                return;
            }
            if (sent !== (sent = JSON.stringify(note))) key = crypto.randomUUID();
            hold(true);
            state.textContent = "";
            leave.textContent = "Leaving it…";
            let answer;
            try {
                answer = await store.write({ key, ...note, website: trap.value });
            } catch (error) {
                hold(false);
                const sorry = SORRY[error.code] || SORRY.down;
                state.textContent = typeof sorry === "function" ? sorry(error) : sorry;
                leave.textContent = "Try again";
                if (canHover() && (error.code === "not_allowed" || error.code === "invalid")) (error.field === "n" ? name : text).focus();
                return;
            }
            hold(false);
            close();
            remember({});
            notes.saved(answer.note, answer.waiting);
            if (!calm()) notes.open();
            say(answer.waiting ? "Your note is saved. Shumokh reads it first, then everyone can see it." : "Your note is on the page.");
            lead.tabIndex = -1;
            lead.focus({ preventScroll: true });
        });
        form.querySelector(".gb-quiet").addEventListener("click", () => {
            if (me.sending || busy) return;
            close();
            notes.undo();
            press.focus({ preventScroll: true });
        });

        text.value = draft.t || "";
        name.value = draft.n || "";
        size(true);
        if (!calm()) gsap.from([...form.children].filter((e) => !e.matches(".gb-trap, .gb-state")), { y: 16, opacity: 0, duration: .5, ease: "power3.out", stagger: .07, clearProps: "transform,opacity" });
        if (canHover()) text.focus({ preventScroll: true });
        return me;
    }

    mark();
}
