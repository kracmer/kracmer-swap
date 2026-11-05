/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

// --- POČÍTAČOVÍ HRÁČI (Kracmer Swap) ---
//
// Soubor je slovo za slovem stejný jako v české verzi - hledání tahů na
// jazyce nezávisí. Klíče obtížnosti zůstávají české ('Lehké', 'Střední',
// 'Těžké'), protože je takto drží i logika hry; na angličtinu je překládá
// tabulka TEXT.obtiznosti v texts.js.
//
// Obtížnosti:
//   Lehké - jednoduché hledání (výměna/přidání jednoho písmene), max. 1 úprava za tah
//   Střední  - stejné jednoduché hledání, max. 3 úpravy za tah (každá na jiném slově)
//   Těžké      - chytřejší hledání (dvojitá výměna, přeskládání, odebrání), upraví všechna slova na desce (max. úprav = počet slov na desce)

function zkontrolujTahAI() {
    const hrac = window.hraci[window.aktualniHrac];
    if (!hrac || hrac.jeClovek || window.hraSkoncila) return;
    vykresliVse();
    setTimeout(() => provedTahAI(hrac), 1400);
}

function pismenaZRuky(hrac) {
    return hrac.ruka.map(d => ({ tileId: d.id, hodnoty: d.zadni ? [d.predni, d.zadni] : [d.predni] }));
}

function najdiPriradeniProSlovo(dostupneDesticky, pismenaSlova) {
    const pouzite = new Set();
    const vysledek = [];

    function backtrack(i) {
        if (i >= pismenaSlova.length) return true;
        const potreba = pismenaSlova[i];
        for (const d of dostupneDesticky) {
            if (pouzite.has(d.tileId)) continue;
            if (d.hodnoty.includes(potreba)) {
                pouzite.add(d.tileId);
                vysledek.push({ tileId: d.tileId, pismeno: potreba });
                if (backtrack(i + 1)) return true;
                pouzite.delete(d.tileId);
                vysledek.pop();
            }
        }
        return false;
    }

    return backtrack(0) ? vysledek : null;
}

function aiZkusUmistitPrvniSlovo(hrac) {
    const dostupne = pismenaZRuky(hrac);
    const delky = [6, 5, 4, 3]; // AI preferuje delší slova, zbaví se tak víc destiček najednou

    for (const delka of delky) {
        const zdroj = window.slovniky[delka] || [];
        const vzorek = zamichejPole(zdroj).slice(0, 500);
        for (const slovo of vzorek) {
            const pismena = rozdelSlovoNaKrizovkarska(slovo);
            if (pismena.length !== delka) continue;
            const priradeni = najdiPriradeniProSlovo(dostupne, pismena);
            if (priradeni) {
                window.deska[hrac.index] = {
                    vlastnikIndex: hrac.index,
                    pismena: priradeni.map(p => {
                        const d = hrac.ruka.find(x => x.id === p.tileId);
                        return { tileId: d.id, pismeno: p.pismeno, predni: d.predni, zadni: d.zadni };
                    })
                };
                const pouziteId = priradeni.map(p => p.tileId);
                hrac.ruka = hrac.ruka.filter(d => !pouziteId.includes(d.id));
                hrac.slovoUmisteno = true;
                window.posledniAiZmena = { slotIdx: hrac.index };
                return pismena.join('');
            }
        }
    }
    return null;
}

/** Vygeneruje všechny permutace pole indexů [0..n-1] (pro přeskládání písmen). */
function generujPermutaceIndexu(n) {
    const indexy = Array.from({ length: n }, (_, i) => i);
    const vysledek = [];
    function permutuj(arr, k) {
        if (k === arr.length) { vysledek.push([...arr]); return; }
        for (let i = k; i < arr.length; i++) {
            [arr[k], arr[i]] = [arr[i], arr[k]];
            permutuj(arr, k + 1);
            [arr[k], arr[i]] = [arr[i], arr[k]];
        }
    }
    permutuj(indexy, 0);
    return vysledek;
}

/**
 * Jednoduché hledání úpravy - jen výměna nebo přidání jednoho písmene (Lehké, Střední).
 */
