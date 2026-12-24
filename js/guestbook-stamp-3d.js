// The stamp in 3D, drawn with thin lines by three.js in the same pixels as the page, so it can leave its place,
// land on the big spot and turn into the flat print there without a jump.
// js/guestbook-entry.js imports this only as the section comes near. "three" is named in the import map in
// index.html: the same file the badge uses (js/badge-3d.js), so it's fetched once for both.
import * as THREE from "three";
import { LineSegments2 } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/lines/LineMaterial.js";
import { calm, tone, suit, standing, SUIT, INSET, PAPER } from "./guestbook-kit.js";

const { gsap } = window;
const EDGE = "#5f5750", DARK = "#2a2522", LINE = 1.35;
const TAU = Math.PI * 2;

// a suit's outline as points, in 100 units around its middle, y up, keeping only the points that matter
const outlines = {};
function outlineOf(s) {
    if (outlines[s]) return outlines[s];
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path"), all = [];
    p.setAttribute("d", SUIT[s]);
    const length = p.getTotalLength();
    for (let i = 0; i < 900; i++) {
        const q = p.getPointAtLength(length * i / 900);
        all.push([q.x - 50, 50 - q.y]);
    }
    const simple = (P) => {
        if (P.length < 3) return P;
        const A = P[0], B = P[P.length - 1], dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1e-9;
        let far = 0, k = 0;
        for (let i = 1; i < P.length - 1; i++) {
            const h = Math.abs((P[i][0] - A[0]) * dy - (P[i][1] - A[1]) * dx) / d;
            if (h > far) { far = h; k = i; }
        }
        return far > .05 ? [...simple(P.slice(0, k + 1)).slice(0, -1), ...simple(P.slice(k))] : [A, B];
    };
    const out = [...simple(all.slice(0, 451)).slice(0, -1), ...simple([...all.slice(450), all[0]]).slice(0, -1)];
    if (THREE.ShapeUtils.area(out.map((q) => new THREE.Vector2(...q))) < 0) out.reverse();
    return outlines[s] = out;
}


/* ---------- the drawing board: a canvas over the section, one unit to a pixel ---------- */

