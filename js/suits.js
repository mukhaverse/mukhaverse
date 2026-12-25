// The footer's suits, turning into each other: after French Deck, Richard
// Hoffmann (2012), https://www.cosmos.so/e/671065946. The clock is in original 40 ms
// exposures, including fractions. Only the changes of material are cuts.
export const period = 124 * 40;
const mix = (a, b, t) => a + (b - a) * t;
const pi = Math.PI;
const cx = 300.28;
const radius = 81.06;

function cubic(t, a, b) {
    const u = 1 - t;
    return t * (3 * u * (u * a + t * b) + t * t);
}

// Invert the time axis of a cubic timing curve, including near-vertical ends.
function ease(x, x1, y1, x2, y2) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 18; i++) {
        const t = (lo + hi) / 2;
        if (cubic(t, x1, x2) < x) lo = t;
        else hi = t;
    }
    return cubic((lo + hi) / 2, y1, y2);
}

const open = t => ease(t, .081, 1.0836, 1, .993);

// Cubic Hermite splines for paths with changes in acceleration.
// Knots are time, value and velocity in stage units per exposure.
function track(...keys) {
    return f => {
        if (f <= keys[0]) return keys[1];
        for (let i = 3; i < keys.length; i += 3) {
            if (f > keys[i]) continue;
            const dt = keys[i] - keys[i - 3];
            const t = (f - keys[i - 3]) / dt, u = 1 - t;
            return mix(keys[i - 2], keys[i + 1], t * t * (3 - 2 * t))
                + dt * t * u * (keys[i - 1] * u - keys[i + 2] * t);
        }
        return keys[keys.length - 2];
    };
}

// Each outline runs from the point along one cheek to the cleft.
// The heart uses the same construction upside down.
const spade = [
    0,104.38, 10.19,155.67, 55.89,184.6, 96.4,219.03,
    146.11,260.13, 165.83,298.64, 160.72,349.76,
    153.35,390.61, 113.58,426.02, 62.93,415.72,
    0,399.67, 0,337.04, 0,347
];
const pressed = [
    0,177.56, 18.46,200.25, 52.14,203.85, 84.78,213.47,
    127.55,227.43, 147.8,242.96, 170.1,287.8,
    189.9,346.6, 143.89,407.41, 115.36,419.98,
    56.11,445.41, 48.32,441.32, 0,421
];
const settled = [
    0,102.81, 8.88,154.72, 53.78,181.06, 98.25,218.38,
    133.27,248.09, 161.89,281.79, 161.59,337.04,
    159.32,380.19, 123.63,419.82, 72.86,415.1,
    32.25,411.71, 5.89,382.6, 0,347
];
const landing = [
    0,94.67, 18.96,132.78, 63.78,157.05, 100.14,190.88,
    133.32,221.47, 150.69,252.22, 152.34,292.98,
    153.22,341, 118.6,379.66, 77.19,383.37,
    40.39,386.76, 14.7,370.32, 0,345
];
const foot = [0,347, 1.72,359.8, 11.66,468.44, 78.81,490.15, 59.52,490.08, 27.43,490.01, 0,490.08];
const bowed = [0,395, 62.03,466.91, 55.54,467.37, 102.18,468.66, 70.36,488.52, 32.2,506.79, 0,506.3];
const heart = [
    0,439.63, 9.13,391.22, 50.76,361.62, 86.74,332.3,
    123.83,301.95, 161.17,268.26, 161.81,208.5,
    162.81,159.91, 127.08,125.59, 80.56,125.67,
    33.9,125.89, 0,164.42, 0,204.66
];
const flat = [
    0,517.91, 55.04,514.89, 108.59,472.99, 145.19,421.11,
    180.02,371.61, 200.23,309.29, 183.58,266.77,
    165.31,222.16, 139.92,208.19, 93.86,207.27,
    51.8,207.09, 32.5,232.91, 0,226.83
];
const tucked = [
    0,424.24, 20.99,420.81, 58.04,390.47, 75.17,372.22,
    111.68,335.22, 145.74,282.91, 145.69,225.91,
    145.81,184.05, 115.02,153.75, 73.69,153.14,
    33.03,152.63, .81,185.41, 0,223.03
];

// How a shape lands on the canvas: solid, or as a thin line. The line is the
// shape grown a little with the shape itself taken out again, so overlapping
// pieces get one line round the lot. `line` is in canvas pixels, 0 for solid.
let line = 0;
function paint(g) {
    if (!line) return g.fill();
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = 2 * line;
    g.strokeStyle = g.fillStyle;
    g.stroke();
    g.globalCompositeOperation = "destination-out";
    g.fill();
    g.restore();
}

const points = new Float64Array(spade.length);
function mirror(g, a, b, t) {
    g.beginPath();
    half(g, a, b, t);
    paint(g);
}
function half(g, a, b, t) {
    const n = a.length;
    for (let i = 0; i < n; i++) points[i] = mix(a[i], b[i], t);
    if (b === tucked) points[3] = Math.min(points[3], points[1]);
    g.moveTo(0, points[1]);
    for (let i = 2; i < n; i += 6)
        g.bezierCurveTo(points[i], points[i+1], points[i+2], points[i+3], points[i+4], points[i+5]);
    if (points[n-2]) g.lineTo(-points[n-2], points[n-1]);
    for (let i = n - 4; i >= 4; i -= 6)
        g.bezierCurveTo(-points[i], points[i+1], -points[i-2], points[i-1], -points[i-4], points[i-3]);
    g.closePath();
}