function aiNajdiModifikaciZakladni(hrac, vyloucenSloty) {
    const dostupne = pismenaZRuky(hrac);

    for (let slotIdx = 0; slotIdx < window.deska.length; slotIdx++) {
        if (vyloucenSloty && vyloucenSloty.has(slotIdx)) continue;
        const slot = window.deska[slotIdx];
        if (!slot) continue;
        const zaklad = slot.pismena.map(p => p.pismeno);
        const puvodniSlovo = zaklad.join('');

        if (zaklad.length > 3) {
            for (let pos = 0; pos < zaklad.length; pos++) {
                for (const d of dostupne) {
                    for (const hodnota of d.hodnoty) {
                        if (hodnota === zaklad[pos]) continue;
                        const nova = [...zaklad];
                        nova[pos] = hodnota;
                        if (jeSlovoPlatne(nova)) {
                            return { akce: 'vymenit', slotIdx, pozice: pos, tileId: d.tileId, hodnota, puvodniSlovo, noveSlovo: nova.join('') };
                        }
                    }
                }
            }
        }
        if (zaklad.length < 6) {
            for (let pos = 0; pos <= zaklad.length; pos++) {
                for (const d of dostupne) {
                    for (const hodnota of d.hodnoty) {
                        const nova = [...zaklad];
                        nova.splice(pos, 0, hodnota);
                        if (jeSlovoPlatne(nova)) {
                            return { akce: 'pridat', slotIdx, pozice: pos, tileId: d.tileId, hodnota, puvodniSlovo, noveSlovo: nova.join('') };
                        }
                    }
                }
            }
        }
    }
    // Nikde se nedá položit destička. Poslední možnost: zkrátit slovo, čímž se
    // deska znovu otevře (do kratšího slova se smí vkládat). Bez tohohle kroku
    // se ke konci hry všechna slova zastaví na 6 písmenech a nikdo už nemá tah -
    // v angličtině má 6písmenné slovo v průměru jen 1,2 souseda na jedno písmeno
    // a 45 % jich nemá ani jednoho (v češtině 4,4 a 8 %).
    return aiNajdiZkraceni(vyloucenSloty);
}

/**
 * Najde slovo, které se dá zkrátit o jedno písmeno. Začíná od nejdelších slov,
 * protože zkrácení šestice uvolní deskou nejvíc. Destičku do ruky nepřidá ani
 * neubere - je to tah "pro ostatní", aby hra nezamrzla.
 */
function aiNajdiZkraceni(vyloucenSloty) {
    const poradi = [];
    for (let slotIdx = 0; slotIdx < window.deska.length; slotIdx++) {
        if (vyloucenSloty && vyloucenSloty.has(slotIdx)) continue;
        const slot = window.deska[slotIdx];
        if (!slot || slot.pismena.length <= 3) continue;
        poradi.push(slotIdx);
    }
    poradi.sort((a, b) => window.deska[b].pismena.length - window.deska[a].pismena.length);

    for (const slotIdx of poradi) {
        const zaklad = window.deska[slotIdx].pismena.map(p => p.pismeno);
        const puvodniSlovo = zaklad.join('');
        for (let pos = 0; pos < zaklad.length; pos++) {
            const nova = [...zaklad];
            nova.splice(pos, 1);
            if (jeSlovoPlatne(nova)) {
                return { akce: 'odebrat', slotIdx, pozice: pos, puvodniSlovo, noveSlovo: nova.join('') };
            }
        }
    }
    return null;
}

/**
 * Chytřejší hledání úpravy (Těžké) - navíc zkouší dvojitou výměnu (2 písmena naráz),
 * přeskládání stávajících písmen (bez použití ruky) a odebrání písmene.
 * Pořadí odráží, co hráči nejvíc pomůže zbavit se destiček: dvojitá výměna > výměna/přidání > přeskládání/odebrání.
 */
