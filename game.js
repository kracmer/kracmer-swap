/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

/* =======================================================================
   KRACMER SWAP - hlavní logika (samostatná anglická verze)

   NOTE FOR READERS: the code, its names and its comments are in Czech,
   because this is a translation of the author's original game. Everything
   the player ever sees is in texts.js, so the game can be translated
   without touching a single line of the logic.

   POZNÁMKA PRO ÚDRŽBU: kód je úmyslně stejný jako česká verze Doplň slovo
   na naseherna.cz, jen bez napojení na web (přihlášení, hodnocení,
   analytika, cookies, zápis partií) a bez PHP - slovník se načítá ze
   souborů vedle hry. Opravu v české verzi tedy jde přenést sem skoro
   doslova. Všechny texty pro hráče jsou v texts.js.
   ======================================================================= */

/* Obtížnost se uvnitř kódu drží v českých klíčích ('Lehké', 'Střední',
   'Těžké'), přesně jako v české verzi - jen se hráči zobrazuje anglicky
   (TEXT.obtiznosti). Díky tomu zůstává logika i soubor ai.js porovnatelný
   řádek po řádku s originálem. */
const OBTIZNOSTI_DS = ['Lehké', 'Střední', 'Těžké'];

window.slovniky = { 3: [], 4: [], 5: [], 6: [] };
window.hraci = [];
window.deska = [];       // pole slotů: null nebo {vlastnikIndex, pismena: [{tileId, pismeno, predni, zadni}]}
window.aktualniHrac = 0;
window.vyrazenaDesticka = null;
window.pocetVyrazenych = 0;
window.vyberStavby = [];  // destičky vybrané pro stavbu prvního slova (v pořadí kliknutí)
window.rezimOdhozu = false;
window.hraSkoncila = false;
window.docasneZony = [];  // pro každý slot pole dočasně vyřazených destiček (během aktuálního tahu)
window.docasnyOdhoz = null; // max 1 dočasně odhozená destička z ruky (během aktuálního tahu)
window.tahSnapshot = null; // záloha stavu na začátku tahu (pro Vrátit tah)
window.dragData = null;
window.aiZpravaTahu = null;
window.posledniAiZmena = null;
window.aiZvyrazneniCervene = null;
window.aiZvyrazneniZelene = null;

// --- ZVUKOVÁ SIGNALIZACE TAŽENÍ (jemné měkké "cvaknutí", bez zvukových souborů) ---
let zvukovyKontext = null;
function zahrajPipnuti(frekvence, delkaMs, typ) {
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!zvukovyKontext) zvukovyKontext = new Ctx();
        const ctx = zvukovyKontext;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filtr = ctx.createBiquadFilter();
        osc.type = typ || 'sine';
        osc.frequency.value = frekvence;
        // Dolní propust ubere ostré vyšší harmonické - zní to měkčeji, míň
        // jako "pípnutí" a víc jako tlumené cvaknutí.
        filtr.type = 'lowpass';
        filtr.frequency.value = frekvence * 2.2;
        // Krátký měkký náběh (místo okamžitého skoku na plnou hlasitost) +
        // nižší vrchol - hlavní důvod, proč to dřív znělo tvrdě/výrazně.
        const nabehMs = Math.min(15, delkaMs * 0.25);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + nabehMs / 1000);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delkaMs / 1000);
        osc.connect(filtr);
        filtr.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + delkaMs / 1000);
    } catch (e) { /* audio není k dispozici - potichu ignorujeme */ }
}
function zvukZacatekTazeni() { zahrajPipnuti(660, 70); }
function zvukDokonceniPusteni() { zahrajPipnuti(420, 110); }
function zvukZmenaHrace() {
    zahrajPipnuti(660, 90);
    setTimeout(() => zahrajPipnuti(440, 140), 110);
}
window.nastaveniHry = {
    hlasoveOhlaseni: true,
    hlasitostOhlaseni: 0.8,
    aiOdebiraTon: { frekvence: 850, delka: 44, typ: 'triangle' },
    aiPokladaTon: { frekvence: 700, delka: 41, typ: 'sine' },
};
function zvukAiOdebiraDesticku() {
    const t = window.nastaveniHry.aiOdebiraTon;
    zahrajPipnuti(t.frekvence, t.delka, t.typ);
}
function zvukAiPokladaDesticku() {
    const t = window.nastaveniHry.aiPokladaTon;
    zahrajPipnuti(t.frekvence, t.delka, t.typ);
}
const KLIC_NASTAVENI_ZVUK_DS = 'dopln-slovo-zvuk';

function nactiNastaveniZvuku() {
    try {
        const ulozene = localStorage.getItem(KLIC_NASTAVENI_ZVUK_DS);
        if (ulozene) Object.assign(window.nastaveniHry, JSON.parse(ulozene));
    } catch (e) { /* localStorage nedostupný/prázdný - použije se výchozí */ }
}
function ulozNastaveniZvuku() {
    try { localStorage.setItem(KLIC_NASTAVENI_ZVUK_DS, JSON.stringify(window.nastaveniHry)); }
    catch (e) { /* nevadí, jen se příště nabídne výchozí */ }
}
if (typeof localStorage !== 'undefined') nactiNastaveniZvuku();

// --- HLASOVÉ OHLAŠOVÁNÍ ---
//
// Česká verze na naseherna.cz přehrává nahrané mp3 soubory, protože české
// hlasy prohlížeče nejsou k dispozici všude. Angličtinu naopak umí
// prakticky každý prohlížeč sám, takže se tady místo nahrávek použije
// vestavěný hlas (Web Speech API). Výhoda: žádné zvukové soubory v balíku
// a nic se nestahuje. Když hlas k dispozici není, hra prostě mlčí.
// (5. 11. 2026)

function hlasKDispozici() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function rekniDS(text) {
    return new Promise((resolve) => {
        if (!window.nastaveniHry.hlasoveOhlaseni || !hlasKDispozici() || !text) { resolve(); return; }
        try {
            const u = new SpeechSynthesisUtterance(text);
            u.lang = 'en-US';
            u.volume = window.nastaveniHry.hlasitostOhlaseni;
            u.rate = 1.05;
            u.onend = resolve;
            u.onerror = resolve;
            // Delší hlášky se jinak na některých prohlížečích utnou v půlce.
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(u);
            // Pojistka, kdyby onend nikdy nepřišel (stává se na Safari).
            setTimeout(resolve, 400 + text.length * 90);
        } catch (e) { resolve(); }
    });
}

function oznamTahHraceDS(hrac) {
    rekniDS(hrac.jeClovek ? TEXT.hlasTvujTah : TEXT.hlasNaTahu(TEXT.barvy[barvaHraceDS(hrac.index)]));
}

async function oznamPoradiHryDS(poradi) {
    if (!window.nastaveniHry.hlasoveOhlaseni) return;
    await rekniDS(TEXT.hlasKonec);
    for (let i = 0; i < poradi.length; i++) {
        await rekniDS(TEXT.hlasMisto(TEXT.barvy[barvaHraceDS(poradi[i].index)], i + 1));
    }
}

/* V češtině se "CH" počítá jako jedno písmeno, proto se slovo rozdělovalo
   zvlášť. Angličtina nic takového nemá, takže se slovo prostě rozpadne na
   jednotlivé znaky. (5. 11. 2026) */
