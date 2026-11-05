/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

/* --- WORD CHECK ---
   Zadání slova destičkami, ověření proti slovníku hry a osobní slovník
   hráče (povolená a zakázaná slova navíc), uložený jen v tomto prohlížeči.

   Proti české verzi: slovník se nebere z api/slovnik.php, ale ze stejných
   souborů, ze kterých ho bere hra. Klávesnice je anglická, takže odpadá
   spřežka CH i všechna diakritika, a nejkratší slovo má 3 písmena. */

const VERZE = 'Version 1.0 (5 Nov 2026)';
const MIN_DELKA = 3;
const MAX_DELKA = 6;

const $ = id => document.getElementById(id);

/* --- texty pro hráče (texty hry jsou v texts.js) --- */
const T = {
    mluvit:            'Speak',
    mluvitNedostupne:  'Speak (not available)',
    poslouchám:        'Listening…',
    overit:            'Check the word',
    overuji:           'Checking…',
    kratkeSlovo:       'A word must have at least ' + MIN_DELKA + ' letters.',
    platne:            s => 'The word “' + s + '” is valid',
    neplatne:          s => 'The word “' + s + '” is not valid',
    neniVeSlovniku:    'The word is not in our dictionary.',
    vyznamNeznamy:     'We do not have a meaning for this word.',
    zakazanoTebou:     'You have this word on your own banned list. The dictionary may say otherwise.',
    povolenoTebou:     'You have this word on your own list of extra allowed words.',
    chybaSlovniku:     'The dictionary could not be loaded. Check that the folder “dictionary” sits next to this page and contains words.js and definitions.js.',
    pridatVysvetleni:  'Add explanation',
    upravitVysvetleni: 'Edit explanation',
    mikrofonNic:       ['Nothing came through the microphone.', 'Check that this page is allowed to use the microphone.'],
    mikrofonChyba:     'Speaking did not work.',
    mikrofonNestartuje:['Voice input could not be started.', 'Try again, or type the word instead.'],
    mikrofonTexty: {
        'not-allowed':         'This page is not allowed to use the microphone. Allow it in your browser settings.',
        'service-not-allowed': 'The microphone is blocked for this page.',
        'audio-capture':       'There is no microphone on this device.',
        'network':             'Speech recognition needs an internet connection.',
        'no-speech':           'I did not hear anything, try again.',
        'aborted':             null
    },
    seznamNacten:      ['The list has been loaded.', 'It was merged with what this device already had.'],
    seznamChyba:       ['The file could not be read.', 'It is not a saved personal word list.'],
    nicNeodpovida:     'Nothing matches your search.',
    zatimPrazdne:      'Empty so far.',
    odebratZeSeznamu:  'Remove from the list',
    odebratSlovo:      s => 'Remove ' + s + ' from the list',
};