function createBoard(side, parts) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });   // throws without WebGL
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    canvas.className = "gb-gl";
    canvas.setAttribute("aria-hidden", "true");
    side.append(canvas);

    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 6000);
    camera.position.z = 3000;
    const inks = [], walls = [];
    const ink = (color) => { const m = new LineMaterial({ color, linewidth: LINE }); inks.push(m); return m; };
    const edge = ink(EDGE), dark = ink(DARK);
    const solid = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });

    // the canvas covers everything the stamp may fly over
    let W = 0, H = 0;
    function fit() {
        const s = side.getBoundingClientRect(), pad = 150;
        const R = parts().filter(Boolean).map((e) => e.getBoundingClientRect());
        const left = Math.max(Math.min(...R.map((r) => r.left)) - pad, 0), right = Math.min(Math.max(...R.map((r) => r.right)) + pad, document.documentElement.clientWidth);
        const top = Math.min(...R.map((r) => r.top)) - pad, bottom = Math.max(...R.map((r) => r.bottom)) + pad;
        const w = Math.round(right - left), h = Math.round(bottom - top);
        Object.assign(canvas.style, { left: left - s.left + "px", top: top - s.top + "px", width: w + "px", height: h + "px" });
        if (w === W && h === H) return;
        W = w;
        H = h;
        renderer.setSize(w, h, false);
        Object.assign(camera, { left: 0, right: w, top: 0, bottom: -h });
        camera.updateProjectionMatrix();
        for (const m of inks) m.resolution.set(w, h);
        last = "";
    }
    const at = (x, y) => { const b = canvas.getBoundingClientRect(); return { x: x - b.left, y: b.top - y }; };

    const lines = (points, material = edge) => new LineSegments2(new LineSegmentsGeometry().setPositions(points.flat()), material);
    const ring = (P, z, material) => lines(P.map((a, i) => { const b = P[(i + 1) % P.length]; return [a[0], a[1], z, b[0], b[1], z]; }), material);
    const face = (P, z, color) => {
        const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(P.map((q) => new THREE.Vector2(...q)))), solid(color));
        m.position.z = z;
        return m;
    };
    // the side of a shape, from z0 to z1, with a line at its corners and where it turns away from you
    function wall(P, z0, z1, color) {
        const g = new THREE.Group(), pos = [], n = P.length;
        P.forEach((a, i) => {
            const b = P[(i + 1) % n];
            pos.push(a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1, a[0], a[1], z0, b[0], b[1], z1, a[0], a[1], z1);
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.add(new THREE.Mesh(geo, solid(color)));
        P.forEach((p, i) => {
            const a = P[(i - 1 + n) % n], b = P[(i + 1) % n];
            const x = Math.atan2(p[1] - a[1], p[0] - a[0]), y = Math.atan2(b[1] - p[1], b[0] - p[0]);
            if (Math.abs((y - x + Math.PI * 3) % TAU - Math.PI) > .6) g.add(lines([[p[0], p[1], z0, p[0], p[1], z1]]));
        });
        const turns = Array.from({ length: 8 }, () => {
            const l = lines([[0, 0, z0, 0, 0, z1]]);
            l.frustumCulled = false;
            g.add(l);
            return l;
        });
        walls.push({ g, P, turns });
        return g;
    }
    // a round knob along z, from its profile: [radius, z, line here?]
    function knob(profile, color) {
        const g = new THREE.Group(), geo = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 48);
        geo.rotateX(Math.PI / 2);
        g.add(new THREE.Mesh(geo, solid(color)));
        // its outline all the way round: the same shape seen from behind, pushed out by a hair, in the line's colour
        const hull = geo.clone(), P = hull.attributes.position, N = hull.attributes.normal, mid = Math.floor(P.count / 2);
        const out = .62 * (Math.sign(N.getX(mid) * P.getX(mid) + N.getY(mid) * P.getY(mid)) || 1);
        for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + out * N.getX(i), P.getY(i) + out * N.getY(i), P.getZ(i) + out * N.getZ(i));
        const v = (k) => new THREE.Vector3().fromBufferAttribute(P, hull.index.getX(k)), t = 3 * Math.floor(hull.index.count / 6);
        const A = v(t), across = v(t + 1).sub(A).cross(v(t + 2).sub(A)), outward = across.x * A.x + across.y * A.y > 0;
        g.add(new THREE.Mesh(hull, new THREE.MeshBasicMaterial({ color: EDGE, side: outward ? THREE.BackSide : THREE.FrontSide })));
        for (const [r, z, line] of profile) if (line) g.add(ring(Array.from({ length: 48 }, (_, i) => [Math.cos(i / 48 * TAU) * r, Math.sin(i / 48 * TAU) * r]), z));
        return g;
    }

    // the lines where each wall turns away move as it does
    const inverse = new THREE.Matrix4(), eye = new THREE.Vector3();
    function outlineWalls() {
        for (const { g, P, turns } of walls) {
            if (!g.parent.visible) continue;
            eye.set(0, 0, 1).transformDirection(inverse.copy(g.matrixWorld).invert());
            const n = P.length, front = (i) => { const a = P[i], b = P[(i + 1) % n]; return (b[1] - a[1]) * eye.x - (b[0] - a[0]) * eye.y > 0; };
            let k = 0;
            if (Math.hypot(eye.x, eye.y) >= .02) {
                let was = front(n - 1);
                for (let i = 0; i < n && k < turns.length; i++) {
                    const now = front(i);
                    if (now !== was) { turns[k].position.set(P[i][0], P[i][1], 0); turns[k++].visible = true; }
                    was = now;
                }
            }
            while (k < turns.length) turns[k++].visible = false;
        }
    }
    // it only draws when something about it changed and it's on the screen
    let last = "", visible = true;
    function draw(now) {
        if (!visible || now === last) return;
        last = now;
        scene.updateMatrixWorld();
        outlineWalls();
        renderer.render(scene, camera);
    }
    const eyes = new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; });
    eyes.observe(canvas);
    canvas.addEventListener("webglcontextrestored", () => { last = ""; });
    fit();

    return {
        scene, dark, fit, at, ring, face, wall, knob, draw,
        remove() { eyes.disconnect(); renderer.dispose(); canvas.remove(); },
    };
}


