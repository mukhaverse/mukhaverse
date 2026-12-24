// The guestbook's characters: twelve for the red suits and twelve for the black ones, each cut from one ink.
// A character is a number from 0 to 47: suit = c % 4 (hearts, spades, clubs, diamonds), rank = c >> 2 (ace,
// 2 to 10, queen, king). Every drawing stands on a 160 × 296 sheet.
//
// Saved notes keep their number for good, so the order in SEATS must not change once the guestbook is live.
// New characters go at a new number, never in the middle.
const SEATS = {
    red:   [0, "swan", 2, 3, 4, "horse", 1, 7, 8, "guard", 10, 6],
    black: [5, 7, "guard", "horse", 9, 0, "peacock", 4, 8, 3, "swan", 6],
};

export const isRed = (c) => c % 4 === 0 || c % 4 === 3;
const seat = (c) => SEATS[isRed(c) ? "red" : "black"][c >> 2];

// the ink loops on the cloth, each opening somewhere else
const LOOPS = [
    "M.34-.92C-.49-1.27-1.11-.48-.96.24S.02 1.18.66.78C1.29.39.92-.67.45-.86",
    "M-.65-.74C-1.17-.26-1.05.72-.36.92S1.13.72.97-.14Q.63-1.43-.52-.83",
    "M.83.45C1.28-.22.59-1.16-.13-1S-1.22-.3-.91.47Q-.19 1.52.75.56",
];
const CAPSULE = "M.48-3.25C-.8-3.99-1-1.78-.99.03S-.83 3.6.12 3.5C1.3 3.4 1.21-2.65.64-3.1";


/* ---------- the court: eleven people ---------- */

// who stands where: mid is the line through the head and body, top is where the head starts, face is the
// part of the sheet the little heads show
const COURT = [
    { mid: 84,  top: 10,   face: "52 3 84 76" },    // the painter
    { mid: 92,  top: 12.9, face: "55 3 84 76" },    // the one with the tulip
    { mid: 72,  top: 9.6,  face: "18 3 84 76" },    // the leaf cape and pen
    { mid: 86,  top: 3.4,  face: "43 3 84 76" },    // the ribbon
    { mid: 77,  top: 8,    face: "33 3 84 76" },    // the drummer
    { mid: 79,  top: 9,    face: "36 3 84 76" },    // the umbrella
    { mid: 101, top: 5,    face: "56 3 84 76" },    // the die
    { mid: 68,  top: 7,    face: "21 3 84 76" },    // the rolled letter
    { mid: 86,  top: 7,    face: "33 2 99 90" },    // the card up the sleeve
    { mid: 79,  top: 9,    face: "37 3 84 76" },    // the cup
    { mid: 80,  top: 5,    face: "7 1 110 100" },   // the queen
];

