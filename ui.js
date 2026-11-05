/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

/* --- KRACMER SWAP: okna, ovládací prvky stránky a otáčení na telefonu ---
   Logika hry je v game.js, ai.js a draw.js; tady je jen to, co hru obklopuje.

   Proti české verzi odsud vypadlo napojení na web: přihlášení, hodnocení,
   analytika, souhlas s cookies, zápis partií a sdílené závěrečné okno
   (spolecne/zaver.js). Závěrečné okno si proto hra kreslí sama a význam
   slova se nebere z PHP, ale ze souboru dictionary/definitions.json. */

const VERZE = '1.1 (5 Nov 2026)';

const IKONA_OK = '<svg class="ico" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const IKONA_KNIHA = '<svg class="ico" viewBox="0 0 24 24"><path d="M3 5c3-1.3 6-1.3 9 .5v14c-3-1.8-6-1.8-9-.5z"/><path d="M21 5c-3-1.3-6-1.3-9 .5v14c3-1.8 6-1.8 9-.5z"/></svg>';

function otevriOkno(id) { const o = document.getElementById(id); if (o) o.classList.add('otevrene'); }
function zavriOkno(id) { const o = document.getElementById(id); if (o) o.classList.remove('otevrene'); }

/* ---------- okna vytvářená za běhu ---------- */
function vytvorOkno(id) {
    const stary = document.getElementById(id);
    if (stary) stary.remove();
    const overlay = document.createElement('div');
    overlay.id = id;
    overlay.className = 'overlay otevrene';
    const okno = document.createElement('div');
    okno.className = 'okno';
    overlay.appendChild(okno);
    document.getElementById('stranka').appendChild(overlay);
    return { overlay, okno };
}

function tlacitko(text, ikona, trida) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tlacitko' + (trida ? ' ' + trida : '');
    b.innerHTML = (ikona || '') + '<span></span>';
    b.querySelector('span').textContent = text;
    return b;
}

// Hláška s jedním tlačítkem OK (náhrada za alert).
window.zobrazZpravu = function (text, callback) {
    const { overlay, okno } = vytvorOkno('zprava-overlay');
    const p = document.createElement('p');
    p.className = 'zprava-text';
    p.textContent = text;
    okno.appendChild(p);
    const ok = tlacitko('OK', IKONA_OK, 'plne ok');
    const zavrit = () => { overlay.remove(); if (typeof callback === 'function') callback(); };
    ok.onclick = zavrit;
    okno.appendChild(ok);
    overlay.onclick = e => { if (e.target === overlay) zavrit(); };
};

// Ano / Ne - jen pro nevratné akce (vrácení tahu, výměna ruky, nová hra).
function zobrazPotvrzeni(text, textAno, callbackAno) {
    const { overlay, okno } = vytvorOkno('potvrzeni-overlay');
    const p = document.createElement('p');
    p.className = 'zprava-text';
    p.textContent = text;
    okno.appendChild(p);
    const rada = document.createElement('div');
    rada.className = 'potvrzeni-tlacitka';
    const ne = tlacitko(TEXT.zrusit, '', '');
    ne.onclick = () => overlay.remove();
    const ano = tlacitko(textAno, IKONA_OK, 'hlavni');
    ano.onclick = () => { overlay.remove(); callbackAno(); };
    rada.appendChild(ne);
    rada.appendChild(ano);
    okno.appendChild(rada);
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
}

window.potvrdNovouHru = function () {
    const spust = () => window.spustHru(window.hraci.length, window.obtiznostAI, window.mojeBarvaDS);
    // bez jediného tahu není co zahazovat
    if (window.hraSkoncila || !window.hraci.some(h => h.slovoUmisteno)) { spust(); return; }
    zobrazPotvrzeni(TEXT.novaHraOtazka, TEXT.novaHraAno, spust);
};

/* ---------- význam slova (klepnutí na poslední zahrané slovo) ----------
   Výklady jsou v dictionary/definitions.js (534 kB). Při startu se
   nenačítají - hra je nepotřebuje a zdržovaly by. Dotáhnou se až tady,
   při prvním dotazu na význam, a pak zůstanou v paměti.

   Soubor se připojí jako <script>, ne přes fetch(). Fetch() prohlížeč
   odmítne, když je stránka otevřená přímo ze složky (file://), a hra by
   pak bez serveru význam slova neukázala. (5. 11. 2026) */
let _vykladySlib = null;

function nactiVyklady() {
    if (window.VYKLADY_DATA) return Promise.resolve(window.VYKLADY_DATA);
    if (!_vykladySlib) {
        _vykladySlib = new Promise((hotovo, chyba) => {
            const s = document.createElement('script');
            s.src = 'dictionary/definitions.js';
            s.onload = () => {
                if (window.VYKLADY_DATA) hotovo(window.VYKLADY_DATA);
                else chyba(new Error('definitions.js se načetl, ale nic nenastavil'));
            };
            s.onerror = () => { _vykladySlib = null; s.remove(); chyba(new Error('definitions.js se nepodařilo načíst')); };
            document.head.appendChild(s);
        });
    }
    return _vykladySlib;
}