/* ---------- the rubber faces ---------- */

// a character as a picture for the face. The last few are kept, so turning back and forth stays quick
const KEEP = 14;
const faces = new Map();
function faceOf(c) {
    let t = faces.get(c);
    if (t) { faces.delete(c); faces.set(c, t); return t; }
    const canvas = Object.assign(document.createElement("canvas"), { width: 800, height: 912 });
    t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.ready = new Promise((done, fail) => {
        const im = new Image();
        im.onload = () => {
            canvas.getContext("2d").drawImage(im, 0, 0, 800, 912);
            t.needsUpdate = true;
            done(t);
        };
        im.onerror = () => { faces.delete(c); fail(new Error("the stamp's face didn't draw")); };
        im.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="912" viewBox="0 -14 100 114">${suit(c)}${standing(c)}</svg>`);
    });
    faces.set(c, t);
    if (faces.size > KEEP) { const [old, x] = faces.entries().next().value; faces.delete(old); x.dispose(); }
    return t;
}


/* ---------- the stamp ---------- */

const RX = .42, RY = -.74, RZ = .04;   // how it rests
const DEEP = 15, SCALE = 1.98;

// section: the guestbook. stage: where the stamp lives. big(): the print in the big spot, if there is one
export async function solidStamp({ section, stage, big }, first) {
    const side = section.querySelector(".gb-side"), page = section.querySelector(".gb-page");
    const board = createBoard(side, () => [stage, big()]);
    const pos = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group();
    board.scene.add(pos);
    pos.add(tilt);
    tilt.add(body);

    const blocks = [0, 1, 2, 3].map((s) => {
        const g = new THREE.Group(), P = outlineOf(s);
        g.add(board.wall(P, -DEEP, 0, PAPER), board.face(P, -DEEP, PAPER), board.ring(P, -DEEP),
            board.face(P, 0, tone(s)), board.ring(P, 0, board.dark), board.ring(P, -4));
        g.visible = false;
        body.add(g);
        return g;
    });
    body.add(board.knob([
        [0, -DEEP], [9, -DEEP, true], [7, -DEEP - 6], [5.5, -DEEP - 24], [8, -DEEP - 34, true],
        ...Array.from({ length: 19 }, (_, i) => { const a = .5 + i / 18 * (Math.PI - .5); return [Math.sin(a) * 17, -DEEP - 54 + Math.cos(a) * 20]; }),
    ], PAPER));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(100, 114), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    plate.position.set(0, 7, .6);
    body.add(plate);

    // put character c's face on. Only the last one asked for counts
    let worn = -1, asked = -1;
    async function wear(c) {
        asked = c;
        const t = await faceOf(c).ready;
        if (asked !== c) return;
        blocks.forEach((b, s) => { b.visible = s === c % 4; });
        plate.material.map = t;
        plate.material.needsUpdate = true;
        worn = c;
    }

    let home = null, turning = null, flying = false;
    const rest = () => {
        const r = stage.getBoundingClientRect();
        home = board.at(r.left + r.width * .43, r.top + r.height * .55);
    };
    function settle() {
        turning?.progress(1);
        turning = null;
        board.fit();
        rest();
        pos.position.set(home.x, home.y, 0);
        pos.scale.setScalar(SCALE);
        tilt.rotation.set(RX, RY, RZ);
    }

    try {
        await wear(first);
    } catch (e) {
        board.remove();
        throw e;
    }
    settle();

    const draw = () => board.draw([worn, ...pos.position, ...pos.scale, tilt.rotation.x, tilt.rotation.y, tilt.rotation.z].join());
    gsap ? gsap.ticker.add(draw) : (function loop() { draw(); requestAnimationFrame(loop); })();
    const moved = () => { if (!flying) settle(); };
    const watch = new ResizeObserver(moved);
    watch.observe(side);
    addEventListener("resize", moved);

    // once round: the back swings past with its handle, and the next face comes with it
    function round(c, dir, from) {
        turning?.kill();
        gsap.killTweensOf(tilt.rotation);
        pos.scale.setScalar(SCALE);
        tilt.rotation.set(RX, from, RZ);
        const nudged = from !== RY;
        let done = false;
        const swap = () => { if (!done) { done = true; wear(c).catch(() => {}); } };
        turning = gsap.timeline().to(tilt.rotation, {
            y: RY + dir * TAU, duration: nudged ? .7 : .82, ease: nudged ? "back.out(1.2)" : "back.out(1.15)",
            onUpdate() { if (Math.abs(tilt.rotation.y - RY) > Math.PI * .9) swap(); },
        }, 0);
        if (!nudged) turning.to(pos.scale, { x: SCALE * .92, y: SCALE * .92, z: SCALE * .92, duration: .22, yoyo: true, repeat: 1, ease: "sine.inOut" }, 0);
        turning.add(() => { swap(); tilt.rotation.y = RY; });
    }

    const z = (v) => ({ x: v, y: v, z: v });
    return {
        show(c) { wear(c).catch(() => {}); },
        turn(c, dir) {
            faceOf(c).ready.catch(() => {});
            if (calm()) { tilt.rotation.y = RY; this.show(c); return; }
            round(c, dir, turning?.isActive() ? RY : tilt.rotation.y);
        },
        grab() { turning?.progress(1); },
        drag(dx) { tilt.rotation.y = RY + dx / 130; },
        release() {
            if (calm()) tilt.rotation.y = RY;
            else gsap.to(tilt.rotation, { y: RY, duration: .5, ease: "back.out(2)" });
        },
        settle,

        // over to the big spot, face down, a knock on the page, and home. mark() is called as it lifts off
        async press(lead, who, again, mark) {
            if (calm()) return mark();
            await wear(who).catch(() => {});
            flying = true;
            settle();
            const r = lead.art.getBoundingClientRect(), s = r.width / 100;
            const there = board.at(r.left + (50 - INSET[who % 4]) * s, r.top + 64 * s), up = { x: there.x - 20, y: there.y + 105 };
            await gsap.timeline()
                .to(pos.position, { x: up.x, duration: .75, ease: "power2.inOut" }, 0)
                .to(pos.position, { y: Math.max(up.y, home.y) + 30, duration: .42, ease: "power2.out" }, 0)
                .to(pos.position, { y: up.y, duration: .33, ease: "power2.in" }, .42)
                .to(pos.scale, { ...z(s * 1.16), duration: .75, ease: "power2.inOut" }, 0)
                .to(tilt.rotation, { x: -.5, y: Math.PI + .35, z: -.08, duration: .75, ease: "power2.inOut" }, 0)
                // down
                .to(pos.position, { x: there.x, y: there.y, duration: .17, ease: "power3.in" }, .84)
                .to(pos.scale, { ...z(s), duration: .17, ease: "power3.in" }, .84)
                .to(tilt.rotation, { x: 0, y: Math.PI, z: 0, duration: .15, ease: "power2.in" }, .84)
                .add(() => { if (again) lead.art.style.visibility = "hidden"; }, .98)
                .fromTo(page, { y: 0 }, { keyframes: { y: [0, 5, -2, 0] }, duration: .28, clearProps: "transform" }, 1.01)
                .to(pos.scale, { x: s * 1.035, y: s * .97, duration: .07, yoyo: true, repeat: 1 }, 1.01)
                .add(mark, 1.16)
                // and home
                .to(pos.position, { x: there.x - 30, y: there.y + 95, duration: .3, ease: "power2.out" }, 1.24)
                .to(tilt.rotation, { x: -.45, y: Math.PI - .4, duration: .3, ease: "power2.out" }, 1.24)
                .to(pos.position, { x: home.x, y: home.y, duration: .75, ease: "power2.inOut" }, 1.5)
                .to(tilt.rotation, { x: RX, y: RY, z: RZ, duration: .75, ease: "power2.inOut" }, 1.5)
                .to(pos.scale, { ...z(SCALE), duration: .75, ease: "power2.inOut" }, 1.5);
            flying = false;
            settle();
        },
        remove() {
            gsap?.ticker.remove(draw);
            watch.disconnect();
            removeEventListener("resize", moved);
            board.remove();
        },
    };
}