// a drawing, and the outlines of the pieces it is made of. pales are the cream pieces, the only ones that
// need a line of their own on the cream page
function court(k, ink, paper, uid) {
    const pieces = [], pales = [];
    const shape = (fill, path) => (pieces.push(path), `<path fill="${fill}" d="${path}"/>`);
    // every piece is the same ink, with a thin gap where two of them meet
    const part = (path) => (pieces.push(path), `<path fill="${ink}" stroke="${paper}" stroke-width="2.2" stroke-linejoin="round" d="${path}"/>`);
    const pale = (path) => (pales.push(path), shape(paper, path));
    const line = (colour, path, width = 1) => `<path fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" d="${path}"/>`;

    // patterned cloth: rings, capsules or double rings at the given places
    let n = 0;
    function cloth(path, marks, type = "ring") {
        const id = uid + "cloth" + n++;
        const pattern = marks.map(([x, y, r, h = r], i) => {
            const turn = (i * 71) % 25 - 12;
            const loop = (a, b, j) => `<path transform="scale(${a} ${type === "oval" ? b / 3.5 : b})" stroke-width="${1.2 / a}" d="${type === "oval" ? CAPSULE : LOOPS[j % 3]}"/>`;
            return `<g transform="translate(${x} ${y}) rotate(${type === "oval" ? turn * .24 : turn})">${loop(r, h, i)}${type === "double" ? loop(r * .55, h * .55, i + 1) : ""}</g>`;
        }).join("");
        return `<defs><clipPath id="${id}"><path d="${path}"/></clipPath></defs>` + pale(path) +
            `<g clip-path="url(#${id})" stroke="${ink}" fill="none" stroke-linecap="round">${pattern}</g>`;
    }
    // rows of marks, a little uneven, as if by hand
    function dots(x, y, cols, rows, dx = 21, dy = 17, r = 3.1) {
        const points = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            points.push([x + i * dx + (j % 2) * dx * .46 + Math.sin(j * 7 + i), y + j * dy + 1.5 * Math.cos(i * 4 + j), r + .35 * Math.sin(i + j * 5)]);
        }
        return points;
    }

    const draw = () => {
        switch (k) {
        case 0: // The painter
            return part("M70 187H130L89 296H59Z") +
                cloth("M112 61C157 68 167 134 129 151L93 133Z",[[126,69,8],[145,95,8,7],[118,110,8],[143,121,7.5,8],[129,141,7]],"double") +
                part("M57 75L123 68Q119 99 107 126C139 138 142 161 130 187H70Q70 171 48 164Z") +
                part("M56 75L123 68L107 126Q80 117 57 121Z") +
                pale("M82 27L78 41L83 40L82 60L96 48V26Z") +
                part("M79 26L93 30C93 57 84 59 53 75Q89 110 125 73C126 36 108 12 84 10L81 26Q73 18 67 18Q69 25 79 26") +
                part("M67 18Q74 18 81 26L84 10C104 11 117 27 122 48Q108 33 93 32Q70 29 67 18") +
                part("M149 17L153 19L54 247L49 245Z") +
                part("M44 233L59 239L52 255L37 250Z") +
                part("M37 250L52 255C49 278 36 281 25 296C24 282 23 264 37 250") +
                cloth("M58 72C68 77 71 101 72 120Q80 119 91 120L88 133C63 188 11 181 11 134C11 106 30 85 58 72",[[42,79,9],[67,92,8],[24,98,7],[45,110,8,8.5],[17,127,8],[68,126,8],[44,141,8,7],[67,156,9],[20,163,8]],"double") +
                part("M83 119.5L91 120L89 133L81 132Z M121 87Q126 83 131 82Q138 89 137 96Q136 101 127 102Z") +
                pale("M90 120Q106 122 118 130Q107 138 88 133Q88 125 90 120M118 74Q131 79 135 95Q133 99 128 99Q118 89 118 74");
        case 1: { // A single tulip
            const reeds = dots(17,62,10,11,14,23,2.35).map(([x,y,r])=>[x,y,r,7.6+r*.4]);
            return part("M12 296Q17 218 12 156L69 82Q99 50 122 68Q156 81 146 138L119 296Z") +
                cloth("M113 63C160 68 158 133 120 159ZM12 296L103 244Q118 262 119 296Z",reeds.filter(([x,y])=>x>109 || y>236),"oval") +
                part("M12 296L73 135L69 82Q94 56 118 63C129 84 121 261 119 296Q114 263 103 248Q75 272 12 296") +
                part("M69 82Q93 56 118 63L120 81L92 115Z M12 296L65 172L93 124L118 110L103 248Q75 272 12 296") +
                cloth("M12 156Q42 111 69 82L94 110Q80 178 51 182Q25 186 12 156",reeds.filter(([x,y])=>x<100 && y<193),"oval") +
                part("M80 46C78 24 90 12 105 13C121 14 127 28 124 44Z") +
                part("M80 46Q101 36 124 44L124 38Q101 30 79 40Z") + part("M56 61Q82 38 112 38Q128 38 135 47Q101 42 56 61") +
                pale("M98 34L112 36L110 46L113 49L104 51L103 67Q99 70 95 67Q94 47 98 34") +
                line(ink,"M110 45L113 49L104 51L103 61",.75) +
                line(ink,"M98 141C97 103 114 86 148 56",1.55) +
                part("M146 60Q136 55 140 43L146 48L153 41Q157 55 146 60M132 73Q136 63 150 67Z") +
                part("M81 118Q80 110 93 107L98 117L88 124Z M132 72L142 59L145 70L135 82Z") +
                pale("M83 116Q94 107 110 108Q104 118 87 123Q82 123 83 116M132 79Q132 66 140 55Q147 68 137 80Z");
        }
        case 2: // Leaf cape and pen
            return part("M33 296C8 211 7 91 52 65Q81 46 107 88C138 135 156 252 139 277Q129 296 103 296Z") +
                cloth("M33 296Q30 130 41 78L86 71Q117 114 139 277Q129 296 103 296Z",dots(30,92,6,13,23,16,3.55)) +
                part("M41 78Q65 43 91 75Q64 97 41 78") +
                part("M91 75C133 113 157 237 139 277Q111 203 56 148L73 149L61 124Q74 94 91 75") +
                part("M37 53L42 27Q47 2 63 13Q76 20 85 41L78 40L81 45Z") +
                pale("M47 36L62 33Q68 56 66 67Q63 70 58 68L57 53L51 51L53 47Z") +
                line(ink,"M51 50L57 53L58 62",.8) +
                part("M31 136Q45 139 50 151L64 139L71 153L45 179L31 163Z") +
                shape(ink,"M45 94L54 98L54 111L52 116V199L55 204L50 215L45 204L48 199V116L45 111Z") +
                pale("M32 141Q47 146 51 161L33 152Q29 148 32 141M63 144Q68 146 66 152L46 171Q48 154 63 144") +
                line(paper,"M50 210v-5",.9);
        case 3: // The ribbon
            return part("M28 110C48 58 44 10 88 10C125 10 103 72 145 116Q130 111 121 99L126 118L43 110Q28 135 12 135Z") +
                part("M45 81Q54 25 88 10Q68 24 65 81ZM106 43Q110 91 138 111Q104 101 98 70Z") +
                cloth("M65 70C32 74 11 142 45 167Z",dots(29,86,3,6,12,16,2.4)) +
                part("M34 296Q35 151 52 78C64 46 91 58 110 88L110 155C131 217 158 296 104 296Z") +
                part("M52 78Q72 44 110 88L88 124L99 153Q59 134 42 104Z") +
                pale("M81 31L96 34L92 44L94 48L86 50L85 67Q81 69 76 67Q76 49 81 31") +
                cloth("M108 82C153 116 161 174 114 189Q102 146 80 121Q90 99 108 82",dots(86,94,4,7,16,15,2.3)) +
                [[-34,0],[-8,1],[18,0]].map(([t]) => { const n = pieces.length, g = `<g transform="translate(92 158) rotate(${t})">${shape(ink,"M-11 -46H11V-6H-11Z")}${line(paper,"M-11 -46H11V-6H-11Z",1.5)}${shape(paper,"M0 -35L6 -26L0 -17L-6 -26Z")}</g>`; pieces.length = n; return g; }).join("") +
                part("M80 15Q62 -4 55 8Q54 22 80 15Q104 -4 111 8Q111 23 80 15") + part("M75 9H86V20H75Z") +
                pale("M18 113Q12 105 15 90Q25 103 25 112ZM80 161Q84 149 101 143L104 150Q94 159 80 161");
        case 4: // Frame drum
            return part("M30 296C-5 169 3 47 75 47C151 47 154 178 126 296Z") +
                part("M36 65L118 64L100 118L113 222H42L55 124Q38 107 36 65Z M56 248H97L91 290L105 296H46L61 290Z") +
                cloth("M36 65Q38 107 55 124L51 148C32 158 6 146 6 124Q10 84 36 65M118 64Q137 79 143 123L93 116ZM47 222H108Q108 248 96 253H57Q47 246 47 222",dots(9,67,7,12,18,16,3.1)) +
                part("M36 65Q75 25 118 64Q85 110 36 65M47 113H102V125H55Z M61 49V30C61 3 89 3 89 30V51Z") +
                pale("M67 29H82L83 47L65 46Z") +
                part("M50 29Q46 9 75 8Q106 9 101 28Q76 20 50 29Z") + line(paper,"M58 28.5Q76 23 94 27.5",1.3) +
                part("M65 43Q73 33 83 43Q84 61 74 65Q63 58 65 43") +
                line(paper,"M58 141L101 92",2.3) +
                pale("M44 146Q53 135 69 135Q65 146 49 152Z") +
                part("M111 90C166 82 174 177 118 179L105 179L99 93Z") +
                part("M105 92C155 89 155 178 105 179C57 180 58 96 105 92") +
                line(paper,"M126 96L145 104L142 122L155 134L139 151L143 163L122 174",1.4);
        case 5: // Rain
            return part("M22 296V148Q22 49 79 49L99 296Z") +
                part("M22 129C50 116 60 139 57 183L53 296H22Q2 295 7 235Q10 143 22 129") +
                cloth("M35 76Q47 54 65 50L90 48C145 57 147 151 147 246Q147 296 110 296H86L78 100Q51 94 35 76",dots(32,50,6,15,21,17.5,3.2)) +
                part("M62 58Q58 9 78 9Q95 8 93 58L78 84Z") +
                pale("M69 30H84V45H68Z") +
                part("M62 24C61 4 95 4 94 24L107 27L105 34Q78 27 50 35L49 28Z") + line(paper,"M62 25.5Q78 21 94 25",1.5) +
                part("M68 43Q76 33 85 43Q85 67 77 84Q69 70 68 43") +
                part("M13 278L74 158L90 166L24 284L14 296Z") +
                pale("M16 281Q31 234 71 176L85 182Q55 245 16 281") +
                line(ink,"M17 280L77 180",1.4) +
                part("M69 178L82 152C89 137 103 144 97 158L92 156Q95 147 88 153L75 181ZM53 205L67 212L63 219L49 212Z") +
                pale("M61 170Q74 155 85 157Q80 170 64 177Z");
        case 6: { // The die
            const spots=[];
            for(let j=0;j<7;j++) for(let i=0;i<5;i++)
                spots.push([60+20*i-(j%2)*9,126+17*j+(i%3)-1,5.9-j*.79]);
            return part("M84 68L7 296H75L141 282C161 262 153 225 141 166L115 64Z") +
                part("M123 116Q137 98 143 81L149 82Q150 110 129 151Z") +
                pale("M143 82Q140 65 144 56L146 74L150 67L149 84Z") +
                part("M145 66L155 63L158 73L148 76Z") +
                pale("M152 66h2v2h-2ZM154 71h2v2h-2ZM145 76Q150 68 151 71L148 80Z") +
                cloth("M75 105L121 98L141 282Q129 296 98 296H57Z",spots) +
                part("M70 111L98 119Q74 155 55 170L47 167Z") +
                pale("M47 167L55 170Q52 182 40 190Z") +
                part("M65 26H134L116 73L124 110L106 139L70 112L84 73Z") +
                part("M91 7L97 27L98 6L102 27L105 5L107 43L94 44Z") +
                pale("M94 42L107 40L110 55H107L107 65H103V75Q99 77 96 75V51L91 46L95 47Z");
        }
        case 7: // A rolled letter
            return part("M49 234L95 234L85 285L97 296L72 289L43 296L59 285Z") +
                cloth("M34 190Q36 261 58 258L89 258Q112 248 111 193Z",dots(40,214,4,3,19,15,3)) +
                cloth("M49 54C8 59 9 140 39 152Z",dots(14,58,3,6,17,17,3.3)) +
                part("M22 220Q30 162 46 112Q23 59 51 53Q75 48 104 71L76 112Q109 164 134 197Q120 216 83 230L55 196L39 227Z") +
                part("M45 111Q64 107 81 111V115Q65 112 44 115Z M37 44Q55 32 79 40L104 53Q76 53 55 75Q52 51 37 44") +
                part("M49 43Q46 19 54 8L58 14L61 12L65 15L70 7Q80 20 80 43L56 61Z") +
                pale("M53 29L67 28Q66 49 62 57L55 55L56 45L51 43L54 40Z") +
                cloth("M104 71C172 124 130 201 78 142L84 132L75 113Q80 90 104 71",dots(77,77,5,6,21,16,3.4)) +
                part("M38 89L51 85L90 183L77 188Z") +
                pale("M39 89Q46 84 51 85L55 93Q50 91 43 97ZM58 139L72 134L75 142L61 147Z M56 151Q60 135 77 129Q80 130 80 136Q69 148 56 151");
        case 8: // Card up the sleeve
            return part("M12 296Q10 231 23 180L78 72C125 56 190 296 106 296Z") +
                part("M40 296Q41 109 77 78L106 72L120 294L106 296Z") +
                cloth("M78 72Q49 104 42 216Q24 205 23 180Q43 94 78 72M106 72Q136 108 143 179Q142 201 115 214Z M40 296V263H119L120 294L106 296Z",[[58,94,15],[37,124,15],[51,149,14],[22,172,16],[45,203,15],[130,101,16],[112,138,15],[144,159,16],[119,196,15],[40,296,15],[58,255,15],[80,296,15],[98,257,15],[118,296,15]],"double") +
                part("M60 49Q88 29 116 47L105 78L81 95Z") +
                part("M68 7Q82 13 96 12L94 57L78 54Z") +
                part("M76 42Q50 35 54 8Q65 12 67 25L63 23Q73 32 76 42") +
                pale("M78 50Q85 46 94 52L92 81H85V70L78 68L80 64Z") +
                pale("M80 136L101 130L109 160L88 165Z") +
                part("M91 136L97 141L94 148L88 143Z") +
                part("M45 150Q79 148 116 151L117 169L43 168Z") +
                pale("M44 159Q53 151 67 154Q60 164 44 165ZM115 164L119 170Q110 182 99 185Q101 173 115 164");
        case 9: // The cup
            return part("M42 232L62 282Q59 292 44 282Q46 296 58 296H102Q114 296 116 282Q100 292 98 282L118 232Z") +
                part("M42 228Q79 233 118 228L118 232Q79 237 42 232Z") +
                part("M5 146L61 45L96 43L155 145Q140 184 117 198L43 181L31 203Z") +
                cloth("M51 65Q79 80 107 62Q125 87 118 232Q83 237 42 232L44 140Q66 122 40 86Z",dots(39,80,5,10,20,17,3.2)) +
                part("M62 51Q59 15 74 13Q93 8 97 46L82 66Z") +
                part("M59 35Q60 10 87 9L99 30Q83 39 59 35") +
                pale("M69 36L84 34L88 47H84L83 62L76 63L75 51L71 49Z") +
                part("M53 127H126L119 152L49 154Z") +
                part("M5 146L41 84Q55 103 56 125Q67 123 85 125Q75 180 31 203Z") +
                pale("M84 125Q99 130 102 150L82 138Q80 130 84 125M106 160Q106 151 122 149Q129 148 127 154Z") + pale("M90 122H118Q118 138 110 144H98Q90 138 90 122ZM86 146H122L116 150H92Z") + line(paper,"M117 127Q127 126 125 132Q122 138 114 138",2.6);
        case 10: // The queen
            return part("M28 296Q28 185 51 103L105 79C113 168 155 211 140 296Z") +
                part("M28 296Q40 215 84 151Q94 244 64 296Z") +
                part("M14 121C-5 68 31 22 68 27C121 -9 170 54 138 124L86 147Z") +
                part("M27 86C9 29 98 4 107 52Q112 73 145 57Q135 88 95 83L72 54Q38 48 27 86") +
                part("M42 43Q36 20 66 20Q88 19 101 40Q69 34 67 75L37 91Q54 71 42 43") +
                part("M52 34L43 10L59 24L65 5L72 23L85 9L79 33Z") +
                pale("M56 41L71 38L75 50L71 51L72 71L64 71L63 57L59 54Z") +
                part("M34 98Q52 69 65 64Q77 72 115 75L99 160H55Z") +
                cloth("M46 77C8 81-14 161 33 178Q61 186 69 142L46 126Q37 102 46 77M115 75C160 90 173 177 117 175Q95 172 80 140L103 130Q118 100 115 75",[[34,87,8],[15,105,8],[36,117,8],[9,136,9],[27,153,8],[51,141,8],[48,169,9],[123,91,9],[141,109,8],[122,122,8],[150,139,9],[104,145,8],[129,154,9],[114,175,8]],"double") +
                part("M40 129Q68 146 107 129L104 148Q75 162 45 152Z") +
                pale("M45 131Q62 128 77 140Q66 145 45 139ZM105 138Q91 149 72 149Q80 137 104 132Z");
        }
    };
    return { art: draw(), pieces, pales };
}


