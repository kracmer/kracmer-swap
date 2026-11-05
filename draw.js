/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

// --- VYKRESLOVÁNÍ (Doplň slovo) ---

// Responzivní velikost destiček - stejný princip jako u Křížem krážem: neměří se
// šířka obrazovky, ale SKUTEČNĚ dostupné místo v řádku ruky, a z toho se dopočítá
// jak velikost destičky, tak (poměrně) velikost písma na ní.
//
// DVĚ ODDĚLENÉ velikosti/proměnné - destičky v RUCE (--tile-size-ruka) mohou být
// na širokém displeji o dost větší, protože ruka má teď víc místa (viz panel ruky
// v CSS); destičky NA DESCE/VE SLOVECH (--tile-size) zůstávají menší a kompaktní
// (strop MAX_DESTICKA_DESKA_DS), ať slova na desce nejsou zbytečně obří jen proto,
// že je široký monitor. Dřív sdílely obě jednu proměnnou, což zvětšovalo zbytečně
// i slova na desce spolu s rukou.
const PISMO_PODIL_DESTICKY_DS = 0.8;   // písmo 0,8 P - schválený vzor destiček webu
const MEZERA_RUKA_DS = 6; // musí odpovídat "gap" v .ruka-desticky (CSS)
const MIN_DESTICKA_DS = 24;
const MAX_DESTICKA_DS = 50;
const MIN_DESTICKA_DESKA_DS = 30;
const MAX_DESTICKA_DESKA_DS = 42; // původní (menší) strop - jen pro desku/slova
const POCET_DESTICEK_RUKY_DS = 8;


const IKONY_DS = {
    kos: '<svg class="ico" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    ano: '<svg class="ico" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    zpet: '<svg class="ico" viewBox="0 0 24 24"><path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3"/></svg>',
    vymena: '<svg class="ico" viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4"/></svg>'
};

let _klicRozmeruDS = null;
function nastavVelikostDS(s) {
    const r = document.documentElement.style;
    r.setProperty('--tile-size-ruka', s + 'px');
    r.setProperty('--tile-font-ruka', Math.round(s * PISMO_PODIL_DESTICKY_DS) + 'px');
    r.setProperty('--tile-size', s + 'px');
    r.setProperty('--tile-font', Math.round(s * PISMO_PODIL_DESTICKY_DS) + 'px');
}

/**
 * Velikost destiček (v ruce i na desce stejná). Nejdřív se vezme největší, jaká se
 * vejde v šířce ruky (8 destiček vedle sebe + koš), a pak se zmenšuje, dokud se do
 * svého místa nevejde i svislá část: přehled hráčů, 4 slova a ruka. Stránka hry se
 * nesmí rolovat, takže výška je tvrdé omezení.
 */
function prepocitejVelikostDesticekDS(vynutit) {
    if (window._aiTahBezi) return;   // dokud hraje počítač, velikost se nepřepočítává (viz ai.js)

    const stranka = document.getElementById('stranka');
    const panel = document.getElementById('ruka-panel');
    const rost = document.querySelector('.oblast-rostouci');
    if (!stranka || !panel || !rost) return;
    const dostupnaSirka = panel.clientWidth || window.innerWidth;
    const presahuje = () => rost.scrollHeight > rost.clientHeight + 1 || stranka.scrollHeight > stranka.clientHeight + 1;

    // Velikost se od začátku nepočítá znovu při každém překreslení (destičky by
    // poskakovaly), ale jen když se změní rozměry. Během hry ale roste přehled
    // hráčů (přibývají odznáčky s posledními tahy), takže se navíc POKAŽDÉ
    // ověří, jestli se všechna slova ještě vejdou - a když ne, destičky se
    // doladí. Spodní slovo se tak nikdy neschová pod okraj.
    const klic = [dostupnaSirka, stranka.clientHeight, window.hraci.length, document.body.className].join('x');
    let s;
    if (!vynutit && klic === _klicRozmeruDS) {
        if (!presahuje()) return;
        s = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--tile-size'), 10) || MAX_DESTICKA_DS;
    } else {
        _klicRozmeruDS = klic;
        const vnitrniOdsazeni = 16;   // padding panelu ruky
        const rezervaNaKos = 60;      // mezera + koš vedle destiček
        const mezeryCelkem = (POCET_DESTICEK_RUKY_DS - 1) * MEZERA_RUKA_DS;
        const zeSirky = Math.floor((dostupnaSirka - vnitrniOdsazeni - rezervaNaKos - mezeryCelkem) / POCET_DESTICEK_RUKY_DS);
        s = Math.max(MIN_DESTICKA_DS, Math.min(MAX_DESTICKA_DS, zeSirky));
        nastavVelikostDS(s);
    }
    while (s > MIN_DESTICKA_DS && presahuje()) { s--; nastavVelikostDS(s); }
}
window.prepocitejVelikostDesticekDS = prepocitejVelikostDesticekDS;