function circle(g, x, y, r) {
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, 2 * pi);
}

const swingX = track(40,298.2,0, 44,298.35,-.08, 46,296.85,-1.62, 47,295.14,-1, 48,294.915,1.5, 49,298.9,1.8, 50,299.86,.55, 52,300.29,0, 55,300.58,-.043);
const swingY = track(40,287.49,0, 42,291.97,4.5, 44,304.47,7.27, 45,310.87,4.75, 46,312.53,-1.99, 47,307.4,-7.77, 48,299.17,-5.7);
const grow = track(48,.245,.41, 49,.589,.27, 50,.788,.146, 51,.892,.077, 53,.981,.023, 55,1,0);

function circles(g, f) {
    g.beginPath();
    if (f < 40) {
        const t = open((f - 29) / 11);
        circle(g, mix(218.41,187.82,t), mix(244.57,223.89,t), radius);
        circle(g, mix(381.34,405.87,t), mix(242.33,221.58,t), radius);
        circle(g, mix(300.28,300.9,t), mix(381.33,417,t), radius);
    } else {
        const t = ease((f - 40) / 8, .72898, 0, .83496, .83604);
        const spin = ease((f - 40) / 8, .83812, 0, .69158, .57432);
        g.translate(swingX(f), swingY(f));
        g.rotate(mix(-180.608, -54.045, spin) * pi / 180);
        const h = mix(64.77,41.26,t);
        circle(g, mix(-108.37,-71.38,t), h, radius);
        circle(g, mix(109.7,66.5,t), h, radius);
        circle(g, mix(-1.33,4.88,t), -2*h, radius);
    }
    paint(g);
}

function club(g, f, wine) {
    const turn = ease((f - 48) / 7, .26396, .75273, .72353, .91315);
    const fall = (f - 55) / 25;
    const angle = mix(-51.56,4.218,turn) + 54.613 * ease(fall, .17828,.22733,.46863,.56337);
    const width = mix(radius,18.608,ease(fall,.80443,-.00472,.89967,.80894));
    const x = f < 55 ? swingX(f) : 300.58 - .043 * (f - 55);
    const y = mix(299.17,246.65,ease((f - 48) / 11,.27951,.27985,.42773,1.02973))
        + 360 * ease((f - 59) / 21,.57017,.00568,.88724,.24008)
        + 116 * Math.max(0, f - 80);

    g.save();
    g.translate(x,y);
    g.rotate(angle * pi / 180);
    g.scale(width / radius, 1);
    const s = 1 - ease((f - 48) / 7, .08317,.05841,0,1.01597);
    const h = 46.78 - 5.52*s, w = 81.03 - 12.1*s;
    const lean = .31*s + .98*Math.max(0,49-f);
    g.beginPath();
    circle(g, lean,-2*h,radius);
    circle(g, -w-lean/2,h+2.9*s,radius);
    circle(g, w-lean/2,h-2.9*s,radius);
    // Join the lobes through their centres, keeping the outer arcs intact.
    g.moveTo(-w,h);
    g.lineTo(0,-2*h);
    g.lineTo(w,h);
    g.closePath();
    const k = grow(f), base = 200.36 + 7.56*s;
    g.moveTo(0,46);
    g.bezierCurveTo(3*k,121+7*s, 37*k,196+7*s, 82*k,base);
    g.lineTo(-82*k,base);
    g.bezierCurveTo(-37*k,196+7*s, -3*k,121+7*s, 0,46);
    paint(g);

    if (f >= 68) {
        // The rising red is revealed by the club AND the space behind its
        // trailing edge. The two scallops and stem still cut into the red.
        g.rect(-3200,-900,3200,base+900);
        g.restore();
        g.clip();
        g.fillStyle = wine;
        diamond(g, f);
    } else g.restore();
}

const sink = track(81,67.75,1, 83,71.21,2.2, 85,77.28,5.4);
function diamond(g, f) {
    let top = f < 69 ? 412.93 + (69-f)*115 : mix(412.93,67.75,ease((f-69)/12,.18537,.73684,.43348,1.00493));
    if (f > 81) top = sink(f);
    if (f > 85) top = mix(77.28,286.36,ease((f-85)/8,.66804,.1388,.24363,.88207));
    if (f > 92) top = mix(top,284.83,f-92);
    const w = 139.48, h = 206.18;
    g.translate(cx, top);
    g.beginPath();
    g.moveTo(0,0);
    // As the two corners reach the floor, start bowing the sides into
    // the first triangle pose, without letting the corners cross the line.
    const round = Math.max(0, f - 92);
    const side = mix(w,137.91,round);
    const level = mix(h,490-top,round);
    const a = mix(w/3,23.94,round), b = mix(h/3,324.09-top,round);
    const c = mix(2*w/3,123.87,round), d = mix(2*h/3,471.34-top,round);
    g.bezierCurveTo(a,b,c,d,side,level);
    if (f <= 85) {
        g.lineTo(0,2*h);
    } else {
        const floor = 490.16-top;
        const depth = Math.min(1,(2*h-floor)/30,(floor-h)/20);
        const bend = Math.max(0,depth);
        const y = floor - 16*bend;
        const x = mix(w*(2-y/h),side,round);
        g.lineTo(x,y);
        g.quadraticCurveTo(x-8*bend,floor,x+5*bend,floor);
        g.lineTo(-x-5*bend,floor);
        g.quadraticCurveTo(-x+8*bend,floor,-x,y);
    }
    g.lineTo(-side,level);
    g.bezierCurveTo(-c,d,-a,b,0,0);
    paint(g);
}