function rozdelSlovoNaKrizovkarska(text) {
    return text.split('');
}

/* Slovník leží v souborech vedle hry, ne na serveru - proto se načítá
   přímo, bez PHP.

   Je to dictionary/words.js, načtený značkou <script> v index.html, a ne
   datové soubory stažené přes fetch(). Důvod: prohlížeč fetch() odmítne,
   když je stránka otevřená přímo ze složky (file://), a hra by pak šla
   spustit jen přes webový server. Takhle stačí poklepat na index.html.
   (5. 11. 2026 - přesně na tohle Lada narazil.)

   Výklady slov (definitions.js, 534 kB) se tady schválně nenačítají.
   Při hraní nejsou potřeba - dotáhnou se, teprve až si hráč o význam řekne
   (viz ui.js). Hra se tím rozjede okamžitě i na pomalém připojení. */
async function nactiSlovniky() {
    try {
        const delky = [3, 4, 5, 6];
        if (!window.SLOVNIK_DATA) throw new Error('dictionary/words.js se nenačetl');

        const data = {};
        delky.forEach(d => {
            data[d] = String(window.SLOVNIK_DATA[d] || '').split('\n')
                .map(r => r.trim().toUpperCase())
                .filter(r => r.length === d);
        });

        if (delky.every(d => data[d].length === 0)) {
            oznamChybuSlovniku(TEXT.slovnikPrazdny);
            return;
        }

        window.slovniky = data;
        window.slovnikySety = {};
        Object.keys(data).forEach(delka => { window.slovnikySety[delka] = new Set(data[delka]); });
        window.slovnikyNacteny = true;
    } catch (e) {
        console.error('Dictionary could not be loaded:', e);
        oznamChybuSlovniku(TEXT.slovnikChyba);
        return;
    }
    /* Rozjezd hry je schválně AŽ ZA try/catch. Kdyby byl uvnitř, jakákoli
       chyba při startu hry by se tvářila jako chyba načítání slovníku -
       přesně to se 5. 11. 2026 stalo a hledalo se to zbytečně dlouho. */
    oznamNacteniSlovniku();
}

function oznamNacteniSlovniku() {
    const zprava = document.getElementById('nacitani-slovniku');
    if (zprava) zprava.remove();
    document.getElementById('obrazovka-hry').style.display = 'flex';
    const ulozene = nactiUlozeneNastaveni();
    window.spustHru(ulozene.pocetHracu, ulozene.obtiznost, ulozene.barva);
}

function oznamChybuSlovniku(text) {
    const zprava = document.getElementById('nacitani-slovniku');
    if (zprava) zprava.textContent = TEXT.slovnikNenacten;
    if (typeof zobrazZpravu === 'function') zobrazZpravu(text);
}

function jeSlovoPlatne(pismenaPole) {
    const delka = pismenaPole.length;
    if (delka < 3 || delka > 6) return false;
    const slovo = pismenaPole.join('');

    // Osobní seznam hráče má vždy přednost před základním slovníkem a čte se vždy
    // živě (ne jednou při startu hry) - zákaz/povolení slova se tak projeví okamžitě,
    // i uprostřed rozehrané hry. Sdílená funkce nactiOsobniSlovnik() je stejná, jakou
    // používá i nástroj "Ověření slova" a hra Křížem krážem (viz osobni-slovnik.js).
    if (typeof nactiOsobniSlovnik === 'function') {
        const osobni = nactiOsobniSlovnik();
        if (osobni.zakazana.includes(slovo)) return false;
        if (osobni.povolena.includes(slovo)) return true;
    }

    const sada = (window.slovnikySety && window.slovnikySety[delka]) || new Set();
    return sada.has(slovo);
}

// --- NASTAVENÍ A START HRY ---

// Barvy a hlavy hráčů jsou společné pro celý web (spolecne/ikony-hracu.js: BARVY_HRACU, BARVY_HRACU_SVETLE).
// Hráč si svou barvu vybírá v Nastavení (stejně jako v Bludišti čísel); zbylé
// barvy si v tomhle pořadí rozeberou počítačoví soupeři. Rozdělení pro právě
// rozehranou partii drží window.barvyHracuDS (index hráče -> klíč barvy).
const BARVY_KLICE_DS = ['cervena', 'zelena', 'zluta', 'modra'];
const NAZEV_BARVY_DS = TEXT.barvy;
const VYCHOZI_BARVA_DS = 'cervena';

window.mojeBarvaDS = VYCHOZI_BARVA_DS;
window.barvyHracuDS = BARVY_KLICE_DS.slice();

const KLIC_NASTAVENI_DS = 'dopln-slovo-nastaveni';

function nactiUlozeneNastaveni() {
    try {
        const ulozeno = JSON.parse(localStorage.getItem(KLIC_NASTAVENI_DS));
        if (ulozeno && [2, 3, 4].includes(ulozeno.pocetHracu) && OBTIZNOSTI_DS.includes(ulozeno.obtiznost)) {
            if (!BARVY_KLICE_DS.includes(ulozeno.barva)) ulozeno.barva = VYCHOZI_BARVA_DS;
            return ulozeno;
        }
    } catch (e) { /* localStorage nedostupný/prázdný - použije se výchozí */ }
    return { pocetHracu: 4, obtiznost: 'Střední', barva: VYCHOZI_BARVA_DS };
}

function ulozNastaveniDS(pocetHracu, obtiznost, barva) {
    const b = BARVY_KLICE_DS.includes(barva) ? barva : (window.mojeBarvaDS || VYCHOZI_BARVA_DS);
    try { localStorage.setItem(KLIC_NASTAVENI_DS, JSON.stringify({ pocetHracu, obtiznost, barva: b })); } catch (e) { /* nevadí, jen se příště nabídne výchozí */ }
}

// Zvuk může prohlížeč zablokovat, dokud nedojde k přímé interakci uživatele
// se stránkou. Prvním gestem je kliknutí na OK v okně Nastavení, které se
// otevře hned na začátku hry.
let _prvniGestoOsetreno = false;
function provedGestoOdemceni() {
    if (_prvniGestoOsetreno) return;
    _prvniGestoOsetreno = true;
    setTimeout(() => oznamTahHraceDS(window.hraci[window.aktualniHrac]), 100);
    // Odemčení Web Audio (syntetická pípnutí při tažení destiček): bez něj
    // zůstane na iOS/Safari AudioContext ve stavu "suspended" a pípnutí jsou
    // celou dobu tiše přeskakována.
    try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
            if (!zvukovyKontext) zvukovyKontext = new Ctx();
            if (zvukovyKontext.state === 'suspended') zvukovyKontext.resume();
        }
    } catch (e) { /* audio není k dispozici - potichu ignorujeme */ }
}

// Při prvním spuštění hry se rovnou otevře okno Nastavení (dřív tu bylo
// samostatné tlačítko "Jdeme na to"). Hráč si tak hned nastaví počet soupeřů,
// obtížnost a svou barvu - a kliknutí na OK je zároveň to první gesto, které
// prohlížeči odemkne zvuk.
let _nastaveniPriStartuUkazano = false;
let _aiCekaNaNastaveni = false;
function ukazNastaveniPriStartu() {
    if (_nastaveniPriStartuUkazano || typeof document === 'undefined') return;
    _nastaveniPriStartuUkazano = true;
    if (typeof window.otevriNastaveni === 'function') window.otevriNastaveni();
}

