/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

// --- HERNÍ DESTIČKY (Kracmer Swap) ---
// Každý záznam: [přední písmeno, zadní písmeno NEBO null, počet kusů].
//
// Česká sada má na rubu písmena s diakritikou (C/Č, H/CH). Angličtina žádnou
// diakritiku nemá, takže jsou tu všechny destičky jednostranné - `zadni` je
// všude null. Logika hry s tím počítá a zůstává beze změny.
//
// Počty nejsou opsané odnikud. Vyšly ze dvou zdrojů najednou: z četnosti
// písmen v našem vlastním slovníku (7 810 slov) a z anglického Scrabble,
// který je prověřený desítkami let hraní. Vzal se střed obou.
//
// Dvě věci jsou rozhodnuté ručně a je dobré vědět proč:
//
//   S má 10 kusů, i když podle slovníku by mělo mít 14. Scrabble S úmyslně
//   omezuje - kdyby ho bylo dost, každý tah by byl jen "přidám S a mám
//   množné číslo". V téhle hře, kde se slovo přetváří výměnou písmen, by to
//   platilo ještě víc.
//
//   Deset nejčastějších písmen (E A I O R T N S L D) má aspoň 10 kusů.
//   To je podmínka z fyzické sady: právě tahle písmena nesou na rubu
//   číslice 0-9, deset kusů od každé číslice. Ve webové hře se rub
//   nepoužívá, ale počty musí sedět s krabicí.
//
// Celkem 176 destiček, stejně jako česká sada.

const DEFINICE_DESTICEK = [
    ['A', null, 15],
    ['B', null,  4],
    ['C', null,  5],
    ['D', null, 10],
    ['E', null, 21],
    ['F', null,  3],
    ['G', null,  5],
    ['H', null,  4],
    ['I', null, 13],
    ['J', null,  1],
    ['K', null,  2],
    ['L', null, 10],
    ['M', null,  4],
    ['N', null, 10],
    ['O', null, 13],
    ['P', null,  5],
    ['Q', null,  1],
    ['R', null, 12],
    ['S', null, 10],
    ['T', null, 11],
    ['U', null,  7],
    ['V', null,  2],
    ['W', null,  3],
    ['X', null,  1],
    ['Y', null,  3],
    ['Z', null,  1],
];

/**
 * Vytvoří kompletní balíček 176 destiček (každá s unikátním id) podle definice výše.
 */
function vytvorBalicekDesticek() {
    let balicek = [];
    let idCitac = 1;
    DEFINICE_DESTICEK.forEach(([predni, zadni, pocet]) => {
        for (let i = 0; i < pocet; i++) {
            balicek.push({ id: idCitac++, predni, zadni });
        }
    });
    return balicek;
}

function zamichejPole(pole) {
    const kopie = [...pole];
    for (let i = kopie.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
    }
    return kopie;
}