let _casovacPrepoctuDS = null;
function naplanujPrepocetDS() {
    clearTimeout(_casovacPrepoctuDS);
    _casovacPrepoctuDS = setTimeout(prepocitejVelikostDesticekDS, 200);
}
window.addEventListener('resize', naplanujPrepocetDS);
if (window.visualViewport) window.visualViewport.addEventListener('resize', naplanujPrepocetDS);

/**
 * Písmeno CH je na destičce zapsané jako dva znaky, ale v abecedě/slově se počítá
 * jako jedno - proto se v zobrazení zúží a přiblíží k sobě (obalením do vlastního
 * <span>, aby to neovlivnilo velikost/okraj samotné destičky, jen vzhled textu).
 */
function htmlPismenoDS(text) {
    return text.length > 1 ? `<span class="pismeno-ch">${text}</span>` : text;
}

/**
 * Obecná siluetka postavy (jako typický "generický profilový obrázek"), obarvená
 * podle barvy daného hráče - stejná ikona jako u Křížem krážem (sjednocený vzhled).
 */
function typHraceDS(h) {
    // Na webu se rozlišoval přihlášený hráč (hlavička) od nepřihlášeného
    // (prázdné kolečko). Samostatná verze účty nemá, takže člověk dostane
    // hlavičku vždycky. (5. 11. 2026)
    return h.jeClovek ? 'prihlaseny' : 'pocitac';
}
// Barvu hráče určuje rozdělení pro právě rozehranou partii (viz spustHru) -
// hráč má tu, kterou si vybral v Nastavení.
function barvaHraceDS(idx) {
    const barvy = window.barvyHracuDS || BARVY_KLICE_DS;
    return barvy[idx % barvy.length];
}
function symbolHrace(idx) {
    const h = window.hraci[idx];
    return postavaHrace(typHraceDS(h), barvaHraceDS(idx), 56);
}

function vykresliVse() {
    vykresliHlavicku();
    vykresliDesku();
    vykresliOvladani();
    prepocitejVelikostDesticekDS();
}

function vykresliHlavicku() {
    const el = document.getElementById('hlavicka-hry');
    if (window.hraSkoncila) { el.innerHTML = ''; return; }
    const hracNaTahu = window.hraci[window.aktualniHrac];
    // Barevná destička se jménem je ve všech řádcích stejně široká (ikony tak
    // zůstanou pod sebou) a řídí se nejdelším jménem - přezdívka přihlášeného
    // hráče se do ní musí vejít celá.
    const nejdelsiJmeno = Math.max(3, ...window.hraci.map(h => (h.jmeno || '').length));
    el.style.setProperty('--sirka-jmena', `min(260px, calc(42px + ${(nejdelsiJmeno * 1.15).toFixed(2)}ch))`);
    el.style.setProperty('--sirka-jmena-nizke', `min(170px, calc(34px + ${(nejdelsiJmeno * 1.05).toFixed(2)}ch))`);
    const prehled = window.hraci.map(h =>
        `<div class="hrac-prehled ${h.index === window.aktualniHrac ? 'na-tahu' : ''} ${h.dokoncil ? 'dokoncil' : ''}">
            <div class="hrac-jmeno" style="background:${BARVY_HRACU_SVETLE[barvaHraceDS(h.index)] || '#e2e8f0'}"><span class="hrac-ikona">${ikonaHrace(typHraceDS(h), barvaHraceDS(h.index), 16)}</span><span class="hrac-text">${h.jmeno}</span>${h.dokoncil ? IKONY_DS.ano : ''}</div>
            <div class="hrac-cisla">${h.ruka.length} + ${h.hromadka.length}</div>
            <div class="hrac-posledni-tah">${h.posledniTah || ''}</div>
        </div>`
    ).join('');

    el.innerHTML = `<div class="hraci-prehledy">${prehled}</div>
        <div class="stav-vyrazenych">${IKONY_DS.kos} ${TEXT.zahozeno}${window.pocetVyrazenych}${hracNaTahu && !hracNaTahu.jeClovek && !window.hraSkoncila ? ` · ${TEXT.premysli(hracNaTahu.jmeno)}` : ''}</div>`;

    el.querySelectorAll('.slovo-klik').forEach(span => {
        span.onclick = () => window.zobrazVyznamSlova(span.dataset.slovo);
    });
}