window.spustHru = function(pocetHracu, obtiznost, barva) {
    if (BARVY_KLICE_DS.includes(barva)) window.mojeBarvaDS = barva;
    // Pořadí barev u stolu je pevné: červená, zelená, žlutá, modrá. Výběrem
    // barvy si tak hráč volí i své místo v pořadí - kdo hraje později, má to
    // těžší. Soupeři obsadí zbylé barvy odpředu.
    const souperiBarvy = BARVY_KLICE_DS.filter(b => b !== window.mojeBarvaDS).slice(0, pocetHracu - 1);
    window.barvyHracuDS = BARVY_KLICE_DS.filter(b => b === window.mojeBarvaDS || souperiBarvy.includes(b));
    ulozNastaveniDS(pocetHracu, obtiznost, window.mojeBarvaDS);
    window.obtiznostAI = obtiznost || 'Střední';
    window.hraci = window.barvyHracuDS.map((b, i) => ({
        index: i,
        jmeno: b === window.mojeBarvaDS ? jmenoClovekaDS() : (NAZEV_BARVY_DS[b] || TEXT.pocitac(i + 1)),
        jeClovek: b === window.mojeBarvaDS,
        ruka: [], hromadka: [], slovoUmisteno: false, dokoncil: false, posledniTah: '', posledniOdhoz: null
    }));
    window.poradiDokonceni = [];

    const balicek = zamichejPole(vytvorBalicekDesticek());
    let index = 0;

    window.hraci.forEach(hrac => {
        hrac.ruka = balicek.slice(index, index + 8);
        index += 8;
    });
    let hracPoradi = 0;
    while (index < balicek.length) {
        window.hraci[hracPoradi % window.hraci.length].hromadka.push(balicek[index]);
        index++;
        hracPoradi++;
    }

    window.deska = new Array(pocetHracu).fill(null);
    window.docasneZony = new Array(pocetHracu).fill(null).map(() => []);
    window.docasnyOdhoz = null;
    window.aktualniHrac = 0;
    window.pocetVyrazenych = 0;
    window.vyrazenaDesticka = null;
    window.hraSkoncila = false;
    // závěrečné okno si v samostatné verzi kreslí hra sama (viz ui.js)
    if (typeof zavriOkno === 'function') zavriOkno('vysledky-overlay');
    zrusVyber();

    vykresliVse();
    if (typeof window.obnovChipObtiznosti === 'function') window.obnovChipObtiznosti();
    ukazNastaveniPriStartu();
    // Když je na startu otevřené okno Nastavení, počítač za ním nehraje -
    // rozehraje se až po OK (hráč může mít barvu, která je na tahu později).
    const nast = document.getElementById('nastaveni-overlay');
    if (nast && nast.classList.contains('otevrene')) _aiCekaNaNastaveni = true;
    else zkontrolujTahAI();
};

// Jméno člověka v přehledu i na stupních vítězů. Na webu se sem dosazovala
// přezdívka přihlášeného hráče; samostatná verze účty nemá.
function jmenoClovekaDS() {
    return TEXT.ja;
}

window.otevriNastaveni = function () {
    const chb = document.getElementById('nast-hlasoveOhlaseni');
    const sld = document.getElementById('nast-hlasitostOhlaseni');
    if (chb) chb.checked = window.nastaveniHry.hlasoveOhlaseni;
    if (sld) sld.value = Math.round(window.nastaveniHry.hlasitostOhlaseni * 100);
    window._vybranyPocetHracu = window.hraci.length;
    window._vybranaBarvaDS = window.mojeBarvaDS;
    zvyrazniVolbyNastaveni();
    otevriOkno('nastaveni-overlay');
};

function zvyrazniVolbyNastaveni() {
    document.querySelectorAll('#nastaveni-overlay [data-pocet]').forEach(b => {
        b.classList.toggle('aktivni', parseInt(b.dataset.pocet, 10) === window._vybranyPocetHracu);
    });
    document.querySelectorAll('#nastaveni-overlay [data-obtiznost]').forEach(b => {
        b.classList.toggle('aktivni', b.dataset.obtiznost === (window.obtiznostAI || 'Střední'));
    });
    document.querySelectorAll('#nastaveni-overlay [data-barva]').forEach(b => {
        b.classList.toggle('aktivni', b.dataset.barva === window._vybranaBarvaDS);
    });
}

// Barva se stejně jako počet hráčů použije až po OK - barvy jsou rozdané na
// celou partii, uprostřed hry by se měnit neměly.
window.vyberBarvu = function (barva) {
    window._vybranaBarvaDS = barva;
    zvyrazniVolbyNastaveni();
};

// Počet hráčů se použije až po OK (nová hra se rozdá znovu).
window.vyberPocetHracu = function (pocet) {
    window._vybranyPocetHracu = pocet;
    zvyrazniVolbyNastaveni();
};

// Obtížnost se na rozdíl od počtu hráčů projeví ŽIVĚ i v rozehrané hře (čte se
// vždy znovu při každém tahu počítače, viz provedTahAI) - není potřeba restartovat.
window.vyberObtiznost = function (obtiznost) {
    window.obtiznostAI = obtiznost;
    ulozNastaveniDS(window.hraci.length, obtiznost);
    zvyrazniVolbyNastaveni();
    if (typeof window.obnovChipObtiznosti === 'function') window.obnovChipObtiznosti();
};

function uistiZvukZNastaveni() {
    const chb = document.getElementById('nast-hlasoveOhlaseni');
    const sld = document.getElementById('nast-hlasitostOhlaseni');
    if (chb) window.nastaveniHry.hlasoveOhlaseni = chb.checked;
    if (sld) window.nastaveniHry.hlasitostOhlaseni = parseInt(sld.value, 10) / 100;
    ulozNastaveniZvuku();
}

window.zavriNastaveni = function () {
    uistiZvukZNastaveni();
    zavriOkno('nastaveni-overlay');
    // Kliknutí na OK je první gesto uživatele na stránce - odemkne zvuk.
    provedGestoOdemceni();
    const pocet = window._vybranyPocetHracu || window.hraci.length;
    const barva = window._vybranaBarvaDS || window.mojeBarvaDS;
    if (pocet !== window.hraci.length || barva !== window.mojeBarvaDS) {
        _aiCekaNaNastaveni = false;
        window.spustHru(pocet, window.obtiznostAI || 'Střední', barva);
        return;
    }
    if (_aiCekaNaNastaveni) { _aiCekaNaNastaveni = false; zkontrolujTahAI(); }
};

function zrusVyber() {
    window.vyberStavby = [];
    window.rezimOdhozu = false;
}

window.vymazStavbu = function() {
    window.vyberStavby = [];
    vykresliVse();
};

function popisDesticky(d) {
    return d.zadni ? `${d.predni}/${d.zadni}` : d.predni;
}

function doplnRukuNa10(hrac) {
    while (hrac.ruka.length < 8 && hrac.hromadka.length > 0) {
        hrac.ruka.push(hrac.hromadka.pop());
    }
}

function zacniNovyTahHrace() {
    window.docasneZony = window.deska.map(() => []);
    const hrac = window.hraci[window.aktualniHrac];
    window.tahSnapshot = {
        deska: JSON.parse(JSON.stringify(window.deska)),
        ruka: JSON.parse(JSON.stringify(hrac.ruka)),
        slovoUmisteno: hrac.slovoUmisteno
    };
}

