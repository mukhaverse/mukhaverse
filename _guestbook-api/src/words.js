// Words a note or a name can't have. Edit freely, with a comma after each one,
// then run `npm test` and `npm run deploy`.
//
//   word        only that whole word ("ass" never catches "class")
//   word*       that word and anything that starts with it
//   two words   that phrase
//
// Capitals, accents, Arabic vowel marks, أ/إ/آ, ة/ه, ى/ي, stretched letters (fuuuck),
// spaces or dots between letters (f u c k) and swaps like sh1t are handled already.
// It is meant to be small: a note that slips through can still be hidden.

export const ENGLISH = `
  fuck*, motherfuck*, fck, fcking, fuk, stfu,
  shit, shits, shitty, bullshit,
  bitch*, cunt*, whore*, slut*, bastard*,
  ass, asshole*, arsehole*, dick, dickhead*, cock, pussy, penis, vagina,
  nigger*, nigga*, faggot*, fag, retard*,
  porn*, sex, sexy, nude, nudes, onlyfans, rape, rapist,
  kys, kill yourself,
  viagra, casino
`

export const ARABIC = `
  كس, كسمك, كسم, كسختك, كس امك,
  طيز*, شرموط*, قحبه*, قحاب, منيوك*, متناك*, انيك*, ينيك*,
  زب, زبي, خول, عرص, معرص, ديوث, عاهره, عاهرات, لوطي, خنيث,
  سكس*, اباحي*, كلزق, كل زق,
  ابن الكلب, ابن كلب, بنت الكلب, ابن الحرام,
  يلعن ابوك, يلعن امك
`

// Signs, caught wherever they appear.
export const SIGNS = ['🖕']

// These look like links but aren't, so they are allowed.
export const NOT_LINKS = ['asp.net', 'ado.net', 'vb.net', 'socket.io', 'shumokh.dev']
