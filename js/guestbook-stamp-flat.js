// The stamp without 3D: its rubber face seen straight on, with the edge of the block behind it.
// It stands in while three.js loads, and for good where WebGL is off (js/guestbook-stamp-3d.js is the real one;
// both answer to the same calls).
import { calm, el, print, SUIT, PAPER, EDGE } from "./guestbook-kit.js";

const gsap = window.gsap;

export function flatStamp(stage) {
    const box = el(`<span class="gb-flat"></span>`);
    let c = 0, art = null;
    stage.append(box);

    function show(i) {
        c = i;
        const edge = el(`<svg class="gb-flat-edge" viewBox="0 -14 100 114" aria-hidden="true"><path d="${SUIT[c % 4]}" fill="${PAPER}" stroke="${EDGE}" stroke-width=".7"/></svg>`);
        art = print(c);
        box.replaceChildren(edge, art);
    }
    return {
        show,
        turn(i) {
            show(i);
            if (!calm()) gsap.fromTo(art, { "--gb-y": 112 }, { "--gb-y": 0, duration: .5, ease: "power4.out" });
        },
        grab() {}, drag() {}, release() {}, settle() {},
        remove() { box.remove(); },

        // no stamp flies over: the suit is printed and they come up out of it
        async press(lead, who, again, mark) {
            mark();
            if (calm()) return;
            await gsap.timeline()
                .fromTo(lead.art, { "--gb-s": 0, "--gb-y": 112 }, { "--gb-s": 1, duration: .3, ease: "back.out(1.8)" })
                .to(lead.art, { "--gb-y": 0, duration: .5, ease: "power4.out" }, .1);
        },
    };
}