function dalsiHrac() {
    window.posledniAiZmena = null;
    window.aiZvyrazneniCervene = null;
    window.aiZvyrazneniZelene = null;
    if (window.docasnyOdhoz !== null) {
        window.pocetVyrazenych++;
        window.vyrazenaDesticka = popisDesticky(window.docasnyOdhoz);
        window.docasnyOdhoz = null;
    }

    const hracKonciTah = window.hraci[window.aktualniHrac];
    doplnRukuNa10(hracKonciTah);

    if (!hracKonciTah.dokoncil && hracKonciTah.ruka.length === 0 && hracKonciTah.hromadka.length === 0) {
        hracKonciTah.dokoncil = true;
        window.poradiDokonceni.push(hracKonciTah);
    }

    const aktivniHraci = window.hraci.filter(h => !h.dokoncil);
    if (aktivniHraci.length <= 1) {
        window.hraSkoncila = true;
        vyhodnotKonecHry();
        return;
    }

    let dalsiIndex = window.aktualniHrac;
    do {
        dalsiIndex = (dalsiIndex + 1) % window.hraci.length;
    } while (window.hraci[dalsiIndex].dokoncil);
    window.aktualniHrac = dalsiIndex;
    zvukZmenaHrace();
    oznamTahHraceDS(window.hraci[window.aktualniHrac]);

    zrusVyber();
    const dalsi = window.hraci[window.aktualniHrac];
    if (dalsi.jeClovek && dalsi.slovoUmisteno) zacniNovyTahHrace();
    else window.docasneZony = window.deska.map(() => []);
    vykresliVse();
    zkontrolujTahAI();
}

function vyhodnotKonecHry() {
    const zbyvajici = window.hraci.filter(h => !h.dokoncil);
    window.konecnePoradiDS = [...window.poradiDokonceni, ...zbyvajici];
    vykresliVse();
    if (typeof window.zobrazZaverDS === 'function') window.zobrazZaverDS();
    oznamPoradiHryDS(window.konecnePoradiDS);
}

// --- PRVNÍ SLOVO HRÁČE (klikáním, jako dosud) ---

window.klikNaDestickuVRuce = function(tileId, pismeno) {
    const hrac = window.hraci[window.aktualniHrac];
    if (!hrac.jeClovek) return;
    if (hrac.slovoUmisteno) return; // po prvním slově se ovládá tažením

    const jizIndex = window.vyberStavby.findIndex(v => v.tileId === tileId);
    if (jizIndex !== -1) {
        if (window.vyberStavby[jizIndex].pismeno === pismeno) {
            window.vyberStavby.splice(jizIndex, 1);
        } else {
            window.vyberStavby[jizIndex].pismeno = pismeno;
        }
    } else {
        window.vyberStavby.push({ tileId, pismeno });
    }
    vykresliVse();
};

window.odeberZeStavby = function(index) {
    window.vyberStavby.splice(index, 1);
    vykresliVse();
};

/**
 * Únik pro situaci, kdy hráč z rozdaných destiček nedokáže sestavit žádné slovo -
 * dostupné jen před umístěním prvního slova. Vrátí celou ruku (i případný rozdělaný
 * odhoz) zpátky do vlastní hromadky, zamíchá a rozdá novou sadu stejné velikosti.
 * Spotřebuje celý tah (jde se na dalšího hráče).
 */
window.vymenitCelouRuku = function() {
    const hrac = window.hraci[window.aktualniHrac];
    if (!hrac.jeClovek || hrac.slovoUmisteno) return;
    zobrazPotvrzeni(TEXT.vymenitRukuOtazka, TEXT.vymenitRukuAno, () => {
        const puvodniVelikost = hrac.ruka.length;
        let spolecnyPool = hrac.ruka.concat(hrac.hromadka);
        if (window.docasnyOdhoz) {
            spolecnyPool.push({ id: window.docasnyOdhoz.tileId, predni: window.docasnyOdhoz.predni, zadni: window.docasnyOdhoz.zadni });
            window.docasnyOdhoz = null;
        }
        spolecnyPool = zamichejPole(spolecnyPool);

        const novaVelikost = Math.min(puvodniVelikost, spolecnyPool.length);
        hrac.ruka = spolecnyPool.slice(0, novaVelikost);
        hrac.hromadka = spolecnyPool.slice(novaVelikost);

        zrusVyber();
        dalsiHrac();
    });
};

window.umistiPrvniSlovo = function() {
    const hrac = window.hraci[window.aktualniHrac];
    if (window.vyberStavby.length < 3 || window.vyberStavby.length > 6) {
        zobrazZpravu(TEXT.slovoDelka);
        return;
    }
    const pismena = window.vyberStavby.map(v => v.pismeno);
    if (!jeSlovoPlatne(pismena)) {
        zobrazZpravu(TEXT.slovoNeplatne(pismena.join('')));
        return;
    }
    // Povinné zahození - výjimka jen pokud tímhle slovem použiješ úplně všechny destičky v ruce
    const zbudeVRuce = hrac.ruka.length - window.vyberStavby.length;
    if (zbudeVRuce > 0 && window.docasnyOdhoz === null) {
        zobrazZpravu(TEXT.musisZahodit);
        return;
    }
    window.deska[hrac.index] = {
        vlastnikIndex: hrac.index,
        pismena: window.vyberStavby.map(v => {
            const d = hrac.ruka.find(x => x.id === v.tileId);
            return { tileId: d.id, pismeno: v.pismeno, predni: d.predni, zadni: d.zadni };
        })
    };
    const pouziteId = window.vyberStavby.map(v => v.tileId);
    hrac.ruka = hrac.ruka.filter(d => !pouziteId.includes(d.id));
    hrac.slovoUmisteno = true;
    sestavHtmlPosledniTah(
        hrac,
        [{ text: `+<span class="slovo-nove">${pismena.join('')}</span>`, slovo: pismena.join('') }],
        window.docasnyOdhoz ? window.docasnyOdhoz.pismeno : null
    );
    zrusVyber();
    dalsiHrac();
};

// --- ÚPRAVA SLOV TAŽENÍM (drag & drop) ---

// --- ÚPRAVA SLOV TAŽENÍM (drag & drop) - pointer eventy (funguje stejně na myš
// i prst), stejný princip jako u Křížem krážem. Business logika jednotlivých akcí
// (pustNaMezeru, pustNaPismeno, pustDoDocasneZony, pustNaRuku, pustZpetDoRuky,
// pustDoOdhozu níže) zůstává beze změny - mění se jen způsob, jak se spouští a
// vyhodnocuje kam bylo puštěno. ---

// Velikost ducha/asistenční plochy teď sleduje aktuální (responzivní) velikost
// destičky - čte se živě z CSS proměnné --tile-size, ne napevno.
function velikostDesticky() {
    const hodnota = getComputedStyle(document.documentElement).getPropertyValue('--tile-size');
    const cislo = parseFloat(hodnota);
    return cislo > 0 ? cislo : 40;
}
// Duch (plovoucí destička při tažení) je zvětšený oproti běžné destičce, ať je
// lépe vidět - stejný násobek musí mít i CSS (.tile-duch-ds), jinak by se
// poloha neshodovala.
const NASOBEK_DUCHA_DS = 1.3;
function velikostDuchaDS() {
    return velikostDesticky() * NASOBEK_DUCHA_DS;
}
// Asistenční plocha u prstu při tažení - koš (přesun do dočasné zóny u slova)
// i šipka zpět do ruky mají teď stejnou velikost jako koš u slov
// (.docasna-zona, ~2x destička) - viz zpětná vazba.
const NASOBEK_ASIST_KOS_DS = 2;
const NASOBEK_ASIST_ZPET_DS = 2;