window.zobrazVyznamSlova = function (slovo) {
    if (!slovo) return;
    const { overlay, okno } = vytvorOkno('vyznam-overlay');
    const h = document.createElement('h2');
    h.textContent = slovo;
    okno.appendChild(h);
    const text = document.createElement('p');
    text.className = 'definice-text';
    okno.appendChild(text);
    const zdroj = document.createElement('p');
    zdroj.className = 'popisek zdroj-odznak';
    zdroj.hidden = true;
    okno.appendChild(zdroj);

    // Wiktionary místo českého výkladového slovníku - je anglicky, zdarma
    // a má i slova, která v naší sadě nejsou.
    const hledat = document.createElement('div');
    hledat.className = 'radek-tlacitek';
    hledat.hidden = true;
    hledat.innerHTML =
        '<a class="tlacitko maly" target="_blank" rel="noopener noreferrer" href="https://en.wiktionary.org/wiki/' +
        encodeURIComponent(slovo.toLowerCase()) + '">' + IKONA_KNIHA + '<span>' + TEXT.wiktionary + '</span></a>';
    okno.appendChild(hledat);

    const rada = document.createElement('div');
    rada.className = 'radek-tlacitek';
    okno.appendChild(rada);

    const zavrit = () => overlay.remove();
    const osobni = nactiOsobniSlovnik();
    const jeVlastni = osobni.povolena.includes(slovo);
    const vlastniText = osobni.vysvetleni[slovo];

    if (jeVlastni) {
        const b = tlacitko(vlastniText ? TEXT.upravitVysvetleni : TEXT.pridatVysvetleni, '', 'maly');
        b.onclick = () => upravitVysvetleniSlova(slovo, () => window.zobrazVyznamSlova(slovo));
        rada.appendChild(b);
    }
    const vyradit = tlacitko(TEXT.vyradit, '<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>', 'maly');
    vyradit.onclick = () => {
        const d = nactiOsobniSlovnik();
        if (!d.zakazana.includes(slovo)) d.zakazana.push(slovo);
        d.povolena = d.povolena.filter(s => s !== slovo);
        delete d.vysvetleni[slovo];
        ulozOsobniSlovnik(d);
        text.textContent = TEXT.zarazenoMeziZakazana;
        zdroj.hidden = true; hledat.hidden = true;
        vyradit.remove();
        if (typeof vykresliVse === 'function') vykresliVse();
    };
    rada.appendChild(vyradit);

    const ok = tlacitko('OK', IKONA_OK, 'plne ok');
    ok.onclick = zavrit;
    okno.appendChild(ok);
    overlay.onclick = e => { if (e.target === overlay) zavrit(); };

    if (vlastniText) {
        text.textContent = vlastniText;
        zdroj.textContent = TEXT.tvojeVysvetleni;
        zdroj.hidden = false;
        return;
    }
    text.textContent = TEXT.hledamVyznam;
    nactiVyklady()
        .then(vyklady => {
            const v = vyklady[slovo.toLowerCase()];
            if (v) {
                text.textContent = v;
                zdroj.textContent = TEXT.zdrojSlovnik;
                zdroj.hidden = false;
            } else {
                text.textContent = jeVlastni ? TEXT.vlastniBezVysvetleni : TEXT.vyznamNeznamy;
                hledat.hidden = false;
            }
        })
        .catch(() => {
            text.textContent = TEXT.vykladyNedostupne;
            hledat.hidden = false;
        });
};

/* ---------- měření výšky a otáčení na telefonu ---------- */
// Stránka hry se nesmí rolovat: výška se měří v JS (nikdy `vh`).
// Telefon na výšku: celá hra se otočí o 90° a pozná se tím šířka pro 8 destiček v ruce.
(function () {
    const HRANICE_SIRKY = 700;
    function prepocitej() {
        if (window._aiTahBezi) return;   // dokud hraje počítač, rozměry se nemění (viz ai.js)
        const st = document.getElementById('stranka');
        const vv = window.visualViewport;
        const w = vv ? vv.width : window.innerWidth;
        const h = vv ? vv.height : window.innerHeight;
        document.documentElement.style.setProperty('--okno-v', h + 'px');
        document.body.classList.toggle('nizke', Math.min(w, h) < 520 || (h > w && w < HRANICE_SIRKY));
        if (h > w && w < HRANICE_SIRKY) {
            document.body.classList.add('app-otoceno');
            st.style.width = h + 'px'; st.style.height = w + 'px';
        } else {
            document.body.classList.remove('app-otoceno');
            st.style.width = ''; st.style.height = '';
        }
        if (typeof window.prepocitejVelikostDesticekDS === 'function') window.prepocitejVelikostDesticekDS(true);
    }
    ['resize', 'orientationchange'].forEach(u => window.addEventListener(u, () => { prepocitej(); setTimeout(prepocitej, 350); }));
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', prepocitej);
        window.visualViewport.addEventListener('scroll', prepocitej);
    }
    document.addEventListener('cela-obrazovka-zmena', () => setTimeout(prepocitej, 200));
    window.prepocitejOtoceniDS = prepocitej;
    prepocitej();
    setTimeout(prepocitej, 400);
})();

