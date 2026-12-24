// How Shumokh's page looks. Every word that came from a visitor goes through esc().
const esc = (text) => String(text).replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`)

// The code after a suit on the page (FE0E) keeps phones from drawing it as an emoji.
const SUITS = ['♥', '♠', '♣', '♦']
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Q', 'K']
const TABS = { waiting: 'New', live: 'On the page', hidden: 'Hidden', deleted: 'Bin' }
const EMPTY = {
  waiting: 'No new notes.',
  live: 'No notes on the page yet.',
  hidden: 'Nothing is hidden.',
  deleted: 'The bin is empty.',
}
const MOVES = {
  waiting: [['live', 'Approve'], ['hidden', 'Hide'], ['deleted', 'Delete']],
  live: [['hidden', 'Hide'], ['deleted', 'Delete']],
  hidden: [['live', 'Show'], ['deleted', 'Delete']],
  deleted: [['waiting', 'Put back in New']],
}
const DONE = { waiting: 'Back in New', live: 'On the page now', hidden: 'Hidden', deleted: 'In the bin' }
const MODES = {
  review: ['Ask me first', 'New notes wait here until you approve them.'],
  live: ['Show right away', 'New notes go on the page as soon as they are sent.'],
  closed: ['Closed', 'People can read the notes but can’t write new ones.'],
}

const when = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const frame = (title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Odibee+Sans&family=SN+Pro:wght@400;600&display=swap">
<link rel="stylesheet" href="/admin/style.css">
</head>
<body>
${body}
</body>
</html>`

export const messagePage = (text) => frame('Guestbook', `<main class="door"><h1>Guestbook</h1><p>${esc(text)}</p><a class="button main" href="/admin">Back</a></main>`)

export const signInPage = (password, problem = '') =>
  frame(
    'Guestbook: sign in',
    `<main class="door"><h1>Guestbook</h1>${
      password
        ? `<form method="post" action="/admin/in">
<input type="text" name="username" value="shumokh" autocomplete="username" hidden>
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" required${problem ? ' aria-describedby="problem" aria-invalid="true"' : ''}>
${problem ? `<p class="problem" id="problem" role="alert">${esc(problem)}</p>` : ''}
<button class="main">Sign in</button></form>`
        : '<a class="button main" href="/admin/in">Sign in with GitHub</a>'
    }</main>`
  )

const moveForm = (note, tab, buttons, undo = false) => `<form method="post" action="/admin/move">
<input type="hidden" name="id" value="${esc(note.id)}"><input type="hidden" name="tab" value="${tab}">${undo ? '<input type="hidden" name="undo" value="1">' : ''}
${buttons.map(([to, label], i) => `<button name="to" value="${to}"${i === 0 && !undo && to === 'live' ? ' class="main"' : ''}>${label}</button>`).join('')}</form>`

function card(note, tab) {
  const suit = note.c % 4
  return `<li>
<div class="top"><span class="who${suit === 0 || suit === 3 ? ' red' : ''}">${RANKS[note.c >> 2]}${SUITS[suit]}&#xFE0E;</span>
<bdi class="name${note.n ? '' : ' none'}">${note.n ? esc(note.n) : 'no name'}</bdi>
<time datetime="${esc(note.at)}">${when.format(new Date(note.at))}</time></div>
<p dir="auto">${esc(note.t)}</p>
${note.trap ? '<p class="trap">Caught by the bot trap</p>' : ''}
${moveForm(note, tab, MOVES[note.status])}
</li>`
}

export const adminPage = ({ tab, notes, next, totals, mode, undo }) =>
  frame(
    totals.waiting ? `(${totals.waiting}) Guestbook` : 'Guestbook',
    `<header><h1>Guestbook</h1><form method="post" action="/admin/out"><button class="quiet">Sign out</button></form></header>
<main>
<form class="mode" method="post" action="/admin/mode"><input type="hidden" name="tab" value="${tab}">
<fieldset><legend>New notes</legend>
<div class="switch">${Object.entries(MODES).map(([name, [label]]) => `<button name="mode" value="${name}" aria-pressed="${name === mode}">${label}</button>`).join('')}</div>
<p>${MODES[mode][1]}</p></fieldset></form>
<nav aria-label="Notes">${Object.entries(TABS).map(([name, label]) => `<a href="/admin?tab=${name}"${name === tab ? ' aria-current="page"' : ''}>${label} <b>${totals[name]}</b></a>`).join('')}</nav>
${
  undo
    ? `<div class="done" role="status"><span><b>${DONE[undo.note.status]}</b> <bdi>${esc(undo.note.n || 'no name')}</bdi></span>${moveForm(undo.note, tab, [[undo.was, 'Undo']], true)}</div>`
    : ''
}
${tab === 'deleted' && notes.length ? '<p class="hint">Notes stay here for 30 days, then they are gone for good.</p>' : ''}
${notes.length ? `<ul>${notes.map((note) => card(note, tab)).join('')}</ul>` : `<p class="empty">${EMPTY[tab]}</p>`}
${next ? `<a class="button" href="/admin?tab=${tab}&amp;before=${next}">Older notes</a>` : ''}
</main>`
  )