function aiNajdiModifikaciSilna(hrac, vyloucenSloty) {
    const dostupne = pismenaZRuky(hrac);

    for (let slotIdx = 0; slotIdx < window.deska.length; slotIdx++) {
        if (vyloucenSloty && vyloucenSloty.has(slotIdx)) continue;
        const slot = window.deska[slotIdx];
        if (!slot) continue;
        const zaklad = slot.pismena.map(p => p.pismeno);
        const puvodniSlovo = zaklad.join('');
        const delka = zaklad.length;

        // 1) Dvojitá výměna - dvě různá písmena naráz, sníží ruku nejvíc
        // (smí jen u slov s 5+ písmeny, protože odebírá 2 původní a alespoň 3 musí vždy zůstat)
        if (delka >= 5) {
            for (let a = 0; a < delka; a++) {
                for (let b = a + 1; b < delka; b++) {
                    for (const d1 of dostupne) {
                        for (const h1 of d1.hodnoty) {
                            if (h1 === zaklad[a]) continue;
                            for (const d2 of dostupne) {
                                if (d2.tileId === d1.tileId) continue;
                                for (const h2 of d2.hodnoty) {
                                    if (h2 === zaklad[b]) continue;
                                    const nova = [...zaklad];
                                    nova[a] = h1; nova[b] = h2;
                                    if (jeSlovoPlatne(nova)) {
                                        return {
                                            akce: 'vymenit_dve', slotIdx,
                                            zmeny: [
                                                { pozice: a, tileId: d1.tileId, hodnota: h1 },
                                                { pozice: b, tileId: d2.tileId, hodnota: h2 }
                                            ],
                                            puvodniSlovo, noveSlovo: nova.join('')
                                        };
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2) Jednoduchá výměna
        if (delka > 3) {
            for (let pos = 0; pos < delka; pos++) {
                for (const d of dostupne) {
                    for (const hodnota of d.hodnoty) {
                        if (hodnota === zaklad[pos]) continue;
                        const nova = [...zaklad];
                        nova[pos] = hodnota;
                        if (jeSlovoPlatne(nova)) {
                            return { akce: 'vymenit', slotIdx, pozice: pos, tileId: d.tileId, hodnota, puvodniSlovo, noveSlovo: nova.join('') };
                        }
                    }
                }
            }
        }

        // 3) Přidání
        if (delka < 6) {
            for (let pos = 0; pos <= delka; pos++) {
                for (const d of dostupne) {
                    for (const hodnota of d.hodnoty) {
                        const nova = [...zaklad];
                        nova.splice(pos, 0, hodnota);
                        if (jeSlovoPlatne(nova)) {
                            return { akce: 'pridat', slotIdx, pozice: pos, tileId: d.tileId, hodnota, puvodniSlovo, noveSlovo: nova.join('') };
                        }
                    }
                }
            }
        }

        // 4) Přeskládání stávajících písmen (bez použití ruky)
        const permutace = generujPermutaceIndexu(delka);
        for (const poradi of permutace) {
            const nova = poradi.map(i => zaklad[i]);
            const noveSlovo = nova.join('');
            if (noveSlovo !== puvodniSlovo && jeSlovoPlatne(nova)) {
                return {
                    akce: 'preskladat', slotIdx,
                    novePismena: poradi.map(i => slot.pismena[i]),
                    puvodniSlovo, noveSlovo
                };
            }
        }

    }
    // 5) Odebrání - až když se nikde na desce nedá položit destička.
    //    Dřív se zkoušelo hned u prvního slova, takže AI zkrátila slovo i v okamžiku,
    //    kdy o dvě slova dál mohla výměnou zbavit ruku destičky.
    return aiNajdiZkraceni(vyloucenSloty);
}

function aplikujModifikaciAI(hrac, plan) {
    const slot = window.deska[plan.slotIdx];

    if (plan.akce === 'vymenit') {
        const stara = slot.pismena[plan.pozice];
        window.pocetVyrazenych++;
        window.vyrazenaDesticka = popisDesticky(stara);
        const d = hrac.ruka.find(x => x.id === plan.tileId);
        slot.pismena[plan.pozice] = { tileId: d.id, pismeno: plan.hodnota, predni: d.predni, zadni: d.zadni };
        hrac.ruka = hrac.ruka.filter(x => x.id !== d.id);
    } else if (plan.akce === 'pridat') {
        const d = hrac.ruka.find(x => x.id === plan.tileId);
        slot.pismena.splice(plan.pozice, 0, { tileId: d.id, pismeno: plan.hodnota, predni: d.predni, zadni: d.zadni });
        hrac.ruka = hrac.ruka.filter(x => x.id !== d.id);
    } else if (plan.akce === 'odebrat') {
        const odebrana = slot.pismena[plan.pozice];
        window.pocetVyrazenych++;
        window.vyrazenaDesticka = popisDesticky(odebrana);
        slot.pismena.splice(plan.pozice, 1);
    } else if (plan.akce === 'preskladat') {
        slot.pismena = plan.novePismena;
    } else if (plan.akce === 'vymenit_dve') {
        plan.zmeny.forEach(z => {
            const stara = slot.pismena[z.pozice];
            window.pocetVyrazenych++;
            window.vyrazenaDesticka = popisDesticky(stara);
            const d = hrac.ruka.find(x => x.id === z.tileId);
            slot.pismena[z.pozice] = { tileId: d.id, pismeno: z.hodnota, predni: d.predni, zadni: d.zadni };
            hrac.ruka = hrac.ruka.filter(x => x.id !== d.id);
        });
    }
}

function aiOdhodNejhorsiDesticku(hrac) {
    if (hrac.ruka.length === 0) return null;
    const bezVarianty = hrac.ruka.filter(d => !d.zadni);
    const vyber = bezVarianty.length > 0
        ? bezVarianty[Math.floor(Math.random() * bezVarianty.length)]
        : hrac.ruka[Math.floor(Math.random() * hrac.ruka.length)];
    hrac.ruka = hrac.ruka.filter(d => d.id !== vyber.id);
    window.pocetVyrazenych++;
    return popisDesticky(vyber);
}

function provedTahAI(hrac) {
    window._aiTahBezi = true;
    const obtiznost = window.obtiznostAI || 'Střední';

    if (!hrac.slovoUmisteno) {
        const novySlovo = aiZkusUmistitPrvniSlovo(hrac);
        const casti = novySlovo ? [{ text: `+<span class="slovo-nove">${novySlovo}</span>`, slovo: novySlovo }] : [];
        dokoncitTahAI(hrac, casti);
        return;
    }

    const pocetSlovNaDesce = window.deska.filter(s => s).length;
    const maxUprav = obtiznost === 'Lehké' ? 1
        : obtiznost === 'Těžké' ? pocetSlovNaDesce
        : 3;
    const hledacFunkce = obtiznost === 'Těžké' ? aiNajdiModifikaciSilna : aiNajdiModifikaciZakladni;

    provedDalsiModifikaciAI(hrac, maxUprav, 0, [], new Set(), hledacFunkce);
}

/** Vrátí pole pozic, které se mají chvíli zvýraznit červeně (co mizí/mění), podle typu tahu. */
function ziskejPoziceKOznaceni(plan) {
    if (plan.akce === 'vymenit') return [plan.pozice];
    if (plan.akce === 'vymenit_dve') return plan.zmeny.map(z => z.pozice);
    if (plan.akce === 'odebrat') return [plan.pozice];
    return [];
}

function provedDalsiModifikaciAI(hrac, maxUprav, pocitadlo, casti, upraveneSloty, hledacFunkce) {
    if (pocitadlo >= maxUprav || hrac.ruka.length === 0) {
        dokoncitTahAI(hrac, casti);
        return;
    }

    const plan = hledacFunkce(hrac, upraveneSloty);
    if (!plan) {
        dokoncitTahAI(hrac, casti);
        return;
    }

    const poziceKOznaceni = ziskejPoziceKOznaceni(plan);
    if (poziceKOznaceni.length > 0) {
        // KROK 1: měněná/mizející písmena na chvíli zčervenají
        window.aiZvyrazneniCervene = { slotIdx: plan.slotIdx, pozice: poziceKOznaceni };
        vykresliVse();
        zvukAiOdebiraDesticku();
        setTimeout(() => aplikujAZobrazZelene(hrac, plan, maxUprav, pocitadlo, casti, upraveneSloty, hledacFunkce), 750);
    } else {
        aplikujAZobrazZelene(hrac, plan, maxUprav, pocitadlo, casti, upraveneSloty, hledacFunkce);
    }
}

function aplikujAZobrazZelene(hrac, plan, maxUprav, pocitadlo, casti, upraveneSloty, hledacFunkce) {
    upraveneSloty.add(plan.slotIdx);
    window.aiZvyrazneniCervene = null;
    aplikujModifikaciAI(hrac, plan);

    window.posledniAiZmena = { slotIdx: plan.slotIdx };
    if (plan.akce === 'vymenit' || plan.akce === 'pridat') {
        window.aiZvyrazneniZelene = { slotIdx: plan.slotIdx, pozice: [plan.pozice] };
    } else if (plan.akce === 'vymenit_dve') {
        window.aiZvyrazneniZelene = { slotIdx: plan.slotIdx, pozice: plan.zmeny.map(z => z.pozice) };
    } else {
        window.aiZvyrazneniZelene = null;
    }

    casti.push({ text: `<span class="slovo-puvodni">${plan.puvodniSlovo}</span>→<span class="slovo-nove">${plan.noveSlovo}</span>`, slovo: plan.noveSlovo });
    vykresliVse();
    if (window.aiZvyrazneniZelene) zvukAiPokladaDesticku();

    setTimeout(() => {
        window.aiZvyrazneniZelene = null;
        window.posledniAiZmena = null;
        provedDalsiModifikaciAI(hrac, maxUprav, pocitadlo + 1, casti, upraveneSloty, hledacFunkce);
    }, 750);
}

function dokoncitTahAI(hrac, casti) {
    let odhozenaDesticka = null;
    if (hrac.ruka.length > 0) {
        odhozenaDesticka = aiOdhodNejhorsiDesticku(hrac);
    }

    sestavHtmlPosledniTah(hrac, casti, odhozenaDesticka);
    window.aiZvyrazneniCervene = null;
    window.aiZvyrazneniZelene = null;
    window._aiTahBezi = false;
    vykresliVse();
    if (typeof prepocitejVelikostDesticekDS === 'function') prepocitejVelikostDesticekDS();
    if (typeof window.prepocitejOtoceniDS === 'function') window.prepocitejOtoceniDS();

    setTimeout(() => { dalsiHrac(); }, 1500);
}
