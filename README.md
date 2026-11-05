# Kracmer Swap

A word game with letter tiles, for one player against one to three computer opponents.

You do not build one word from beginning to end. You look at what is already on the table
and work out where your letters could go: **MATE** becomes **MATES**, **CARD** becomes
**CORD**. The words on the table are shared — anyone may rework any of them by swapping,
adding or taking out a letter, as long as a real word comes out of it. At least three of
the letters that were in a word when your turn began have to stay. The first player to get
rid of every tile wins.

## Play it

Open `index.html` in a browser. That is all — straight from a folder works, and so does any
static host, GitHub Pages included. There is no build step, no server code, no package to
install and no network request of any kind.

Phone, tablet and computer are all supported: drag with a finger or the mouse, or tap the
tile and then tap where it goes. Held upright, a phone turns the whole game ninety degrees
so that eight tiles fit side by side.

The full rules are in [`rules.html`](rules.html), and the game's own Help window covers the
basics.

## What is in here

| File | What it is |
| --- | --- |
| `index.html` | the game page |
| `game.js` | the rules: turns, the rule of three, discarding, validating words |
| `ai.js` | the computer players |
| `draw.js` | everything on screen |
| `tiles.js` | the 176 tiles and how many there are of each letter |
| `icons.js` | the player figures and the difficulty dial |
| `texts.js` | **every word the player ever sees** |
| `ui.js` | windows, buttons, the phone layout |
| `style.css` | the whole appearance |
| `rules.html` | the rules and how to play |
| `check.html`, `check.js`, `check.css` | **Word Check** — look a word up and keep your own list |
| `personal-dictionary.js` | the player's own allowed and banned words |
| `dictionary/` | `words.js` (the word lists) and `definitions.js` (the explanations) |

## The dictionary

7 810 words of 3 to 6 letters, every one with an explanation.

It was not scraped from a word-game list. Three sources were crossed:
[WordNet](https://wordnet.princeton.edu/) for the words and their explanations,
[LemmInflect](https://github.com/bjascob/LemmInflect) for plurals and verb forms, and
[wordfreq](https://github.com/rspeer/wordfreq) to throw out anything an ordinary person
would not know. Offensive words, slurs, drugs, diseases, names and technical vocabulary
were taken out; the 250 or so everyday words WordNet does not carry at all (`the`, `and`,
`you`, `with`) were written in by hand.

A derived form shares the explanation of the word it comes from and says so:
`tiles → Plural of tile: a flat thin rectangular slab…`

The word lists (`words.js`, 55 kB) load when the game starts, because every move is checked
against them. The explanations (`definitions.js`, 534 kB) are not — they are pulled in the
first time a player asks what a word means, so the game opens instantly on a slow connection.

Both are JavaScript files rather than `.txt` and `.json` on purpose. A browser refuses to
`fetch()` a file when the page itself was opened from a folder, so data files would have
forced everyone to run a web server; a `<script>` tag has no such problem. The contents are
still plain readable data.

## The tiles

176 tiles, matching the physical board game. How many of each letter was worked out from
this dictionary and then met halfway with the letter counts in English Scrabble. One number
was set by hand: **S has 10 tiles** rather than the 14 the dictionary suggests, because with
plenty of S every turn would just be “add an S”.

Out of 20 000 random hands of eight tiles, **98.8 % can make a word**, and 42 % can make a
six-letter one.

## Notes for anyone reading the code

- **The code, its names and its comments are in Czech.** This is a translation of the
  author's original game, and the logic is kept word for word identical to the Czech version
  so that fixes can be carried across. Everything the player sees is in `texts.js`, so the
  game can be translated again without touching a line of logic.
- Plain ES5/ES6 JavaScript, no framework, no dependencies, no bundler.
- No cookies, no analytics, no accounts, no tracking. The only things stored are your
  settings and your own word list, in `localStorage` on your own device.

## Credits

Written by Vladimír Kráčmer. The Czech original, called *Doplň slovo*, lives together with a
dozen other games at [naseherna.cz](https://naseherna.cz).

The dictionary is built from WordNet (Princeton University,
[WordNet licence](https://wordnet.princeton.edu/license-and-commercial-use)).

## License

See [`LICENSE`](LICENSE), and [`LICENCE-CS.md`](LICENCE-CS.md) for a Czech translation. In
short: **free, including on a website you run as a business**, as long as the people who play
it do not pay anything to reach it — advertising on the page is fine. You may change the code
and publish your version. Two conditions: the name *Kracmer Swap* and a visible link to
naseherna.cz stay in the running game, and a changed version says plainly that it is changed.

**Ask first** if players would pay in any way, or if the game would go into something that is
sold. Get in touch through [naseherna.cz](https://naseherna.cz).

This is not an open source license in the OSI sense, because it does not allow every
commercial use.