/* ---------- tlačítka stránky ---------- */
window.obnovChipObtiznosti = function () {
    const o = window.obtiznostAI || 'Střední';
    const t = document.getElementById('text-obtiznosti');
    if (t) t.textContent = TEXT.obtiznosti[o] || o;
    const i = document.getElementById('ikona-obtiznosti');
    if (i && typeof ikonaObtiznosti === 'function') i.innerHTML = ikonaObtiznosti(o, 22);
};

document.getElementById('btn-nova-hra').addEventListener('click', () => window.potvrdNovouHru());
document.getElementById('btn-nastaveni').addEventListener('click', () => window.otevriNastaveni());
document.getElementById('chip-obtiznost').addEventListener('click', () => window.otevriNastaveni());
document.getElementById('btn-napoveda').addEventListener('click', () => otevriOkno('napoveda-overlay'));
document.getElementById('btn-nastaveni-ok').addEventListener('click', () => window.zavriNastaveni());
document.getElementById('nastaveni-overlay').addEventListener('click', e => {
    if (e.target.id === 'nastaveni-overlay') window.zavriNastaveni();
});
document.querySelectorAll('[data-zavrit]').forEach(b => b.addEventListener('click', () => {
    const o = b.closest('.overlay'); if (o) o.classList.remove('otevrene');
}));
document.querySelectorAll('#napoveda-overlay').forEach(o => o.addEventListener('click', e => {
    if (e.target === o) o.classList.remove('otevrene');
}));
document.querySelectorAll('#nastaveni-overlay [data-pocet]').forEach(b =>
    b.addEventListener('click', () => window.vyberPocetHracu(parseInt(b.dataset.pocet, 10))));
document.querySelectorAll('#nastaveni-overlay [data-obtiznost]').forEach(b =>
    b.addEventListener('click', () => window.vyberObtiznost(b.dataset.obtiznost)));
document.querySelectorAll('#nastaveni-overlay [data-barva]').forEach(b =>
    b.addEventListener('click', () => window.vyberBarvu(b.dataset.barva)));

/* ---------- závěrečné okno ----------
   Na webu ho kreslí spolecne/zaver.js stejně pro všechny hry. Samostatná
   verze ho má tady: nadpis, shrnutí, stupně vítězů a dvě tlačítka. */
function escapujDS(t) { const e = document.createElement('span'); e.textContent = t == null ? '' : t; return e.innerHTML; }

window.zobrazZaverDS = function () {
    const poradi = window.konecnePoradiDS || [];
    if (!poradi.length) return;
    const ja = poradi.find(h => h.jeClovek);
    const misto = poradi.indexOf(ja) + 1;
    const vitez = poradi[0];

    const plocha = document.getElementById('podium-plocha');
    if (plocha && typeof htmlPodiumSloupce === 'function') plocha.innerHTML = htmlPodiumSloupce();

    const okno = document.querySelector('#vysledky-overlay .okno');
    if (okno) okno.classList.toggle('bez-vyhry', misto !== 1);
    const nadpis = document.querySelector('#vysledky-overlay h2');
    if (nadpis) nadpis.textContent = misto === 1 ? TEXT.vyhralJsi : TEXT.konecHry;
    const shrnuti = document.querySelector('#vysledky-overlay .zaver-shrnuti');
    if (shrnuti) {
        shrnuti.innerHTML = vitez.jeClovek
            ? TEXT.shrnutiVyhra
            : TEXT.shrnutiProhra(escapujDS(vitez.jmeno), misto);
    }
    otevriOkno('vysledky-overlay');
};

document.getElementById('btn-zaver-zavrit').addEventListener('click', () => zavriOkno('vysledky-overlay'));
document.getElementById('btn-zaver-znovu').addEventListener('click', () => {
    zavriOkno('vysledky-overlay');
    window.spustHru(window.hraci.length, window.obtiznostAI, window.mojeBarvaDS);
});

/* ---------- celá obrazovka ----------
   Tlačítko se ukáže jen tam, kde to prohlížeč umí. iPhone to neumí, tam
   zůstane schované a pomůže si hru přidat na plochu. */
(function () {
    const tl = document.getElementById('chip-cela');
    if (!tl) return;
    const e = document.documentElement;
    if (!(e.requestFullscreen || e.webkitRequestFullscreen)) return;
    tl.hidden = false;
    function obnov() {
        tl.classList.toggle('aktivni', !!(document.fullscreenElement || document.webkitFullscreenElement));
        document.dispatchEvent(new Event('cela-obrazovka-zmena'));
    }
    tl.addEventListener('click', () => {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else {
            (e.requestFullscreen || e.webkitRequestFullscreen).call(e);
        }
    });
    document.addEventListener('fullscreenchange', obnov);
    document.addEventListener('webkitfullscreenchange', obnov);
})();

document.getElementById('verze').textContent = TEXT.verze + VERZE;

nactiSlovniky();