/** Jednoduchá SVG ikona koše (místo emoji 🗑️ - to se na některých mobilech
 *  vykreslovalo pootočené o 90°, SVG je spolehlivé na všech zařízeních). */
function svgIkonaSipky() {
    return `<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="#1a1a1a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v14M6 12l6 6 6-6"/></svg>`;
}

function svgIkonaKose() {
    return `<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 7h16"/><path d="M10 11v6"/><path d="M14 11v6"/>
        <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>
        <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>
    </svg>`;
}

window.zacniTazeniDS = function (e, zdroj, data) {
    const hrac = window.hraci[window.aktualniHrac];
    if (!hrac || !hrac.jeClovek) return;
    e.preventDefault();
    e.stopPropagation();
    window._tazenaDestickaDS = Object.assign({ zdroj, startX: e.clientX, startY: e.clientY }, data);
    window._tazeniAktivniDS = false;
};

/** Najde, nad jakým platným cílem se právě nachází kurzor/prst (pro zvýraznění i puštění). */
function najdiCilTazeniDS(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    let cast = el.closest('.cil-tazeni-zpet');
    if (cast) return { typ: 'zpet-asist', el: cast };
    cast = el.closest('.cil-tazeni-asist-kos');
    if (cast) return { typ: 'kos-asist', el: cast };
    cast = el.closest('.cil-tazeni-pismeno');
    if (cast) return { typ: 'pismeno', el: cast };
    cast = el.closest('.pozice-pridani.cil-tazeni');
    if (cast) return { typ: 'mezera', el: cast };
    cast = el.closest('.cil-tazeni-zona');
    if (cast) return { typ: 'zona', el: cast };
    cast = el.closest('.odhoz-zona');
    if (cast) return { typ: 'kos', el: cast };
    cast = el.closest('.tile-v-ruce');
    if (cast) return { typ: 'ruka-destička', el: cast };
    cast = el.closest('.cil-tazeni-ruka');
    if (cast) return { typ: 'ruka', el: cast };
    return null;
}

/**
 * Asistenční plocha se zobrazuje jen při tažení destičky ZE SLOVA (ne z ruky) - dvě
 * malé plochy pod původní pozicí tažené destičky: vlevo šipka dolů (vrátit do ruky -
 * jen pokud destička není původní), vpravo koš (dát do dočasné zóny u slova - vždy).
 * Jde vždy jen o JEDNU plochu - podle toho, čí je tažená destička: pokud je moje
 * (přidaná tento tah), nabídne se šipka pro návrat do ruky; pokud je původní, nabídne
 * se koš pro přesun do dočasné zóny u slova.
 */
function zobrazAsistencniPlochu(info) {
    // Najde původní destičku podle slotu/pozice a připojí popup jako potomka
    // JEJÍHO ŘÁDKU (.slovo-radek, má position:relative) - offsetLeft/offsetTop
    // jsou čistě "layoutové" hodnoty vázané na rodiče, nezávislé na jakékoli
    // CSS transformaci. Na rozdíl od getBoundingClientRect()/clientX,clientY
    // (souřadnice vůči viewportu) se tak popup spolehlivě zobrazí správně i
    // v otočeném mobilním režimu (#app/.app-otoceno) - žádný přepočet mezi
    // "otočenými" a "neotočenými" souřadnicemi není potřeba, o vykreslení na
    // správném místě se postará normální rotace celého podstromu.
    const puvodniTile = document.querySelector(`.tile-na-desce[data-slot-idx="${info.slotIdx}"][data-pozice="${info.pozice}"]`);
    const radek = puvodniTile ? puvodniTile.closest('.slovo-radek') : null;
    if (!puvodniTile || !radek) return;

    const jePuvodni = jeDestickaPuvodniVeSlove(info.slotIdx, info.tileId);
    // Koš (přesun do dočasné zóny) je větší (~2x destička) než šipka zpět -
    // viz zpětná vazba, ať se do košíku prstem snáz trefí.
    const velikost = velikostDesticky() * (jePuvodni ? NASOBEK_ASIST_KOS_DS : NASOBEK_ASIST_ZPET_DS);
    const sirkaDesticky = velikostDesticky();

    const panel = document.createElement('div');
    panel.className = 'asistencni-plocha-ds';
    panel.style.position = 'absolute';
    panel.style.left = (puvodniTile.offsetLeft + sirkaDesticky / 2 - velikost / 2) + 'px';
    panel.style.top = (puvodniTile.offsetTop - velikost - 8) + 'px'; // NAD destičkou

    const zona = document.createElement('div');
    zona.style.width = velikost + 'px';
    zona.style.height = velikost + 'px';
    if (jePuvodni) {
        zona.className = 'asist-zona cil-tazeni-asist-kos';
        zona.dataset.slotIdx = info.slotIdx;
        zona.innerHTML = svgIkonaKose();
        zona.title = TEXT.docasneVyrazeno;
    } else {
        zona.className = 'asist-zona cil-tazeni-zpet';
        zona.innerHTML = svgIkonaSipky();
        zona.title = TEXT.docasneOdhozeno;
    }
    panel.appendChild(zona);

    radek.appendChild(panel);
    window._asistencniPlochaDS = panel;
}

function skryjAsistencniPlochu() {
    if (window._asistencniPlochaDS) { window._asistencniPlochaDS.remove(); window._asistencniPlochaDS = null; }
}

function pokracujTazeniDS(e) {
    const info = window._tazenaDestickaDS;
    if (!info) return;
    const dx = e.clientX - info.startX;
    const dy = e.clientY - info.startY;

    if (!window._tazeniAktivniDS && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        window._tazeniAktivniDS = true;
        zvukZacatekTazeni();
        if (info.zdroj === 'deska') zobrazAsistencniPlochu(info);
    }
    if (!window._tazeniAktivniDS) return;

    let duch = window._tazenyDuchDS;
    if (!duch) {
        duch = document.createElement('div');
        duch.className = 'tile-duch-ds';
        document.body.appendChild(duch);
        window._tazenyDuchDS = duch;
    }
    duch.innerHTML = htmlPismenoDS(info.pismeno);
    // Duch je vystředěný přesně na prst/kurzor - musí to sedět s tím, kde se
    // reálně vyhodnocuje cíl puštění (najdiCilTazeniDS níže používá tu samou
    // pozici), jinak by vizuální zarovnání neodpovídalo skutečnému výsledku.
    const velikostDucha = velikostDuchaDS();
    // Obranné protiotočení: duch je sice připojený mimo otočený #app (přímo
    // do document.body), takže by se vizuálně neměl otáčet spolu s ním - na
    // některých mobilních prohlížečích se ale (nejspíš kvůli tomu, že #app i
    // duch jsou OBA position:fixed s vlastním transformem) písmeno v duchovi
    // přesto zobrazovalo pootočené o 90°. Tady se to v otočeném režimu ručně
    // vyrovnává zpět.
    // Duch je připojený mimo otočený #app (přímo do document.body), takže by
    // se vizuálně neměl otáčet spolu s ním - na tomhle mobilu se ale přesto
    // zobrazuje pootočený o 90° po směru hodinových ručiček (ověřeno
    // screenshoty s písmeny L a A). Tady se to v otočeném režimu ručně
    // vyrovnává zpět (-90°).
    const protiotoceni = document.body.classList.contains('app-otoceno') ? ' rotate(-90deg)' : '';
    duch.style.transform = `translate3d(${e.clientX - velikostDucha / 2}px, ${e.clientY - velikostDucha / 2}px, 0)${protiotoceni}`;

    document.querySelectorAll('.nad-cilem').forEach(el => el.classList.remove('nad-cilem'));
    const cil = najdiCilTazeniDS(e.clientX, e.clientY);
    if (cil && cil.typ !== 'ruka-destička' && cil.typ !== 'ruka') cil.el.classList.add('nad-cilem');
}