function jeToMujTahNaUpravu(idx, hrac) {
    return hrac.jeClovek && hrac.slovoUmisteno;
}

// Zjistí, jestli se dané slovo (řádek) od začátku tahu vůbec změnilo -
// používá se k tomu, aby se tlačítko "vrátit" zobrazovalo jen tam, kde má
// co vracet.
function bylRadekZmenen(idx) {
    if ((window.docasneZony[idx] || []).length > 0) return true;
    if (!window.tahSnapshot) return false;
    const puvodni = window.tahSnapshot.deska[idx];
    const soucasny = window.deska[idx];
    if (!puvodni || !soucasny) return puvodni !== soucasny;
    if (puvodni.pismena.length !== soucasny.pismena.length) return true;
    for (let i = 0; i < puvodni.pismena.length; i++) {
        if (puvodni.pismena[i].tileId !== soucasny.pismena[i].tileId) return true;
    }
    return false;
}

function vykresliDesku() {
    const el = document.getElementById('herni-deska');
    el.innerHTML = '';
    const hrac = window.hraci[window.aktualniHrac];

    window.deska.forEach((slot, idx) => {
        const radek = document.createElement('div');
        radek.className = 'slovo-radek';

        const pismenaWrap = document.createElement('div');
        pismenaWrap.className = 'slot-pismena';

        // Upravitelný je KAŽDÝ řádek (kterékoli slovo na desce), dokud je na
        // tahu člověk, který už začal svůj tah - to je základní mechanika
        // hry (na svém tahu smíš upravit libovolné slovo, ne jen "svoje").
        const muzeUpravovat = jeToMujTahNaUpravu(idx, hrac);
        const jeToMujRadekVeStavbe = !slot && idx === window.aktualniHrac && hrac.jeClovek && !hrac.slovoUmisteno;
        let slovoKZarazeni = null; // nastaví se na text slova, pokud je aktuálně neplatné (nabídne se tlačítko Zařadit)

        if (jeToMujRadekVeStavbe) {
            if (window.vyberStavby.length === 0) {
                pismenaWrap.innerHTML = `<span class="prazdny-slot">${TEXT.klikejNaPismena}</span>`;
            } else {
                window.vyberStavby.forEach((v, i) => {
                    const tile = document.createElement('div');
                    tile.className = 'tile-plastic tile-stavba klikatelne';
                    tile.innerHTML = htmlPismenoDS(v.pismeno);
                    tile.title = TEXT.klikniProOdebrani;
                    tile.onclick = () => window.odeberZeStavby(i);
                    pismenaWrap.appendChild(tile);
                });
                const pismenaStavby = window.vyberStavby.map(v => v.pismeno);
                const platneStavby = jeSlovoPlatne(pismenaStavby);
                radek.classList.add(platneStavby ? 'slovo-platne' : 'slovo-neplatne');
                if (!platneStavby && pismenaStavby.length >= 3) slovoKZarazeni = pismenaStavby.join('');
            }
        } else if (!slot) {
            pismenaWrap.innerHTML = `<span class="prazdny-slot">${TEXT.prazdne}</span>`;
        } else {
            pismenaWrap.appendChild(vytvorMezeru(idx, 0, muzeUpravovat));

            slot.pismena.forEach((p, pIdx) => {
                const tile = document.createElement('div');
                tile.className = 'tile-plastic tile-na-desce';
                if (window.posledniAiZmena && window.posledniAiZmena.slotIdx === idx) tile.classList.add('prave-zmeneno');
                if (window.aiZvyrazneniCervene && window.aiZvyrazneniCervene.slotIdx === idx && window.aiZvyrazneniCervene.pozice.includes(pIdx)) tile.classList.add('ai-cervena');
                if (window.aiZvyrazneniZelene && window.aiZvyrazneniZelene.slotIdx === idx && window.aiZvyrazneniZelene.pozice.includes(pIdx)) tile.classList.add('ai-zelena');
                if (muzeUpravovat && !jeDestickaPuvodniVeSlove(idx, p.tileId)) tile.classList.add('tile-nove-pridana');
                tile.innerHTML = htmlPismenoDS(p.pismeno);
                tile.dataset.slotIdx = idx;
                tile.dataset.pozice = pIdx;
                if (muzeUpravovat) {
                    tile.classList.add('tazitelne', 'cil-tazeni-pismeno');
                    tile.onpointerdown = (e) => window.zacniTazeniDS(e, 'deska', { slotIdx: idx, pozice: pIdx, tileId: p.tileId, pismeno: p.pismeno, predni: p.predni, zadni: p.zadni });
                }
                pismenaWrap.appendChild(tile);

                pismenaWrap.appendChild(vytvorMezeru(idx, pIdx + 1, muzeUpravovat));
            });

            const pismena = slot.pismena.map(p => p.pismeno);
            const platne = jeSlovoPlatne(pismena);
            radek.classList.add(platne ? 'slovo-platne' : 'slovo-neplatne');
            if (!platne && pismena.length >= 3) slovoKZarazeni = pismena.join('');
        }

        radek.appendChild(pismenaWrap);

        if (slovoKZarazeni) {
            const btnZaradit = document.createElement('button');
            btnZaradit.className = 'btn-radek-akce';
            btnZaradit.title = TEXT.uznatSlovo;
            btnZaradit.innerHTML = IKONY_DS.ano;
            btnZaradit.onclick = () => window.zaraditSlovoNaRadku(slovoKZarazeni);
            radek.appendChild(btnZaradit);
        }

        // Zóna vyřazených destiček - zobrazuje se jen tehdy, kdy v ní
        // opravdu něco je (jinak by se z ní/do ní stejně nedalo nic
        // přetáhnout - odebírání písmen řeší asistenční zóna u prstu při
        // tažení, tahle zóna slouží jen k zobrazení/vrácení toho, co už je
        // dočasně vyřazené).
        const kosPotrebny = (window.docasneZony[idx] || []).length > 0;
        if (slot && muzeUpravovat && kosPotrebny) {
            const zona = document.createElement('div');
            zona.className = 'docasna-zona cil-tazeni-zona';
            zona.dataset.slotIdx = idx;
            zona.innerHTML = '';
            (window.docasneZony[idx] || []).forEach((z, zIdx) => {
                const tile = document.createElement('div');
                tile.className = 'tile-plastic tile-docasna tazitelne';
                if (!jeDestickaPuvodniVeSlove(idx, z.tileId)) tile.classList.add('tile-nove-pridana');
                tile.innerHTML = htmlPismenoDS(z.pismeno);
                tile.title = TEXT.docasneVyrazeno;
                tile.onpointerdown = (e) => window.zacniTazeniDS(e, 'docasna', { slotIdx: idx, zonaIdx: zIdx, tileId: z.tileId, pismeno: z.pismeno, predni: z.predni, zadni: z.zadni });
                zona.appendChild(tile);
            });
            radek.appendChild(zona);
        }

        // "Vrátit slovo" má smysl jen tehdy, když se slovo od začátku tahu
        // skutečně nějak změnilo - jinak není co vracet.
        if (slot && muzeUpravovat && bylRadekZmenen(idx)) {
            const btnVratSlovo = document.createElement('button');
            btnVratSlovo.className = 'btn-radek-akce';
            btnVratSlovo.title = TEXT.vratitSlovo;
            btnVratSlovo.innerHTML = IKONY_DS.zpet;
            btnVratSlovo.onclick = () => window.vratSlovoDoPuvodnihoStavu(idx);
            radek.appendChild(btnVratSlovo);
        } else if (jeToMujRadekVeStavbe && window.vyberStavby.length > 0) {
            const btnVymazStavbu = document.createElement('button');
            btnVymazStavbu.className = 'btn-radek-akce';
            btnVymazStavbu.title = TEXT.vymazatStavbu;
            btnVymazStavbu.innerHTML = IKONY_DS.zpet;
            btnVymazStavbu.onclick = () => window.vymazStavbu();
            radek.appendChild(btnVymazStavbu);
        }

        el.appendChild(radek);
    });
}

