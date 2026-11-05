/* Kracmer Swap — https://naseherna.cz
   Copyright (c) 2026 Vladimír Kráčmer
   Free to use while it stays free for the people who play it, and while the
   name and the link above stay visible in the running game. Paid use needs an
   agreement. Full terms: the LICENSE file that came with this code. */

// --- OSOBNÍ SLOVNÍK HRÁČE ---
// Sdílený mezi stránkou Ověření slova a slovními hrami (Doplň slovo, později
// Křížem krážem). Seznamy se ukládají do localStorage prohlížeče - jsou tedy jen
// v tomhle zařízení a platí pro všechny stránky Naší herny, které si tenhle
// soubor načtou:  <script src="../spolecne/osobni-slovnik.js?v=1"></script>
//
//   povolena   - slova navíc, která hráč uznává, i když nejsou ve slovníku
//   zakazana   - slova, která hráč neuznává, i když ve slovníku jsou
//   vysvetleni - vlastní výklad povolených slov (slovo -> text)
const KLIC_OSOBNI_SLOVNIK = 'naseherna-osobni-slovnik';

function nactiOsobniSlovnik() {
    try {
        const data = JSON.parse(localStorage.getItem(KLIC_OSOBNI_SLOVNIK));
        if (data && Array.isArray(data.povolena) && Array.isArray(data.zakazana)) {
            if (!data.vysvetleni || typeof data.vysvetleni !== 'object') data.vysvetleni = {};
            return data;
        }
    } catch (e) { /* poškozená nebo chybějící data - použije se prázdný stav */ }
    return { povolena: [], zakazana: [], vysvetleni: {} };
}

function ulozOsobniSlovnik(data) {
    try { localStorage.setItem(KLIC_OSOBNI_SLOVNIK, JSON.stringify(data)); }
    catch (e) { /* localStorage nemusí být dostupný (např. soukromé prohlížení) */ }
}

/**
 * Okno pro zapsání nebo úpravu vlastního vysvětlení slova. Styluje se samo
 * (inline), aby fungovalo na každé stránce bez ohledu na její CSS.
 * hotovoCallback(novyText) se zavolá po zavření okna: s textem po OK,
 * s null po Zrušit (nebo po klepnutí vedle okna).
 */
function upravitVysvetleniSlova(slovo, hotovoCallback) {
    const stary = document.getElementById('vysvetleni-overlay');
    if (stary) stary.remove();
    const data = nactiOsobniSlovnik();
    const hotovo = v => { if (typeof hotovoCallback === 'function') hotovoCallback(v); };

    const overlay = document.createElement('div');
    overlay.id = 'vysvetleni-overlay';
    // Hra Doplň slovo se na telefonu na výšku otáčí celá; okno se proto vkládá dovnitř
    // jejího obalu (značka data-okna-sem), ať se otočí s ní. Jinde se vkládá do body.
    const koren = document.querySelector('[data-okna-sem]') || document.body;
    overlay.style.cssText = 'position:' + (koren === document.body ? 'fixed' : 'absolute') + ';inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;box-sizing:border-box;font-family:Roboto,Arial,sans-serif;';

    const okno = document.createElement('div');
    okno.style.cssText = 'background:#fff;border-radius:10px;padding:18px 20px;max-width:400px;width:100%;box-shadow:0 4px 20px rgba(0,0,0,.3);box-sizing:border-box;';

    const nadpis = document.createElement('h2');
    nadpis.style.cssText = 'margin:0 0 8px;font-size:17px;color:#222;';
    nadpis.textContent = TEXT.vysvetleniNadpis(slovo);
    okno.appendChild(nadpis);

    const popis = document.createElement('p');
    popis.style.cssText = 'margin:0 0 10px;font-size:13px;line-height:1.5;color:#555;';
    popis.textContent = TEXT.vysvetleniPopis;
    okno.appendChild(popis);

    const pole = document.createElement('textarea');
    pole.value = data.vysvetleni[slovo] || '';
    pole.placeholder = TEXT.vysvetleniVyzva;
    pole.maxLength = 400;
    pole.style.cssText = 'width:100%;box-sizing:border-box;min-height:80px;padding:10px;border:1px solid #b5b5b5;border-radius:8px;font-family:inherit;font-size:15px;resize:vertical;';
    okno.appendChild(pole);

    const tlacitka = document.createElement('div');
    tlacitka.style.cssText = 'display:flex;gap:8px;margin-top:14px;';
    const stylTl = 'flex:1;padding:10px;border-radius:8px;border:1px solid #b5b5b5;background:#f5f5f5;color:#333;font-weight:bold;cursor:pointer;font-size:14px;font-family:inherit;';

    const btnOk = document.createElement('button');
    btnOk.type = 'button';
    btnOk.textContent = 'OK';
    btnOk.style.cssText = stylTl + 'background:#e3f6ee;border-color:#2f8266;color:#0e3a2c;';
    btnOk.onclick = () => {
        const text = pole.value.trim();
        const d = nactiOsobniSlovnik();
        if (text) d.vysvetleni[slovo] = text; else delete d.vysvetleni[slovo];
        ulozOsobniSlovnik(d);
        overlay.remove();
        hotovo(text || null);
    };
    const btnZrusit = document.createElement('button');
    btnZrusit.type = 'button';
    btnZrusit.textContent = TEXT.zrusit;
    btnZrusit.style.cssText = stylTl;
    btnZrusit.onclick = () => { overlay.remove(); hotovo(null); };

    tlacitka.appendChild(btnZrusit);
    tlacitka.appendChild(btnOk);
    okno.appendChild(tlacitka);
    overlay.appendChild(okno);
    overlay.onclick = e => { if (e.target === overlay) { overlay.remove(); hotovo(null); } };
    koren.appendChild(overlay);
    pole.focus();
}