function ukonciTazeniDS(e) {
    const info = window._tazenaDestickaDS;
    if (!info) return;

    if (window._tazeniAktivniDS) {
        const cil = najdiCilTazeniDS(e.clientX, e.clientY);
        window.dragData = info; // starší funkce níže čtou zdrojová data odsud

        if (cil && cil.typ === 'zpet-asist') {
            window.pustZpetDoRuky(e);
        } else if (cil && cil.typ === 'kos-asist') {
            window.pustDoDocasneZony(e, parseInt(cil.el.dataset.slotIdx, 10));
        } else if (cil && cil.typ === 'mezera') {
            window.pustNaMezeru(e, parseInt(cil.el.dataset.slotIdx, 10), parseInt(cil.el.dataset.pozice, 10));
        } else if (cil && cil.typ === 'pismeno') {
            window.pustNaPismeno(e, parseInt(cil.el.dataset.slotIdx, 10), parseInt(cil.el.dataset.pozice, 10));
        } else if (cil && cil.typ === 'zona') {
            window.pustDoDocasneZony(e, parseInt(cil.el.dataset.slotIdx, 10));
        } else if (cil && cil.typ === 'kos') {
            window.pustDoOdhozu(e);
        } else if (cil && cil.typ === 'ruka-destička') {
            window.pustNaRuku(e, parseInt(cil.el.dataset.tileId, 10));
        } else if (cil && cil.typ === 'ruka') {
            window.pustZpetDoRuky(e);
        } else {
            window.dragData = null; // puštěno mimo platný cíl - beze změny
        }
    }

    if (window._tazenyDuchDS) { window._tazenyDuchDS.remove(); window._tazenyDuchDS = null; }
    skryjAsistencniPlochu();
    document.querySelectorAll('.nad-cilem').forEach(el => el.classList.remove('nad-cilem'));
    window._tazenaDestickaDS = null;
    window._tazeniAktivniDS = false;
}

document.addEventListener('pointermove', pokracujTazeniDS);
document.addEventListener('pointerup', ukonciTazeniDS);
document.addEventListener('pointercancel', ukonciTazeniDS);

window.pustNaRuku = function(e, cilovyTileId) {
    e.preventDefault();
    e.stopPropagation();
    if (!window.dragData) return;

    if (window.dragData.zdroj === 'odhoz') {
        const hrac = window.hraci[window.aktualniHrac];
        hrac.ruka.push({ id: window.dragData.tileId, predni: window.dragData.predni, zadni: window.dragData.zadni });
        window.docasnyOdhoz = null;
        window.dragData = null;
        zvukDokonceniPusteni();
        vykresliVse();
        return;
    }

    if (window.dragData.zdroj === 'deska') {
        const data = window.dragData;
        window.dragData = null;
        if (jeDestickaPuvodniVeSlove(data.slotIdx, data.tileId)) {
            zobrazZpravu(TEXT.nejdeVratitDoRuky);
            return;
        }
        const hrac = window.hraci[window.aktualniHrac];
        window.deska[data.slotIdx].pismena.splice(data.pozice, 1);
        const novaDesticka = { id: data.tileId, predni: data.predni, zadni: data.zadni };
        const noviIndex = hrac.ruka.findIndex(d => d.id === cilovyTileId);
        if (noviIndex === -1) hrac.ruka.push(novaDesticka);
        else hrac.ruka.splice(noviIndex, 0, novaDesticka);
        zvukDokonceniPusteni();
        vykresliVse();
        return;
    }

    if (window.dragData.zdroj !== 'ruka') { window.dragData = null; return; }
    const hrac = window.hraci[window.aktualniHrac];
    const zTileId = window.dragData.tileId;
    window.dragData = null;
    if (zTileId === cilovyTileId) return;

    const zIndex = hrac.ruka.findIndex(d => d.id === zTileId);
    if (zIndex === -1) return;
    const [tile] = hrac.ruka.splice(zIndex, 1);
    const noviIndex = hrac.ruka.findIndex(d => d.id === cilovyTileId);
    if (noviIndex === -1) { hrac.ruka.splice(zIndex, 0, tile); return; }
    hrac.ruka.splice(noviIndex, 0, tile);
    zvukDokonceniPusteni();
    vykresliVse();
};

window.pustDoOdhozu = function(e) {
    e.preventDefault();
    if (!window.dragData || window.dragData.zdroj !== 'ruka') { window.dragData = null; return; }
    if (window.docasnyOdhoz !== null) {
        zobrazZpravu(TEXT.kosJenJedna);
        window.dragData = null;
        return;
    }
    const hrac = window.hraci[window.aktualniHrac];
    const data = window.dragData;
    hrac.ruka = hrac.ruka.filter(d => d.id !== data.tileId);
    window.docasnyOdhoz = { tileId: data.tileId, pismeno: data.pismeno, predni: data.predni, zadni: data.zadni };
    window.dragData = null;
    zvukDokonceniPusteni();
    vykresliVse();
};

window.pustZpetDoRuky = function(e) {
    e.preventDefault();
    if (!window.dragData) return;
    if (window.dragData.zdroj === 'ruka') { window.dragData = null; return; } // už v ruce je, netřeba nic dělat

    if (window.dragData.zdroj === 'deska') {
        const data = window.dragData;
        window.dragData = null;
        if (jeDestickaPuvodniVeSlove(data.slotIdx, data.tileId)) {
            zobrazZpravu(TEXT.nejdeVratitDoRuky);
            return;
        }
        const hrac = window.hraci[window.aktualniHrac];
        window.deska[data.slotIdx].pismena.splice(data.pozice, 1);
        hrac.ruka.push({ id: data.tileId, predni: data.predni, zadni: data.zadni });
        zvukDokonceniPusteni();
        vykresliVse();
        return;
    }

    if (window.dragData.zdroj !== 'odhoz') { window.dragData = null; return; }
    const hrac = window.hraci[window.aktualniHrac];
    hrac.ruka.push({ id: window.dragData.tileId, predni: window.dragData.predni, zadni: window.dragData.zadni });
    window.docasnyOdhoz = null;
    window.dragData = null;
    zvukDokonceniPusteni();
    vykresliVse();
};

