/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

// --- IKONY A POSTAVY HRÁČŮ (Hry Kráčmer / naseherna.cz) ---
// Hlava (ikona) - tři druhy hráčů, jen hlava bez těla, všechny stejně velké:
//   host       - nepřihlášený hráč: kolečko
//   prihlaseny - přihlášený hráč: kolečko s obličejem (oči a úsměv)
//   pocitac    - robot, za kterého hraje program: táž hlava, ale přes oči
//                tmavé hledí se dvěma světly (schváleno 2. 10. 2026)
// Postava - hlava + tělo, pro stupně vítězů a pro nástupiště na Nádraží.
// TĚLO MAJÍ VŠICHNI STEJNÉ - je to pořád figurka z naší deskové hry, jen
// za někoho hraje počítač. Liší se jedině hlava.
//
// Barvy jsou SVĚTLÉ odstíny barev hráčů, aby byl černý text na nich dobře
// čitelný. Stejný odstín má hlava i podbarvené pole se jménem hráče.
// Vnitřní prvky (oči, úsměv, hledí) jsou u všech černé.
//
// Je tu i IKONA OBTÍŽNOSTI - budík s ručičkou vlevo / nahoru / vpravo,
// stejný jako v horní liště her. Používá se všude, kde se obtížnost ukazuje
// (hry, Nádraží, okno s nastavením), aby to bylo pořád totéž.
//
// Použití:  ikonaHrace('prihlaseny', 'cervena')        -> <svg> hlava 22 px
//           postavaHrace('pocitac', 'zluta', 70)       -> <svg> postava 70 px vysoká
//           BARVY_HRACU_SVETLE.cervena                 -> barva pro podbarvení jména

// plné barvy z 3D projektů (desková hra)
const BARVY_HRACU = { cervena: '#C00D1E', zelena: '#00AE42', zluta: '#F4EE2A', modra: '#0A2989',
// Dáma a Šachy nehrají za čtyři barvy, ale za bílé a černé kameny. Bez
// těchhle řádků vycházela postavička na nástupišti vždycky šedá, protože
// se barva "white" / "black" v seznamu nenašla.
    white: '#FFFFFF', black: '#1A1A1A', w: '#FFFFFF', b: '#1A1A1A' };
// světlé odstíny pro web - černý text je na nich dobře čitelný
const BARVY_HRACU_SVETLE = { cervena: '#F5A3A9', zelena: '#8EDBAA', zluta: '#F8F28C', modra: '#A7B6EC',
// bílý a černý hráč; černá je tu světlejší než kámen na desce, aby byl na
// postavičce vidět obrys i obličej
    white: '#FFFFFF', black: '#8A8A8A', w: '#FFFFFF', b: '#8A8A8A',
// kovově šedá: robot na nástupišti, který nehraje za žádnou barvu
    seda: '#CBD3DC',
// pleťová: hráč ve hře, kde se hraje sám za sebe a barvy se nerozdávají (Sudoku, Pinball);
// odstín podle akrylové barvy PLEŤOVÁ, kterou Lada používá na figurky
    pletova: '#FDCBA6' };
const CERNA = '#1a1a1a';

function hlavaObsah(typ, b) {
    // Počítač: stejná kulatá hlava, jen přes oči tmavé hledí se dvěma světly.
    // Žádná anténka ani uši - to je představa robota z doby před dvaceti lety.
    if (typ === 'pocitac') {
        return (
            `<circle cx="12" cy="13" r="8.6" fill="${b}" stroke="${CERNA}" stroke-width="0.9"/>` +
            `<path d="M4.1 11.1a8.6 8.6 0 0 1 15.8 0v2.1a2 2 0 0 1-2 2H6.1a2 2 0 0 1-2-2z" fill="${CERNA}"/>` +
            `<circle cx="9.2" cy="12.3" r="1.25" fill="${b}"/>` +
            `<circle cx="14.8" cy="12.3" r="1.25" fill="${b}"/>`
        );
    }
    let s = `<circle cx="12" cy="13" r="8.6" fill="${b}" stroke="${CERNA}" stroke-width="0.9"/>`;
    if (typ === 'prihlaseny') {
        s += `<circle cx="9" cy="11.2" r="1.3" fill="${CERNA}"/>` +
             `<circle cx="15" cy="11.2" r="1.3" fill="${CERNA}"/>` +
             `<path d="M8.2 14.8c2.1 2.6 5.5 2.6 7.6 0" fill="none" stroke="${CERNA}" stroke-width="1.5" stroke-linecap="round"/>`;
    }
    return s;
}