/**
 * Popisek umístění pro stupně vítězů - jen text (bez grafiky/emoji, ty se na
 * některých zařízeních/prohlížečích špatně vykreslovaly - viz Křížem krážem).
 */
function textMedaile(poradi) {
    return TEXT.medaile[Math.min(poradi, TEXT.medaile.length - 1)];
}

/**
 * Vrátí kompaktní HTML "stupňů vítězů" pro konec hry - vykresluje se PŘÍMO do
 * ovládacího panelu (viz vykresliOvladani), ne jako celoobrazovkové okno, aby
 * zůstala pořád vidět hrací deska i hlavička nad ním.
 */
/**
 * Stupně vítězů pro závěrečné okno (spolecne/zaver.js) - vrací jen sloupce,
 * vkládají se do .podium-plocha uvnitř okna. Stejná podoba jako v Bludišti.
 */
function htmlPodiumSloupce() {
    const poradi = window.konecnePoradiDS || [];
    if (poradi.length === 0) return '';

    // Pořadí sloupců zleva doprava jako na klasickém stupni vítězů (1. místo uprostřed
    // vlevo, ne nutně první zleva) - pro 4 hráče 2-1-3-4, pro 3 hráče 2-1-3, pro 2 hráče 1-2.
    const N = poradi.length;
    const poradiZleva = N === 4 ? [1, 0, 2, 3] : N === 3 ? [1, 0, 2] : [0, 1];
    const VYSKY_PX = [110, 80, 58, 40];

    return poradiZleva.map(idxPoradi => {
        const h = poradi[idxPoradi];
        const stavText = h.dokoncil ? TEXT.vyprazdneno : TEXT.zbylo(h.ruka.length);
        const vyska = VYSKY_PX[idxPoradi] || 24;
        return `
            <div class="podium-sloupec">
                <div class="podium-avatar">${symbolHrace(h.index)}</div>
                <div class="podium-jmeno">${h.jmeno}</div>
                <div class="podium-stav">${stavText}</div>
                <div class="podium-tyc" style="height:${vyska}px; background:${BARVY_HRACU_SVETLE[barvaHraceDS(h.index)]}"></div>
                <div class="podium-medaile-text">${textMedaile(idxPoradi)}</div>
            </div>`;
    }).join('');
}

