/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

/* =======================================================================
   EVERY WORD THE PLAYER EVER SEES

   To translate the game into another language, change this file and the
   texts in index.html and rules.html. Nothing else needs touching — the
   game logic never contains a word of its own.

   VŠECHNY TEXTY PRO HRÁČE. Zbytek kódu žádný text neobsahuje, takže
   překlad do dalšího jazyka znamená přepsat jen tenhle soubor a texty
   v index.html a rules.html.
   ======================================================================= */

const TEXT = {

  /* --- jména a obtížnost ------------------------------------------- */
  ja: 'You',
  barvy:      { cervena: 'Red',  zelena: 'Green',  zluta: 'Yellow', modra: 'Blue' },
  pocitac:    n => 'Computer ' + n,
  // klíče jsou české, protože stejné drží i logika hry (viz game.js)
  obtiznosti: { 'Lehké': 'Easy', 'Střední': 'Medium', 'Těžké': 'Hard' },

  /* --- načítání slovníku -------------------------------------------- */
  slovnikPrazdny:  'The dictionary loaded empty. Check that the folder "dictionary" sits next to index.html and still contains words.js.',
  slovnikChyba:    'The dictionary could not be loaded. Check that the folder "dictionary" sits next to index.html and contains words.js and definitions.js.',
  vykladyNactou:   'Loading the meanings…',
  slovnikNenacten: 'The dictionary did not load, so the game cannot start.',

  /* --- hlas --------------------------------------------------------- */
  hlasTvujTah: 'Your turn',
  hlasNaTahu:  barva => barva + ' is playing',
  hlasKonec:   'The game is over',
  hlasMisto:   (barva, misto) => barva + ', place ' + misto,

  /* --- hlášky během tahu -------------------------------------------- */
  slovoDelka:        'A word must have 3 to 6 letters.',
  slovoNeplatne:     s => '"' + s + '" is not a valid word.',
  musisZahodit:      'You still have to discard one tile — drag it into the basket beside your hand.',
  slovoMax6:         'A word can have at most 6 letters.',
  nejdeVratitDoRuky: 'This tile cannot go back to your hand — it was already in the word when your turn began.',
  kosJenJedna:       'Only one tile fits in the basket at a time. Put this one back in your hand first (drag it there), or finish your turn.',
  praveVyrazeno:     'You have just taken this letter out of this word — putting the same letter back changes nothing. Try another one, or bring the original tile back.',
  slovoMin3Odebrat:  'A word must have at least 3 letters, so nothing can be taken out of this one now.',
  zustatTri:         'At least 3 of the word’s original letters (from the start of this turn) have to stay — this one can no longer be taken out.',
  slovoMin3:         'A word must have at least 3 letters.',
  jenTriPridat:      'This word has only 3 letters, which is the minimum, so nothing in it can be swapped — only added.',
  zustatTriVymena:   'At least 3 of the word’s original letters (from the start of this turn) have to stay — this one can no longer be swapped.',
  stejnePismeno:     'That letter is already there — swapping it for the same letter changes nothing. Try another one.',
  nejdeZahodit:      'A letter from your hand cannot be discarded here. Either use it in a word, or drag it into the basket beside your hand (one per turn).',
  slovoBezeZmeny:    jmeno => 'The word belonging to ' + jmeno + ' has not actually changed — you only swapped a letter for the same letter. That is not allowed: put it back (drag it out of the holding area) or change the word for real.',
  slovoSpatnaDelka:  jmeno => 'The word belonging to ' + jmeno + ' is not a valid length (it must have 3 to 6 letters).',
  slovoNeplatneU:    (slovo, jmeno) => '"' + slovo + '" (in the word belonging to ' + jmeno + ') is not a valid word.',
  vyrazenoZTahu:     n => n + ' tiles from this turn',
  bezeZmeny:         'no change',

  /* --- potvrzovací okna --------------------------------------------- */
  vymenitRukuOtazka: 'Do you really want to swap your whole hand for a new set of tiles? That ends your turn.',
  vymenitRukuAno:    'Yes, swap',
  zaraditOtazka:     slovo => 'Add the word “' + slovo + '” to the allowed words?',
  zaraditAno:        'Yes, add it',
  vratitTahOtazka:   'Do you really want to put every word back the way it was?',
  vratitTahAno:      'Yes, undo my turn',
  novaHraOtazka:     'Do you really want to abandon this game and start a new one?',
  novaHraAno:        'Yes, new game',

  /* --- okno s významem slova ---------------------------------------- */
  hledamVyznam:        'Looking up the meaning…',
  zdrojSlovnik:        'From our dictionary.',
  vlastniBezVysvetleni:'This is your own word and has no explanation yet. Add one with the button below.',
  vyznamNeznamy:       'We do not have a meaning for this word.',
  vykladyNedostupne:   'The meanings could not be loaded. Check your connection and try again.',
  wiktionary:          'Wiktionary',
  upravitVysvetleni:   'Edit explanation',
  pridatVysvetleni:    'Add explanation',
  vyradit:             'Remove',
  zarazenoMeziZakazana:'The word is now on your banned list. It will not be accepted from now on.',
  tvojeVysvetleni:     'Your own explanation.',

  /* --- vlastní vysvětlení slova (personal-dictionary.js) ------------- */
  vysvetleniNadpis: slovo => 'Explanation of “' + slovo + '”',
  vysvetleniPopis:  'Optional. It will be shown instead of the dictionary meaning when you tap this word.',
  vysvetleniVyzva:  'What the word means…',
  zrusit:           'Cancel',

  /* --- deska a ruka -------------------------------------------------- */
  zahozeno:         'Discarded: ',
  premysli:         jmeno => jmeno + ' is thinking…',
  klikejNaPismena:  '(tap the letters in your hand)',
  klikniProOdebrani:'Tap to take it out',
  prazdne:          '(empty)',
  uznatSlovo:       'Accept this word as valid (it is saved to your own list)',
  docasneVyrazeno:  'Taken out for now — drag it back into the word, or leave it here (it is lost when you confirm the turn)',
  vratitSlovo:      'Put this word back the way it was at the start of your turn',
  vymazatStavbu:    'Clear the letters and start again',
  docasneOdhozeno:  'Discarded for now — drag it back to your hand, or finish the turn',
  vymenitRuku:      'Swap your whole hand for a new set of tiles',
  vratitTah:        'Undo the whole turn',
  umistit:          'Place',
  potvrdit:         'Confirm',
  hraSkoncila:      'The game is over.',
  ukazatVysledky:   'Show the results',
  vyprazdneno:      'all gone',
  zbylo:            n => n + ' left',

  /* --- stupně vítězů a závěr ---------------------------------------- */
  medaile: ['Gold', 'Silver', 'Bronze', 'Wooden spoon'],
  vyhralJsi:     'You won!',
  konecHry:      'Game over',
  shrnutiVyhra:  'You got rid of your tiles first.',
  shrnutiProhra: (vitez, misto) => '<b>' + vitez + '</b> got rid of their tiles first. You came <b>' + misto + '.</b>',

  /* --- ostatní ------------------------------------------------------- */
  verze: 'Version ',
};