export const STYLE = `
:root { --cream: #f9f4eb; --cream-2: #ece5da; --dark: #161412; --soft: #5b534d; --wine: #662020; --line: rgba(22, 20, 18, .16); }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: var(--cream); color: var(--dark); font: 400 1rem/1.5 "SN Pro", system-ui, sans-serif; padding: 20px 16px 64px; }
header, main { max-width: 620px; margin-inline: auto; }
header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
h1 { font: 400 2.5rem/1 "Odibee Sans", sans-serif; color: var(--wine); }
button, .button { font: 600 1rem/1.2 "SN Pro", system-ui, sans-serif; color: var(--dark); background: none; border: 1px solid var(--line); border-radius: 10px;
  min-height: 46px; padding: 0 18px; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; cursor: pointer; }
button:hover, .button:hover { background: var(--cream-2); }
button:active, .button:active { transform: translateY(1px); }
.main, .main:hover { background: var(--wine); border-color: var(--wine); color: var(--cream); }
.main:hover { background: #531a1a; }
.quiet { border: 0; padding: 0 8px; margin-right: -8px; color: var(--soft); }
:focus-visible { outline: 3px solid var(--wine); outline-offset: 2px; }

fieldset { border: 0; }
legend { font-weight: 600; margin-bottom: 8px; }
.switch { display: grid; grid-template-columns: 1fr 1.15fr .75fr; background: var(--cream-2); border-radius: 10px; padding: 4px; }
.switch button { border: 0; border-radius: 7px; padding: 0 4px; font-size: .9375rem; color: var(--soft); }
.switch [aria-pressed="true"] { background: var(--dark); color: var(--cream); }
.mode p, .hint { color: var(--soft); font-size: .9375rem; margin-top: 8px; }

nav { display: flex; gap: 20px; margin: 28px 0 0; border-bottom: 1px solid var(--line); overflow-x: auto; }
nav a { color: var(--soft); text-decoration: none; white-space: nowrap; min-height: 46px; display: flex; align-items: center; gap: 5px; border-bottom: 3px solid transparent; }
nav a b { font-weight: 600; font-variant-numeric: tabular-nums; }
nav a:focus-visible { outline-offset: -3px; }
nav [aria-current] { color: var(--wine); border-color: var(--wine); font-weight: 600; }

.done { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--dark); color: var(--cream); border-radius: 10px; padding: 6px 6px 6px 16px; margin-top: 16px; }
.done span { min-width: 0; overflow-wrap: anywhere; }
.done button { color: var(--cream); border-color: rgba(249, 244, 235, .4); }
.done button:hover { background: rgba(249, 244, 235, .14); }
.done :focus-visible { outline-color: var(--cream); }

ul { list-style: none; }
li { padding: 20px 0; border-bottom: 1px solid var(--line); }
.top { display: flex; align-items: baseline; gap: 10px; }
.who { font: 400 1.5rem/1 "Odibee Sans", sans-serif; white-space: nowrap; }
.red, .problem { color: var(--wine); }
.name { font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
.none { font-weight: 400; color: var(--soft); }
time { margin-left: auto; color: var(--soft); font-size: .875rem; white-space: nowrap; }
li p { font-size: 1.125rem; margin: 8px 0 14px; overflow-wrap: anywhere; }
li .trap { font-size: .9375rem; color: var(--soft); margin-top: -8px; }
li form { display: flex; flex-wrap: wrap; gap: 8px; }
.empty { color: var(--soft); padding: 40px 0; }
main > .button { margin-top: 20px; }

.door { min-height: 80dvh; max-width: 320px; display: flex; flex-direction: column; justify-content: center; gap: 20px; }
.door form { display: grid; gap: 10px; }
.door input:not([hidden]) { font: inherit; min-height: 46px; padding: 0 14px; border: 1px solid var(--soft); border-radius: 10px; background: #fffdf9; color: var(--dark); width: 100%; }
[hidden] { display: none !important; }
`