const IKONY = {
    ano:    '<svg class="ico" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    ne:     '<svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    pozor:  '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16.5h.01"/></svg>',
    smazat: '<svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* Anglická klávesnice: obyčejné QWERTY, 10 sloupců na řádek.
   Prázdný řetězec = neviditelná mezera kvůli odsazení řádku. */
const KLAVESY_RADY = [
    ['Q','W','E','R','T','Y','U','I','O','P'],
    ['','A','S','D','F','G','H','J','K','L'],
    ['','','Z','X','C','V','B','N','M','']
];
const POVOLENA_PISMENA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

let pismena = [];
let posledniSlovo = null;
let posledniVyklad = null;

/* ============================================================
   1. SLOVNÍK (stejné soubory, ze kterých čte hra)
   ============================================================ */
/* Stejně jako hra: data se berou ze souborů .js připojených značkou
   <script>, ne přes fetch(). Fetch() prohlížeč odmítne, když je stránka
   otevřená přímo ze složky (file://). Takhle stránka funguje i bez
   serveru. (5. 11. 2026) */
let slovnikSety = null;
let vykladySlib = null;

function nactiSlovnik() {
    if (slovnikSety) return Promise.resolve(slovnikSety);
    if (!window.SLOVNIK_DATA) return Promise.reject(new Error('dictionary/words.js se nenačetl'));
    slovnikSety = {};
    [3, 4, 5, 6].forEach(d => {
        slovnikSety[d] = new Set(String(window.SLOVNIK_DATA[d] || '').split('\n')
            .map(r => r.trim().toUpperCase()).filter(r => r.length === d));
    });
    return Promise.resolve(slovnikSety);
}

// Výklady (534 kB) se dotáhnou až při prvním platném slově.
function nactiVyklady() {
    if (window.VYKLADY_DATA) return Promise.resolve(window.VYKLADY_DATA);
    if (!vykladySlib) {
        vykladySlib = new Promise((hotovo, chyba) => {
            const s = document.createElement('script');
            s.src = 'dictionary/definitions.js';
            s.onload = () => {
                if (window.VYKLADY_DATA) hotovo(window.VYKLADY_DATA);
                else chyba(new Error('definitions.js se načetl, ale nic nenastavil'));
            };
            s.onerror = () => { vykladySlib = null; s.remove(); chyba(new Error('definitions.js se nepodařilo načíst')); };
            document.head.appendChild(s);
        });
    }
    return vykladySlib;
}

/* ============================================================
   2. ZADÁVÁNÍ SLOVA
   ============================================================ */
function vykresliDesticky() {
    const plocha = $('destickova-plocha');
    plocha.classList.toggle('prazdna', pismena.length === 0);
    plocha.innerHTML = pismena.map(p => `<div class="desticka">${p}</div>`).join('');
    skryjVysledek();
}

function prepocitejVelikosti() {
    const plocha = $('destickova-plocha');
    const sirka = plocha.clientWidth - 12;
    if (sirka > 0) plocha.style.setProperty('--p', Math.min(60, Math.floor(sirka / 6.4)) + 'px');
    const kl = $('klavesnice');
    if (kl.clientWidth > 0) kl.style.setProperty('--p', Math.floor(kl.clientWidth / 10) + 'px');
}

function pridejPismeno(p) {
    if (pismena.length >= MAX_DELKA) return;
    pismena.push(p);
    vykresliDesticky();
}
function smazPismeno() { pismena.pop(); vykresliDesticky(); }
function smazVse() { pismena = []; vykresliDesticky(); }

KLAVESY_RADY.forEach(rada => rada.forEach(znak => {
    const k = document.createElement('div');
    if (znak === '') {
        k.className = 'klavesa prazdna';
    } else {
        k.className = 'klavesa';
        k.textContent = znak;
        k.addEventListener('click', () => pridejPismeno(znak));
    }
    $('klavesnice').appendChild(k);
}));

$('btn-smazat-vse').addEventListener('click', smazVse);
$('btn-zpet').addEventListener('click', smazPismeno);
$('btn-overit').addEventListener('click', () => overit());

// fyzická klávesnice
document.addEventListener('keydown', e => {
    const cil = e.target;
    if (cil && (cil.tagName === 'TEXTAREA' || cil.tagName === 'INPUT' || cil.isContentEditable)) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if ($('napoveda-overlay').classList.contains('otevrene')) return;

    if (e.key === 'Backspace') { smazPismeno(); e.preventDefault(); return; }
    if (e.key === 'Enter') { overit(); e.preventDefault(); return; }

    const p = e.key.length === 1 ? e.key.toUpperCase() : '';
    if (!POVOLENA_PISMENA.includes(p)) return;
    e.preventDefault();
    pridejPismeno(p);
});

window.addEventListener('resize', prepocitejVelikosti);

/* ============================================================
   3. HLASOVÉ ZADÁVÁNÍ (Chrome, Edge; jinde je tlačítko neaktivní)
   ============================================================ */
const RozpoznaniReci = window.SpeechRecognition || window.webkitSpeechRecognition;
(function () {
    const tl = $('btn-mikrofon');
    const popisek = tl.querySelector('span');
    if (!RozpoznaniReci) { tl.disabled = true; popisek.textContent = T.mluvitNedostupne; return; }

    let rozpoznavac = null, posloucham = false, mamVysledek = false;
    const hotovo = () => { posloucham = false; tl.classList.remove('aktivni-mikrofon'); popisek.textContent = T.mluvit; };

    function vytvor() {
        const r = new RozpoznaniReci();
        r.lang = 'en-US'; r.interimResults = false; r.maxAlternatives = 1;
        r.addEventListener('result', e => {
            mamVysledek = true;
            const jenPismena = e.results[0][0].transcript.toUpperCase().replace(/[^A-Z]/g, '');
            pismena = jenPismena.slice(0, MAX_DELKA).split('');
            vykresliDesticky();
        });
        r.addEventListener('end', () => {
            hotovo();
            if (!mamVysledek) ukazZpravu('pozor', T.mikrofonNic[0], T.mikrofonNic[1]);
        });
        r.addEventListener('error', e => {
            mamVysledek = true; hotovo();
            const t = Object.prototype.hasOwnProperty.call(T.mikrofonTexty, e.error)
                ? T.mikrofonTexty[e.error]
                : 'Voice input failed (' + e.error + ').';
            if (t) ukazZpravu('pozor', T.mikrofonChyba, t);
        });
        return r;
    }

    tl.addEventListener('click', () => {
        if (posloucham) { if (rozpoznavac) rozpoznavac.stop(); hotovo(); return; }
        posloucham = true; mamVysledek = false;
        tl.classList.add('aktivni-mikrofon'); popisek.textContent = T.poslouchám;
        try {
            if (!rozpoznavac) rozpoznavac = vytvor();
            rozpoznavac.start();
        } catch (chyba) {
            hotovo();
            ukazZpravu('pozor', T.mikrofonNestartuje[0], T.mikrofonNestartuje[1]);
        }
    });
})();

/* ============================================================
   4. OVĚŘENÍ SLOVA
   ============================================================ */
function skryjVysledek() {
    $('vysledek').hidden = true;
    $('osobni-akce').hidden = true;
    $('vysvetleni-akce').hidden = true;
    $('radek-vyhledat').hidden = true;
}

function ukazZpravu(druh, nadpis, text) {
    $('vysledek').hidden = false;
    const h = $('vysledek-hlavicka');
    h.className = 'vysledek-hlavicka ' + druh;
    h.innerHTML = IKONY[druh === 'ano' ? 'ano' : druh === 'ne' ? 'ne' : 'pozor'];
    h.appendChild(document.createTextNode(' ' + nadpis));
    $('definice-text').textContent = text || '';
    $('btn-precti').hidden = true;
    $('osobni-akce').hidden = true;
    $('vysvetleni-akce').hidden = true;
    $('radek-vyhledat').hidden = true;
}

// maVyklad: true = text je skutečný výklad (jinak se nabídne odkaz na Wiktionary)
function ukazVysledek(existuje, slovo, text, mozneUpravit, maVyklad) {
    ukazZpravu(existuje ? 'ano' : 'ne',
        existuje ? T.platne(slovo) : T.neplatne(slovo), text);
    if (mozneUpravit) {
        $('osobni-akce').hidden = false;
        aktualizujTlacitkaOsobni();
    }
    if (existuje) {
        if (!maVyklad) {
            $('odkaz-wiktionary').href = 'https://en.wiktionary.org/wiki/' + encodeURIComponent(slovo.toLowerCase());
            $('radek-vyhledat').hidden = false;
        }
        aktualizujVysvetleni();
    }
}

// Tlačítko „Explanation" je jen u slov, která má hráč v seznamu povolených.
function aktualizujVysvetleni() {
    const d = nactiOsobni();
    const povolene = !!posledniSlovo && d.povolena.includes(posledniSlovo);
    $('vysvetleni-akce').hidden = !povolene;
    if (povolene) $('btn-vysvetleni').textContent = d.vysvetleni[posledniSlovo] ? T.upravitVysvetleni : T.pridatVysvetleni;
}
$('btn-vysvetleni').addEventListener('click', () => {
    if (!posledniSlovo) return;
    upravitVysvetleniSlova(posledniSlovo, () => overit());
});

async function overit() {
    if (pismena.length < MIN_DELKA) {
        ukazZpravu('pozor', T.kratkeSlovo, '');
        return;
    }
    const slovo = pismena.join('');
    posledniSlovo = slovo;
    posledniVyklad = null;
    const tl = $('btn-overit');
    const popisek = tl.querySelector('span');

    // Osobní seznam má vždy přednost před slovníkem.
    const osobni = nactiOsobni();
    if (osobni.zakazana.includes(slovo)) {
        ukazVysledek(false, slovo, T.zakazanoTebou, true);
        return;
    }
    if (osobni.povolena.includes(slovo)) {
        const vlastni = osobni.vysvetleni[slovo];
        posledniVyklad = vlastni || null;
        ukazVysledek(true, slovo, vlastni || T.povolenoTebou, true, !!vlastni);
        $('btn-precti').hidden = !vlastni;
        return;
    }

    tl.disabled = true; popisek.textContent = T.overuji;
    try {
        const sety = await nactiSlovnik();
        const set = sety[slovo.length];
        if (set && set.has(slovo)) {
            let vyklad = null;
            try { vyklad = (await nactiVyklady())[slovo.toLowerCase()] || null; } catch (e) { /* výklad není nutný */ }
            posledniVyklad = vyklad;
            ukazVysledek(true, slovo, vyklad || T.vyznamNeznamy, true, !!vyklad);
            $('btn-precti').hidden = !vyklad;
        } else {
            ukazVysledek(false, slovo, T.neniVeSlovniku, true);
        }
    } catch (e) {
        ukazZpravu('pozor', T.chybaSlovniku, '');
    }
    tl.disabled = false; popisek.textContent = T.overit;
}

$('btn-precti').addEventListener('click', () => {
    if (!posledniSlovo || !posledniVyklad || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(posledniSlovo + '. ' + posledniVyklad);
    u.lang = 'en-US';
    speechSynthesis.speak(u);
});

/* ============================================================
   5. OSOBNÍ SLOVNÍK (localStorage - jen v tomto prohlížeči)
   ============================================================ */
// nactiOsobniSlovnik / ulozOsobniSlovnik jsou v personal-dictionary.js
const nactiOsobni = nactiOsobniSlovnik;
const ulozOsobni = ulozOsobniSlovnik;

function aktualizujTlacitkaOsobni() {
    if (!posledniSlovo) return;
    const d = nactiOsobni();
    $('btn-povolit').classList.toggle('aktivni', d.povolena.includes(posledniSlovo));
    $('btn-zakazat').classList.toggle('aktivni', d.zakazana.includes(posledniSlovo));
}

function prepniVSeznamu(klic, protiklic) {
    if (!posledniSlovo) return;
    const d = nactiOsobni();
    if (d[klic].includes(posledniSlovo)) {
        d[klic] = d[klic].filter(s => s !== posledniSlovo);
    } else {
        d[klic].push(posledniSlovo);
        d[protiklic] = d[protiklic].filter(s => s !== posledniSlovo);
    }
    if (!d.povolena.includes(posledniSlovo)) delete d.vysvetleni[posledniSlovo];
    ulozOsobni(d);
    aktualizujTlacitkaOsobni();
    aktualizujVysvetleni();
    vykresliSeznamy();
}
$('btn-povolit').addEventListener('click', () => prepniVSeznamu('povolena', 'zakazana'));
$('btn-zakazat').addEventListener('click', () => prepniVSeznamu('zakazana', 'povolena'));

function vykresliSeznam(el, slova, klic) {
    el.innerHTML = '';
    const filtr = $('hledat-osobni').value.trim().toUpperCase();
    const videt = filtr ? slova.filter(s => s.includes(filtr)) : slova;
    if (!videt.length) {
        const li = document.createElement('li');
        li.className = 'prazdno';
        li.textContent = slova.length ? T.nicNeodpovida : T.zatimPrazdne;
        el.appendChild(li);
        return;
    }
    videt.slice().sort().forEach(slovo => {
        const li = document.createElement('li');
        const span = document.createElement('span');
        span.textContent = slovo;
        const tl = document.createElement('button');
        tl.type = 'button';
        tl.title = T.odebratZeSeznamu;
        tl.setAttribute('aria-label', T.odebratSlovo(slovo));
        tl.innerHTML = IKONY.smazat;
        tl.addEventListener('click', () => {
            const d = nactiOsobni();
            d[klic] = d[klic].filter(s => s !== slovo);
            if (klic === 'povolena') delete d.vysvetleni[slovo];
            ulozOsobni(d);
            if (slovo === posledniSlovo) { aktualizujTlacitkaOsobni(); aktualizujVysvetleni(); }
            vykresliSeznamy();
        });
        li.appendChild(span);
        li.appendChild(tl);
        el.appendChild(li);
    });
}
function vykresliSeznamy() {
    const d = nactiOsobni();
    vykresliSeznam($('seznam-povolena'), d.povolena, 'povolena');
    vykresliSeznam($('seznam-zakazana'), d.zakazana, 'zakazana');
}
$('hledat-osobni').addEventListener('input', vykresliSeznamy);

// uložení a načtení seznamu do souboru (načtený se sloučí s tím, co už je)
$('btn-export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(nactiOsobni(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'my-word-list.json';
    a.click();
    URL.revokeObjectURL(a.href);
});
$('btn-import').addEventListener('click', () => $('vstup-import').click());
$('vstup-import').addEventListener('change', () => {
    const soubor = $('vstup-import').files[0];
    if (!soubor) return;
    const cteni = new FileReader();
    cteni.onload = () => {
        try {
            const nova = JSON.parse(cteni.result);
            if (!Array.isArray(nova.povolena) || !Array.isArray(nova.zakazana)) throw new Error('bad format');
            const st = nactiOsobni();
            ulozOsobni({
                povolena: Array.from(new Set([...st.povolena, ...nova.povolena])),
                zakazana: Array.from(new Set([...st.zakazana, ...nova.zakazana])),
                vysvetleni: Object.assign({}, nova.vysvetleni || {}, st.vysvetleni)
            });
            vykresliSeznamy();
            aktualizujTlacitkaOsobni();
            ukazZpravu('ano', T.seznamNacten[0], T.seznamNacten[1]);
        } catch (e) {
            ukazZpravu('pozor', T.seznamChyba[0], T.seznamChyba[1]);
        }
        $('vstup-import').value = '';
    };
    cteni.readAsText(soubor, 'utf-8');
});

/* ============================================================
   6. NÁPOVĚDA A START
   ============================================================ */
$('btn-napoveda').addEventListener('click', () => $('napoveda-overlay').classList.add('otevrene'));
document.querySelectorAll('[data-zavrit]').forEach(b =>
    b.addEventListener('click', () => b.closest('.overlay').classList.remove('otevrene')));
$('napoveda-overlay').addEventListener('click', e => {
    if (e.target === $('napoveda-overlay')) $('napoveda-overlay').classList.remove('otevrene');
});
$('verze').textContent = VERZE;

vykresliDesticky();
vykresliSeznamy();
prepocitejVelikosti();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(prepocitejVelikosti);