/* ---------- four more: the night guard, the horse, the peacock and the swan ---------- */

const BEASTS = {
    // on night watch, the fold of the coat passes under the lamp
    guard: {
        head: [26, 1, 96],
        mid: [80, 78],   // in a heart, in the other suits
        edge: "M57 28L29 29L53 22L56 8L88 5L94 18L118 21L85 25L91 37L85 38V51L108 43L102 61Q121 82 122 119L137 143L131 190H113L126 296H14Q30 209 29 166C8 136 25 79 51 56L43 41L59 46Z",
        paint: ({ cut, ink, seam, rings }) =>
            cut("M72 26L85 25L96 37L85 51Q75 48 72 26Z") +
            seam("M43 41L74 68L108 43M51 56L74 79L102 61") +
            cut("M51 56Q82 87 61 117L76 114L81 132Q48 163 29 166L0 166V59Z") +
            rings([[47,71],[33,89],[54,92],[28,110],[44,111],[33,130],[55,131],[69,124],[29,149],[46,151]]) +
            seam("M29 166Q48 163 81 132L76 114L128 104M102 61L81 113M81 132L14 296") +
            cut("M14 296Q74 205 99 157L110 187L62 296Z") +
            rings([[91,182],[81,201],[94,201],[70,222],[84,222],[58,242],[74,242],[44,261],[63,261],[33,281],[52,281]]) +
            cut("M82 119Q97 109 116 116Q101 126 82 119Z") +
            ink("M116 116L137 143L131 190H100L94 143Z") +
            seam("M113 118L94 143L100 190H131M94 143H137") +
            cut("M116 122L128 139H103ZM101 149H130L125 183H106Z") +
            ink("M116 155Q130 180 114 180Q105 179 116 155Z")
    },
    // a horse with a long forelock, upturned plume and four locks of mane
    horse: {
        head: [10, 0, 132],
        mid: [78, 92],   // in a heart, in the other suits
        edge: "M58 50L53 23Q64 32 68 41L76 38C81 12 102 0 130 8Q99 12 84 40Q121 49 138 87L120 76Q140 102 144 131L126 114Q144 150 141 177L125 157Q135 194 123 224L112 203L106 243L126 254L119 262Q120 281 143 296H20Q39 281 40 262L33 254L51 243C38 197 100 155 75 97Q69 104 56 101L41 124L30 126L18 115L20 102Q45 75 58 50Z",
        paint: ({ cut, ink, seam, rings }) =>
            cut("M12 98L58 50L68 41Q68 66 26 108L16 113Z") +
            seam("M76 38L84 40M56 101Q44 93 47 82") +
            cut("M84 40C123 87 122 172 70 243H43V132L75 97Q92 58 68 41L76 38Z") +
            rings([[87,64],[95,84],[86,101],[102,112],[91,128],[102,145],[85,149],[94,165],[77,168],[85,184],[68,190],[75,204],[57,210],[64,226],[56,236]]) +
            seam("M120 76Q104 56 84 40M126 114Q114 85 94 58M125 157Q121 116 103 85M112 203Q120 166 108 122M51 243H106M40 262H119") +
            cut("M33 254H126L119 262H40Z")
    },
    // a peacock at rest, the closed train falls past the toes
    peacock: {
        head: [20, 0, 91],
        mid: [70, 72],   // in a heart, in the other suits
        edge: "M23 51L48 41Q53 33 66 34L52 8Q62 14 70 32L71 4Q76 16 74 32L94 6Q89 24 78 35C102 55 56 96 96 118C140 141 126 222 141 297Q97 275 77 208L53 276L65 293L43 287L18 296L43 276L58 202C-18 153 101 82 54 56Z",
        paint: ({ cut, ink, seam, capsules }) =>
            cut("M48 41Q69 38 78 46Q55 47 54 56L46 55Z") +
            cut("M54 56C118 85 13 140 65 181L58 202L7 183V65Z") +
            cut("M96 118C62 121 56 164 77 208Q104 270 141 297Q149 148 96 118Z") +
            capsules([[94,133],[111,145],[83,153],[99,166],[119,167],[86,178],[100,199],[110,187],[122,199],[115,223],[104,235],[125,242],[113,251],[130,269]]) +
            ink("M96 118C73 130 60 163 110 224L77 208Q35 180 55 147Q68 121 96 118Z") +
            seam("M96 118C62 118 31 181 77 208L110 224M58 202L77 208M43 276H53") +
            cut("M63 205L70 206L49 276Z")
    },
    // a swan, three pinions turn against the curve of the neck
    swan: {
        head: [39, 0, 106],
        mid: [78, 81],   // in a heart, in the other suits
        edge: "M142 33L111 27C75 5 49 64 110 127C162 181 135 268 51 296L66 257Q22 226 14 118L42 159L23 90L61 140L43 83L82 126L63 84L24 70L44 70L22 54L58 72C42 15 83 -8 113 19Z",
        paint: ({ cut, ink, seam, rings }) =>
            cut("M113 19C69 4 41 57 99 132Q150 200 66 257L51 296C135 268 162 181 110 127C49 64 75 5 111 27Z") +
            ink("M22 54L58 72L76 66L80 75L63 84L24 70L44 70Z") +
            seam("M58 72L76 66M63 84L80 75") +
            cut("M43 83L82 126Q135 206 66 257Q86 213 61 140Z") +
            cut("M42 159Q72 201 66 257Q67 204 42 159Z") +
            rings([[67,121],[80,141],[75,158],[92,162],[85,181],[97,195],[83,206],[87,222],[124,189],[122,209],[114,229],[114,245],[96,252],[85,270]])
    }
};