const NAZVY_TYPU = { host: 'player', prihlaseny: 'player', pocitac: 'robot' };

// Hlava - pro tabulky, seznamy hráčů.
function ikonaHrace(typ, barva, velikost) {
    const b = BARVY_HRACU_SVETLE[barva] || '#ddd';
    const px = velikost || 22;
    return `<svg class="ikona-hrace" width="${px}" height="${px}" viewBox="0 0 24 24" role="img" aria-label="${NAZVY_TYPU[typ] || ''}">${hlavaObsah(typ, b)}</svg>`;
}

// Celá postava (hlava + tělo) - pro stupně vítězů a pro nástupiště.
// Tělo je u člověka i u počítače totéž, liší se jen hlava.
function postavaHrace(typ, barva, vyska) {
    const b = BARVY_HRACU_SVETLE[barva] || '#ddd';
    const h = vyska || 64;
    const o = `stroke="${CERNA}" stroke-width="0.9"`;
    const telo =
        `<rect x="2.4" y="23.4" width="3.4" height="10.6" rx="1.7" fill="${b}" ${o}/>` +             // ruce
        `<rect x="18.2" y="23.4" width="3.4" height="10.6" rx="1.7" fill="${b}" ${o}/>` +
        `<path d="M6 34.4V25.6a3.6 3.6 0 0 1 3.6-3.6h4.8a3.6 3.6 0 0 1 3.6 3.6v8.8z" fill="${b}" ${o}/>` + // trup
        `<rect x="7.3" y="34.4" width="4.1" height="5.2" rx="1.3" fill="${b}" ${o}/>` +              // nohy
        `<rect x="12.6" y="34.4" width="4.1" height="5.2" rx="1.3" fill="${b}" ${o}/>`;
    // tělo se kreslí první, hlava přes něj
    return `<svg class="postava-hrace" height="${h}" width="${Math.round(h * 24 / 40)}" viewBox="0 0 24 40" role="img" aria-label="${NAZVY_TYPU[typ] || ''}">${telo}${hlavaObsah(typ, b)}</svg>`;
}

// --- obtížnost: budík s ručičkou (lehké vlevo, střední nahoru, těžké vpravo) ---
// Schováno do vlastní funkce, aby se názvy uvnitř nepotkaly s těmi, které
// si stejně pojmenovala některá hra. Ven jde jedině ikonaObtiznosti().
var ikonaObtiznosti = (function () {
    const RUCICKA = { 'Lehké': [5, 10.5], 'Střední': [12, 5.5], 'Těžké': [19, 10.5] };
    const VYPLN = {
        'Lehké': '',
        'Střední': 'M12 14.5H1.5A10.5 10.5 0 0 1 12 4z',
        'Těžké': 'M1.5 14.5a10.5 10.5 0 0 1 21 0z',
    };
    return function (obtiznost, sirka) {
        const [x, y] = RUCICKA[obtiznost] || RUCICKA['Střední'];
        const px = sirka || 22;
        const nazev = (typeof TEXT !== 'undefined' && TEXT.obtiznosti[obtiznost]) || '';
        return `<svg class="ico-budik" width="${px}" height="${Math.round(px * 16 / 24)}" viewBox="0 0 24 16" role="img" aria-label="Difficulty: ${nazev}">` +
               `<path class="vypln" d="${VYPLN[obtiznost] || ''}"/>` +
               `<path class="oblouk" d="M1.5 14.5a10.5 10.5 0 0 1 21 0z"/>` +
               `<line class="rucicka" x1="12" y1="14.5" x2="${x}" y2="${y}"/>` +
               `<circle class="stred" cx="12" cy="14.5" r="1.3"/></svg>`;
    };
})();