function odeberZeZdroje(data) {
    const hrac = window.hraci[window.aktualniHrac];
    if (data.zdroj === 'ruka') {
        hrac.ruka = hrac.ruka.filter(d => d.id !== data.tileId);
    } else if (data.zdroj === 'deska') {
        window.deska[data.slotIdx].pismena.splice(data.pozice, 1);
    } else if (data.zdroj === 'docasna') {
        window.docasneZony[data.slotIdx].splice(data.zonaIdx, 1);
    }
}

window.pustNaMezeru = function(e, slotIdx, pozice) {
    e.preventDefault();
    if (!window.dragData) return;
    const slot = window.deska[slotIdx];
    if (!slot) { window.dragData = null; return; }

    const data = window.dragData;
    const jePresunUvnitrStejnehoSlova = data.zdroj === 'deska' && data.slotIdx === slotIdx;
    if (!jePresunUvnitrStejnehoSlova && slot.pismena.length >= 6) {
        zobrazZpravu(TEXT.slovoMax6);
        window.dragData = null;
        return;
    }

    const vyrazenoStejne = (window.docasneZony[slotIdx] || []).some(z => z.pismeno === data.pismeno && z.tileId !== data.tileId);
    if (vyrazenoStejne) {
        zobrazZpravu(TEXT.praveVyrazeno);
        window.dragData = null;
        return;
    }

    if (data.zdroj === 'deska' && data.slotIdx !== slotIdx) {
        const zdrojSlot = window.deska[data.slotIdx];
        if (zdrojSlot.pismena.length <= 3) {
            zobrazZpravu(TEXT.slovoMin3Odebrat);
            window.dragData = null;
            return;
        }
        if (jeDestickaPuvodniVeSlove(data.slotIdx, data.tileId) && !smiOdebratPuvodni(data.slotIdx, data.tileId)) {
            zobrazZpravu(TEXT.zustatTri);
            window.dragData = null;
            return;
        }
    }

    let cilovaPozice = pozice;
    if (data.zdroj === 'deska' && data.slotIdx === slotIdx && data.pozice < pozice) {
        cilovaPozice = pozice - 1;
    }

    odeberZeZdroje(data);
    slot.pismena.splice(cilovaPozice, 0, { tileId: data.tileId, pismeno: data.pismeno, predni: data.predni, zadni: data.zadni });
    window.dragData = null;
    zvukDokonceniPusteni();
    vykresliVse();
};

function jeDestickaPuvodniVeSlove(slotIdx, tileId) {
    if (!window.tahSnapshot) return false;
    const puvodniSlot = window.tahSnapshot.deska[slotIdx];
    return !!(puvodniSlot && puvodniSlot.pismena.some(p => p.tileId === tileId));
}

function pocetPuvodnichZbyvajicich(slotIdx) {
    if (!window.tahSnapshot) return 999;
    const puvodniSlot = window.tahSnapshot.deska[slotIdx];
    if (!puvodniSlot) return 999;
    const soucasneIds = new Set(window.deska[slotIdx].pismena.map(p => p.tileId));
    let pocet = 0;
    puvodniSlot.pismena.forEach(p => { if (soucasneIds.has(p.tileId)) pocet++; });
    return pocet;
}

/**
 * Smí se tahle destička (je-li původní, tedy byla ve slově už na začátku tahu) teď odebrat/vyměnit?
 * Z původního slova musí vždy zůstat aspoň 3 jeho původní písmena.
 */
function smiOdebratPuvodni(slotIdx, tileId) {
    if (!jeDestickaPuvodniVeSlove(slotIdx, tileId)) return true;
    return pocetPuvodnichZbyvajicich(slotIdx) > 3;
}

function vyradPuvodniNeboVratNovou(slotIdx, destickaKOdebrani) {
    if (jeDestickaPuvodniVeSlove(slotIdx, destickaKOdebrani.tileId)) {
        window.docasneZony[slotIdx].push(destickaKOdebrani);
    } else {
        const hrac = window.hraci[window.aktualniHrac];
        hrac.ruka.push({ id: destickaKOdebrani.tileId, predni: destickaKOdebrani.predni, zadni: destickaKOdebrani.zadni });
    }
}

window.pustNaPismeno = function(e, slotIdx, pozice) {
    e.preventDefault();
    e.stopPropagation();
    if (!window.dragData) return;
    const data = window.dragData;
    if (data.zdroj === 'deska' && data.slotIdx === slotIdx && data.pozice === pozice) { window.dragData = null; return; }

    const slot = window.deska[slotIdx];
    const stara = slot.pismena[pozice];

    if (slot.pismena.length <= 3) {
        zobrazZpravu(TEXT.jenTriPridat);
        window.dragData = null;
        return;
    }

    if (!smiOdebratPuvodni(slotIdx, stara.tileId)) {
        zobrazZpravu(TEXT.zustatTriVymena);
        window.dragData = null;
        return;
    }

    if (data.pismeno === stara.pismeno) {
        zobrazZpravu(TEXT.stejnePismeno);
        window.dragData = null;
        return;
    }

    odeberZeZdroje(data);
    // Pozor: pokud jsme odebrali písmeno ze stejného slova PŘED touto pozicí, index se posunul
    let cilovaPozice = pozice;
    if (data.zdroj === 'deska' && data.slotIdx === slotIdx && data.pozice < pozice) {
        cilovaPozice = pozice - 1;
    }

    vyradPuvodniNeboVratNovou(slotIdx, { tileId: stara.tileId, pismeno: stara.pismeno, predni: stara.predni, zadni: stara.zadni });
    slot.pismena[cilovaPozice] = { tileId: data.tileId, pismeno: data.pismeno, predni: data.predni, zadni: data.zadni };
    window.dragData = null;
    zvukDokonceniPusteni();
    vykresliVse();
};

window.pustDoDocasneZony = function(e, slotIdx) {
    e.preventDefault();
    if (!window.dragData) return;
    const data = window.dragData;

    if (data.zdroj === 'ruka') {
        zobrazZpravu(TEXT.nejdeZahodit);
        window.dragData = null;
        return;
    }
    if (data.zdroj === 'deska') {
        const zdrojSlot = window.deska[data.slotIdx];
        if (zdrojSlot.pismena.length <= 3) {
            zobrazZpravu(TEXT.slovoMin3);
            window.dragData = null;
            return;
        }
        if (jeDestickaPuvodniVeSlove(data.slotIdx, data.tileId) && !smiOdebratPuvodni(data.slotIdx, data.tileId)) {
            zobrazZpravu(TEXT.zustatTri);
            window.dragData = null;
            return;
        }
        if (!jeDestickaPuvodniVeSlove(data.slotIdx, data.tileId)) {
            // Tuhle destičku jsi do slova vložil/a teprve během tohoto tahu - patří zpátky do ruky, ne do koše.
            odeberZeZdroje(data);
            const hrac = window.hraci[window.aktualniHrac];
            hrac.ruka.push({ id: data.tileId, predni: data.predni, zadni: data.zadni });
            window.dragData = null;
            zvukDokonceniPusteni();
            vykresliVse();
            return;
        }
    }
    if (data.zdroj === 'docasna' && data.slotIdx === slotIdx) { window.dragData = null; return; }

    odeberZeZdroje(data);
    window.docasneZony[slotIdx].push({ tileId: data.tileId, pismeno: data.pismeno, predni: data.predni, zadni: data.zadni });
    window.dragData = null;
    zvukDokonceniPusteni();
    vykresliVse();
};