function vytvorMezeru(slotIdx, pozice, interaktivni) {
    const mezera = document.createElement('div');
    mezera.className = 'pozice-pridani';
    mezera.innerText = '+';
    mezera.dataset.slotIdx = slotIdx;
    mezera.dataset.pozice = pozice;
    if (interaktivni) {
        mezera.classList.add('cil-tazeni');
    } else {
        mezera.classList.add('neaktivni');
    }
    return mezera;
}

function vykresliOvladani() {
    const rukaEl = document.getElementById('ruka-panel');
    const primarni = document.getElementById('btn-primarni');

    if (window.hraSkoncila) {
        // Výsledky má na starost závěrečné okno; v panelu zůstane jen cesta zpět k němu.
        rukaEl.innerHTML = `<div class="konec-panel">
            <p class="konec-text">${TEXT.hraSkoncila}</p>
            <button type="button" class="tlacitko hlavni" onclick="window.zobrazZaverDS()">${IKONY_DS.vymena}<span>${TEXT.ukazatVysledky}</span></button>
        </div>`;
        primarni.hidden = true;
        return;
    }
    primarni.hidden = false;

    // Ruka lidského hráče se zobrazuje POŘÁD (i na tahu PC), ať ji hráč vidí
    // celou dobu - "PC přemýšlí" se hlásí zvlášť v info řádku hlavičky, ne
    // tak, že by překrylo celý ovládací panel jako dřív.
    const hrac = window.hraci.find(h => h.jeClovek);
    if (!hrac) { rukaEl.innerHTML = ''; primarni.hidden = true; return; }
    const jeMujTah = window.aktualniHrac === hrac.index;

    let rukaHtml = `<div class="ruka-desticky-wrap">`;
    rukaHtml += `<div class="ruka-desticky cil-tazeni-ruka ${hrac.slovoUmisteno ? '' : 'faze-stavby'}">`;
    hrac.ruka.forEach(d => {
        const jeVybranaPredni = window.vyberStavby.some(v => v.tileId === d.id && v.pismeno === d.predni);
        const jeVybranaZadni = d.zadni && window.vyberStavby.some(v => v.tileId === d.id && v.pismeno === d.zadni);
        rukaHtml += `<div class="tile-plastic tile-v-ruce" data-tile-id="${d.id}">
            <div class="destic-predni pulka-klikatelna ${jeVybranaPredni ? 'vybrana' : ''}"
                 onpointerdown="window.zacniTazeniDS(event, 'ruka', {tileId:${d.id}, pismeno:'${d.predni}', predni:'${d.predni}', zadni:${d.zadni ? `'${d.zadni}'` : 'null'}})"
                 onclick="window.klikNaDestickuVRuce(${d.id}, '${d.predni}')">${htmlPismenoDS(d.predni)}</div>
            ${d.zadni ? `<div class="destic-zadni pulka-klikatelna ${jeVybranaZadni ? 'vybrana' : ''}"
                 onpointerdown="window.zacniTazeniDS(event, 'ruka', {tileId:${d.id}, pismeno:'${d.zadni}', predni:'${d.predni}', zadni:'${d.zadni}'})"
                 onclick="window.klikNaDestickuVRuce(${d.id}, '${d.zadni}')">${htmlPismenoDS(d.zadni)}</div>` : ''}
        </div>`;
    });
    rukaHtml += `</div>`;
    rukaHtml += `<div class="odhoz-ruky-wrap">
        <div class="odhoz-zona">
            ${window.docasnyOdhoz ? `<div class="tile-plastic tile-docasna tazitelne"
                 title="${TEXT.docasneOdhozeno}"
                 onpointerdown="window.zacniTazeniDS(event, 'odhoz', {tileId:${window.docasnyOdhoz.tileId}, pismeno:'${window.docasnyOdhoz.pismeno}', predni:'${window.docasnyOdhoz.predni}', zadni:${window.docasnyOdhoz.zadni ? `'${window.docasnyOdhoz.zadni}'` : 'null'}})">${htmlPismenoDS(window.docasnyOdhoz.pismeno)}</div>` : `<span class="kos-label">${IKONY_DS.kos}<b>1</b></span>`}
        </div>
        ${jeMujTah && !hrac.slovoUmisteno ? `<button class="tlacitko-vratit-vse" onclick="window.vymenitCelouRuku()" title="${TEXT.vymenitRuku}" aria-label="${TEXT.vymenitRuku}">${IKONY_DS.vymena}</button>` : ''}
        ${jeMujTah && hrac.slovoUmisteno ? `<button class="tlacitko-vratit-vse" onclick="window.vratTah()" title="${TEXT.vratitTah}" aria-label="${TEXT.vratitTah}">${IKONY_DS.zpet}</button>` : ''}
    </div>`;
    rukaEl.innerHTML = rukaHtml;

    // Hlavní akční tlačítko (Umístit / Potvrdit) je vidět VŽDY (i na tahu počítače),
    // jen se vypne - jinak by se měnila šířka panelu a s ní velikost destiček.
    const jeUmistovani = !hrac.slovoUmisteno;
    primarni.classList.remove('pripraveno', 'nepripraveno');
    if (jeMujTah && !jeUmistovani) {
        // Potvrdit lze až po povinném zahození destičky (viz window.potvrdTah):
        // zelená značí, že je připraveno, červená že ještě ne.
        const pripraveno = window.docasnyOdhoz !== null || hrac.ruka.length === 0;
        primarni.classList.add(pripraveno ? 'pripraveno' : 'nepripraveno');
    }
    primarni.disabled = !jeMujTah;
    primarni.onclick = jeUmistovani ? window.umistiPrvniSlovo : window.potvrdTah;
    primarni.querySelector('span').textContent = jeUmistovani ? TEXT.umistit : TEXT.potvrdit;
}