function beast(name, ink, paper, uid) {
    const { edge, paint } = BEASTS[name];
    const shape = (fill) => (d) => `<path fill="${fill}" d="${d}"/>`;
    const seam = (d) => `<path fill="none" stroke="${paper}" stroke-width="2.2" d="${d}"/>`;
    const marks = (d, turn) => (points) => points.map(([x, y], i) =>
        `<path transform="translate(${x} ${y}) rotate(${turn(i)})" stroke="${ink}" stroke-width="1.2" fill="none" d="${d}"/>`).join("");
    const tools = {
        ink: shape(ink), cut: shape(paper), seam,
        rings: marks("M1-3.2C-2.1-4.4-4.8-.7-2.9 1.9S3.2 3.4 3.4.2Q3.5-2.3 1.5-3", (i) => i * 47),
        capsules: marks("M.4-8C-3.2-9-3.3 7.6-.4 8S3.4-6.9 1-7.7", () => -7),
    };
    return `<defs><clipPath id="${uid}edge"><path d="${edge}"/></clipPath></defs>` +
        `<g clip-path="url(#${uid}edge)" stroke-linejoin="miter">${tools.ink(edge)}${paint(tools)}</g>`;
}


/* ---------- what the rest of the guestbook asks for ---------- */

// the drawing itself. uid keeps its clip paths apart from every other copy on the page
export function figure(c, ink, paper, uid) {
    const who = seat(c);
    return who in BEASTS ? beast(who, ink, paper, uid) : court(who, ink, paper, uid).art;
}