window.potvrdTah = function() {
    if (!window.tahSnapshot) { dalsiHrac(); return; }

    // Povinné zahození - výjimka jen pokud v ruce žádné destičky nezbývají
    const hracNaTahu = window.hraci[window.aktualniHrac];
    if (hracNaTahu.ruka.length > 0 && window.docasnyOdhoz === null) {
        zobrazZpravu(TEXT.musisZahodit);
        return;
    }

    const zmenene = [];
    const beznaZmenaJenDesticek = [];
    window.deska.forEach((slot, idx) => {
        const puvodni = window.tahSnapshot.deska[idx];
        const puvodniTileIds = puvodni ? puvodni.pismena.map(p => p.tileId).join(',') : null;
        const nynejsiTileIds = slot ? slot.pismena.map(p => p.tileId).join(',') : null;
        if (puvodniTileIds === nynejsiTileIds) return; // s touto pozicí se opravdu nic nedělo

        const puvodniPismena = puvodni ? puvodni.pismena.map(p => p.pismeno).join('') : null;
        const nynejsiPismena = slot ? slot.pismena.map(p => p.pismeno).join('') : null;
        if (puvodniPismena === nynejsiPismena) {
            beznaZmenaJenDesticek.push(idx);
        } else {
            zmenene.push(idx);
        }
    });

    if (beznaZmenaJenDesticek.length > 0) {
        const jmeno = window.hraci[beznaZmenaJenDesticek[0]].jmeno;
        zobrazZpravu(TEXT.slovoBezeZmeny(jmeno));
        return;
    }

    if (zmenene.length === 0 && window.docasneZony.every(z => z.length === 0)) {
        const hracBezZmenySlova = window.hraci[window.aktualniHrac];
        sestavHtmlPosledniTah(hracBezZmenySlova, [], window.docasnyOdhoz ? window.docasnyOdhoz.pismeno : null);
        window.tahSnapshot = null;
        dalsiHrac();
        return;
    }

    for (const idx of zmenene) {
        const slot = window.deska[idx];
        if (!slot || slot.pismena.length < 3 || slot.pismena.length > 6) {
            zobrazZpravu(TEXT.slovoSpatnaDelka(window.hraci[idx].jmeno));
            return;
        }
        const pismena = slot.pismena.map(p => p.pismeno);
        if (!jeSlovoPlatne(pismena)) {
            zobrazZpravu(TEXT.slovoNeplatneU(pismena.join(''), window.hraci[idx].jmeno));
            return;
        }
    }

    let pocetVyrazenychTah = 0;
    let odhozenaPismena = [];
    if (window.docasnyOdhoz) odhozenaPismena.push(window.docasnyOdhoz.pismeno);
    window.docasneZony.forEach(zona => { zona.forEach(t => odhozenaPismena.push(t.pismeno)); pocetVyrazenychTah += zona.length; });
    window.pocetVyrazenych += pocetVyrazenychTah;
    if (pocetVyrazenychTah > 0) window.vyrazenaDesticka = TEXT.vyrazenoZTahu(pocetVyrazenychTah);

    const hrac = window.hraci[window.aktualniHrac];
    const casti = sestavCastiTahu(zmenene);
    sestavHtmlPosledniTah(hrac, casti, window.docasnyOdhoz ? window.docasnyOdhoz.pismeno : null);

    window.tahSnapshot = null;
    dalsiHrac();
};

/**
 * Sestaví pole částí tahu {text, slovo} - jedna položka pro každé změněné slovo v tomto tahu.
 * "slovo" je výsledné slovo (použije se pro proklik na význam), "text" je zobrazovaný popis
 * (např. "STARÉ→NOVÉ" nebo "+NOVÉ" u nově vyloženého slova).
 */
function sestavCastiTahu(zmeneneIdx) {
    return zmeneneIdx.map(idx => {
        const puvodni = window.tahSnapshot.deska[idx];
        const puvodniText = puvodni ? puvodni.pismena.map(p => p.pismeno).join('') : null;
        const noveText = window.deska[idx] ? window.deska[idx].pismena.map(p => p.pismeno).join('') : '';
        const text = puvodniText
            ? `<span class="slovo-puvodni">${puvodniText}</span><span class="slovo-sipka">→</span><span class="slovo-nove">${noveText}</span>`
            : `+<span class="slovo-nove">${noveText}</span>`;
        return { text, slovo: noveText || null };
    });
}

/**
 * Nastaví u hráče text historie tahu (každé změněné slovo je vlastní klikatelný
 * odkaz na proklik na význam) a ZVLÁŠŤ informaci o případné zahozené destičce
 * (ta se zobrazuje jinde v řádku, ne zamíchaná do textu). Sdílená funkce -
 * používá ji jak lidský hráč (hra.js), tak AI (ai.js).
 */
function sestavHtmlPosledniTah(hrac, casti, odhozenaDesticka) {
    hrac.posledniTah = casti.length === 0
        ? TEXT.bezeZmeny
        : casti.map(c => c.slovo
            ? `<span class="slovo-klik" data-slovo="${c.slovo}">${c.text}</span>`
            : c.text
          ).join(' ');
    hrac.posledniOdhoz = odhozenaDesticka || null;
}

window.zaraditSlovoNaRadku = function(slovoText) {
    if (typeof nactiOsobniSlovnik !== 'function') return;
    zobrazPotvrzeni(TEXT.zaraditOtazka(slovoText), TEXT.zaraditAno, () => {
        const data = nactiOsobniSlovnik();
        if (!data.povolena.includes(slovoText)) data.povolena.push(slovoText);
        data.zakazana = data.zakazana.filter(s => s !== slovoText);
        ulozOsobniSlovnik(data);
        vykresliVse();
        if (typeof upravitVysvetleniSlova === 'function') upravitVysvetleniSlova(slovoText);
    });
};

window.vratSlovoDoPuvodnihoStavu = function(slotIdx) {
    if (!window.tahSnapshot) return;
    const hrac = window.hraci[window.aktualniHrac];
    if (!hrac.jeClovek) return;

    const soucasnySlot = window.deska[slotIdx];
    if (soucasnySlot) {
        soucasnySlot.pismena.forEach(p => {
            if (!jeDestickaPuvodniVeSlove(slotIdx, p.tileId)) {
                hrac.ruka.push({ id: p.tileId, predni: p.predni, zadni: p.zadni });
            }
        });
    }

    const puvodniSlot = window.tahSnapshot.deska[slotIdx];
    window.deska[slotIdx] = puvodniSlot ? JSON.parse(JSON.stringify(puvodniSlot)) : null;
    window.docasneZony[slotIdx] = [];

    vykresliVse();
};

window.vratTah = function() {
    if (!window.tahSnapshot) return;
    zobrazPotvrzeni(TEXT.vratitTahOtazka, TEXT.vratitTahAno, () => {
        const hrac = window.hraci[window.aktualniHrac];
        window.deska = JSON.parse(JSON.stringify(window.tahSnapshot.deska));
        hrac.ruka = JSON.parse(JSON.stringify(window.tahSnapshot.ruka));
        hrac.slovoUmisteno = window.tahSnapshot.slovoUmisteno;
        window.docasneZony = window.deska.map(() => []);
        window.docasnyOdhoz = null;
        vykresliVse();
    });
};
