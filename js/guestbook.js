// The guestbook, "Stamp the page.": the visitor picks a character, stamps it on the page and writes beside it.
// This file is all the page loads at first. It asks js/guestbook-store.js whether there is somewhere to keep the
// notes; if not, the section stays hidden. The rest comes in as the section gets near:
//   guestbook-notes.js     the notes and how they make room for a new one
//   guestbook-entry.js     the stamp's controls and the writing
//   guestbook-stamp-3d.js  the stamp (three.js), with guestbook-stamp-flat.js for when that can't be had
//   guestbook-kit.js       suits, colours and small helpers, and guestbook-cast.js the characters
import { openStore } from "./guestbook-store.js";

const NEAR = "150% 0px";   // how far off the screen it starts to load

// Arabic is the one thing the page's own fonts can't write. The browser only fetches the letters when a note has some
const ARABIC = "https://fonts.googleapis.com/css2?family=Readex+Pro:wght@200..700&display=swap";

const comesNear = (e) => new Promise((done) => {
    new IntersectionObserver((seen, eyes) => {
        if (!seen.some((s) => s.isIntersecting)) return;
        eyes.disconnect();
        done();
    }, { rootMargin: NEAR }).observe(e);
});
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// a link straight to it. The pinned sections above get their full height some time after the page has loaded, and
// push it down as they do, so it's brought back each time until the visitor moves
function land(section) {
    const go = () => {
        const off = section.getBoundingClientRect().top;
        if (Math.abs(off) < 1) return;
        if (window.lenis) {
            window.lenis.resize();   // or it stops where the page used to end
            window.lenis.scrollTo(off + scrollY, { immediate: true, force: true });
        } else scrollTo(0, off + scrollY);
    };
    const grown = new ResizeObserver(go), stop = () => grown.disconnect();
    for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(e, stop, { once: true, passive: true });
    setTimeout(stop, 8000);
    grown.observe(document.querySelector(".page-wrapper"));
}

async function start() {
    const section = document.getElementById("guestbook");
    const store = section && await openStore();
    if (!store) return;
    section.hidden = false;

    if (location.hash === "#guestbook") land(section);

    await comesNear(section);
    document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: ARABIC }));
    const [{ createNotes }, { createEntry }] = await Promise.all([
        import("./guestbook-notes.js"),
        import("./guestbook-entry.js"),
        Promise.race([document.fonts?.ready, wait(1500)]),   // the type is measured, so it helps to have it
    ]);
    const notes = createNotes(section.querySelector(".gb-notes"), store);
    createEntry(section.querySelector(".gb-entry"), notes, store);
    await notes.load();
    section.classList.remove("is-loading");
}

start();