const triangle = [0,284.83, 23.94,324.09, 123.87,471.34, 137.91,490];
const peak = [0,295.26, 9.01,331.55, 112.04,483.58, 126,490];
const sprout = [0,328.42, 5.53,403.21, 60.72,485.11, 91.31,490];
const stem = [0,339.79, 3.15,418.58, 43.61,487.12, 81.1,490];
const tip = track(93,0,.18, 94,.209,.22, 95,.47,.34, 96,1,1.05);
const seed = track(85,4.13,5, 86,7.88,2.15, 87,9.11,.7, 89,9.67,0);
const bounce = track(85,72.87,1, 86,76.93,8.3, 87,91.14,20, 88,123.68,53, 89,193.27,66, 90,238.78,29, 91,257.86,12.4, 92,266.3,5, 93,268.76,0, 94,266.81,-4.5, 95,259.54,-9.4, 96,248.24,-19, 97,212.26,-9, 98,208.04,-2.85, 99,204.82,-8);

const rise = track(99,204.82,-8, 100,182.6,-9, 101,176.53,-4.2, 103,171.31,-1.7, 106,168,-.65, 108,167,-.2);
const straighten = track(97,0,.78, 98,.496,.31, 99,.722,.169, 101,.932,.061, 104,1,0);
const inflate = track(96,0,.32, 97,.8377,.168, 98,.9249,.051, 99,.96,.025, 101,.9897,.008, 104,1,0);

function ball(g, f, ink, wine) {
    const burst = inflate(f);
    g.fillStyle = f < 114 ? wine : ink;
    if (f < 93) {
        g.save();
        diamond(g,f);
        g.restore();
    } else {
        g.save();
        g.translate(cx,0);
        if (f < 96) mirror(g,triangle,peak,tip(f));
        else if (f < 97) mirror(g,peak,sprout,burst / .8377);
        else mirror(g,sprout,stem,straighten(f));
        g.restore();
    }
    const r = f < 89 ? seed(f) : mix(9.67,47.688,ease((f-89)/7,.68852,0,.90823,.54299)) + 83.152*burst;
    const y = f < 99 ? bounce(f) : rise(f)
        + 40.5 * ease((f-108)/6,.81055,-.04331,.87165,.51513) + Math.max(0, f - 114) * 29;
    g.fillStyle = ink;
    g.beginPath();
    circle(g,cx,y,r);
    paint(g);
}

// Carry the velocity into each cut. The last exposure before it is
// still part of the motion, even when the silhouette changes abruptly.
const squash = track(10,.5743,.218, 11,1,.54, 12,1.35,.23);
const tuck = track(25,0,0, 26,.047,.1, 27,.26,.39, 28,1,.68, 29,1.4,.23);

export function draw(g, ms, ink, wine, width = 0) {
    line = width;
    const f = ms % period / 40;
    g.save();
    g.clearRect(0,0,600,600);
    g.fillStyle = (f >= 12 && f < 48) || f >= 81 ? wine : ink;
    if (f < 12) {
        const t = f < 10 ? ease(f/11,0,.00825,.9228,-.08208) : squash(f);
        g.translate(300.66,0);
        g.beginPath();
        half(g,spade,pressed,t);
        half(g,foot,bowed,t);
        paint(g);
    } else if (f < 29) {
        g.translate(300.54,0);
        if (f < 25) mirror(g,flat,heart,open((f-12)/13));
        else mirror(g,heart,tucked,tuck(f));
    } else if (f < 48) circles(g,f);
    else if (f < 81) club(g,f,wine);
    else if (f < 85) diamond(g,f);
    else if (f < 115) ball(g,f,ink,wine);
    else {
        g.fillStyle = ink;
        g.translate(mix(300.38,300.66,Math.max(0,f-123)),0);
        g.beginPath();
        if (f < 123) half(g,landing,settled,1.057 * ease((f-115)/8,.17555,1.01857,.65411,.85208));
        else {
            // Bring the slight overshoot back to the first pose at the seam.
            const t = f - 123;
            for (let i = 0; i < settled.length; i++)
                points[i] = mix(landing[i], settled[i], 1.057);
            half(g,points,spade,t*t*(3-2*t));
        }
        half(g,foot,foot,0);
        paint(g);
    }
    g.restore();
}
