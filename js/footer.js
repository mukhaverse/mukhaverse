// The footer: the four suits play in a loop, in thin lines, standing on the bottom edge of the
// screen (js/suits.js draws them), and Back to top glides up.
import { draw, period } from "./suits.js";

const footer = document.getElementById("site-footer");
const canvas = footer.querySelector("canvas");
const g = canvas.getContext("2d");
const style = getComputedStyle(footer);
// the contact table's thin line and its grey (css/dealer.css). LINE = 0 and
// `ink = style.color` make the suits solid again
const LINE = 1.35;
const ink = "#5f5750", red = style.getPropertyValue("--wine").trim();
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let elapsed = 0, last = null, id = 0, visible = false;

function tick(now) {
    if (last !== null) elapsed = (elapsed + now - last) % period;
    last = now;
    draw(g, elapsed, ink, red, LINE * devicePixelRatio);
    id = requestAnimationFrame(tick);
}
function sync() {
    cancelAnimationFrame(id);
    last = null;
    if (reduce.matches) {
        elapsed = 0;
        draw(g, 0, ink, red, LINE * devicePixelRatio);
    } else if (visible && !document.hidden) {
        id = requestAnimationFrame(tick);
    }
}
const view = new IntersectionObserver((entries) => {
    // several can arrive at once after a jump down the page; the last is now
    visible = entries[entries.length - 1].isIntersecting;
    sync();
});
const size = new ResizeObserver(([entry]) => {
    const pixels = Math.round(entry.contentRect.width * devicePixelRatio);
    if (!pixels) return;
    canvas.width = canvas.height = pixels;
    g.setTransform(pixels / 600, 0, 0, pixels / 600, 0, 0);
    draw(g, elapsed, ink, red, LINE * devicePixelRatio);
});
size.observe(canvas);
view.observe(canvas);
document.addEventListener("visibilitychange", sync);
reduce.addEventListener("change", sync);

footer.querySelector(".footer-up").addEventListener("click", (e) => {
    if (!window.lenis || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    lenis.scrollTo(0, { duration: 1.6, immediate: reduce.matches, force: true });
    // the keyboard goes up too
    const hero = document.getElementById("hero");
    hero.tabIndex = -1;
    hero.focus({ preventScroll: true });
});