// the shapes an outline is drawn round: all of the figure, or only its cream pieces
const shapes = {};
function shapesOf(who) {
    if (shapes[who]) return shapes[who];
    if (who in BEASTS) return shapes[who] = { all: BEASTS[who].edge, pale: BEASTS[who].edge };
    const { pieces, pales } = court(who, "#000", "#fff", "");
    return shapes[who] = { all: pieces.join(""), pale: pales.join("") || "M0 0" };
}
export const silhouette = (c) => shapesOf(seat(c)).all;
export const paleParts = (c) => shapesOf(seat(c)).pale;

// the part of the sheet that shows the head and shoulders
export function faceBox(c) {
    const who = seat(c);
    if (!(who in BEASTS)) return COURT[who].face;
    const [x, y, w] = BEASTS[who].head;
    return `${x} ${y} ${w} ${w * 76 / 84}`;
}

// where a figure stands in its 100 × 100 suit, and how big
export function inSuit(c) {
    const who = seat(c), suit = c % 4;
    if (who in BEASTS) {
        const k = [.42, .41, .395, .38][suit], { mid } = BEASTS[who];
        const top = suit === 0 ? -13 : who === "horse" && suit === 3 ? -5 : -3;
        return `translate(${50 - (suit === 0 ? mid[0] : mid[1]) * k} ${top}) scale(${k})`;
    }
    const [k, top] = [[.43, -12.5], [.415, -1], [.4, -1.5], [.385, -2]][suit];
    return `translate(${50 - COURT[who].mid * k} ${top - COURT[who].top * k}) scale(${k})`;
}
