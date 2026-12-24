// Small things every part of the guestbook uses.
import { figure, silhouette, paleParts, faceBox, inSuit, isRed } from "./guestbook-cast.js";

// the page's own colours, from css/base.css
const css = getComputedStyle(document.documentElement);
export const [PAPER, RED, INK, EDGE, LINE] = ["--cream", "--wine", "--dark", "--line", "--line-w"].map((name) => css.getPropertyValue(name).trim());
export const NOTE_MAX = 140, NAME_MAX = 24;                         // counted in whole characters, emoji too

const SUITS = ["Hearts", "Spades", "Clubs", "Diamonds"];
const RANKS = ["Ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "Queen", "King"];
export const suitName = (s) => SUITS[s];
export const nameOf = (c) => `${RANKS[c >> 2]} of ${SUITS[c % 4]}`;
export const tone = (c) => isRed(c) ? RED : INK;

// no movement: the visitor asked for less of it, or GSAP didn't load
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || !window.gsap;
// a mouse is around, so putting the cursor in a field doesn't throw up a phone's keyboard
export const canHover = () => matchMedia("(hover: hover)").matches;

// written right to left: its first letter is Arabic (or Hebrew)
export const rtl = (s) => /^[^\p{L}]*[֐-ࣿיִ-﷿ﹰ-ﻼ]/u.test(s);
export const count = (s) => [...s].length;

// markup written here, never anything a visitor typed
export function el(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstChild;
}

// go to a place on the page, with the site's own smooth scroll when it's running
export function glide(y) {
    const top = Math.max(0, y);
    if (window.lenis) window.lenis.scrollTo(top, calm() ? { immediate: true } : { duration: .8 });
    else window.scrollTo({ top, behavior: calm() ? "auto" : "smooth" });
}


/* ---------- the drawings ---------- */

// hearts, spades, clubs, diamonds, each in 100 × 100
export const SUIT = [
    "M50 96C22 72 2 55 2 31A25 25 0 0 1 50 20A25 25 0 0 1 98 31C98 55 78 72 50 96Z",
    "M50 2C78 26 98 40 98 62A23 23 0 0 1 58 76L64 98H36L42 76A23 23 0 0 1 2 62C2 40 22 26 50 2Z",
    "M50 2A23 23 0 0 1 69 38A23 23 0 1 1 58 74L64 98H36L42 74A23 23 0 1 1 31 38A23 23 0 0 1 50 2Z",
    "M50 0Q66 30 92 50Q66 70 50 100Q34 70 8 50Q34 30 50 0Z",
];
// how far each suit starts from the left of its square, so its edge lines up with the words
export const INSET = [2, 2, 2, 8];

let serial = 0;   // every copy of a drawing needs its own ids
const outline = (path, colour) => `<path d="${path}" fill="${colour}" stroke="${colour}" stroke-width="4.4" stroke-linejoin="round"/>`;

export const pip = (s) => `<svg class="gb-pip" viewBox="-2 -2 104 104" aria-hidden="true"><path d="${SUIT[s]}" fill="${tone(s)}"/></svg>`;

// head and shoulders, on the bare page
export const head = (c) => `<span class="gb-head"><svg viewBox="${faceBox(c)}" aria-hidden="true">` +
    outline(paleParts(c), tone(c)) + figure(c, tone(c), PAPER, `gb${serial++}-`) + "</svg></span>";

// a character standing in their suit. The line round them is cream inside the suit and their own colour
// where they leave it, so it always shows
export const suit = (c) => `<path d="${SUIT[c % 4]}" fill="${tone(c)}"/>`;
export function standing(c) {
    const d = SUIT[c % 4], ink = tone(c), at = `transform="${inSuit(c)}"`, id = `gb${serial++}-`;
    return `<defs>
            <clipPath id="${id}suit"><path d="${d}"/><rect x="0" y="-40" width="100" height="80"/></clipPath>
            <clipPath id="${id}out"><path clip-rule="evenodd" d="M-40 -60H140V160H-40Z${d}"/></clipPath>
            <clipPath id="${id}in"><path d="${d}"/></clipPath>
        </defs>
        <g clip-path="url(#${id}suit)">
            <g class="gb-rise">
                <g clip-path="url(#${id}out)"><g ${at}>${outline(paleParts(c), ink)}</g></g>
                <g clip-path="url(#${id}in)"><g ${at}>${outline(silhouette(c), PAPER)}</g></g>
                <g ${at}>${figure(c, ink, PAPER, id)}</g>
            </g>
            <path d="${d}" fill="none" stroke="${ink}" stroke-width="1.8" style="clip-path:inset(46% 0 0 0)"/>
        </g>`;
}

// the finished print. Right to left it leans on the other edge
export function print(c, right = false) {
    const box = `viewBox="${INSET[c % 4] * (right ? -1 : 1)} -14 100 114" aria-hidden="true"`;
    return el(`<span class="gb-print"><svg ${box}>${suit(c)}</svg><svg class="gb-ink" ${box}>${standing(c)}</svg></span>`);
}
