# Tesla Music: neprejde na ďalšiu skladbu (9. 12. 2026)

- Hlásenie: v Tesle na pozadí skladba dohrá, ďalšia sa nespustí.
- Posledné nasadenie pred sériou úprav: `3e2a7655`, Render `dep-dbia7gvlk1mc73fnlhj0` (30. 10. 2026 15:04:28 CET).
- Kód zmenil `84a9524`; prvý živý build s ním bol `734beb4`, `dep-dca2iqd9el5s7380lofg` (5. 12. 2026 16:11:13 CET). Vypadol záložný prechod tesne pred dohratím. Simulácia rozdiel potvrdila, no nedokazuje, čo Tesla nahlásila v reálnej jazde.
- Základ vetvy a rollback pre prípad budúceho nasadenia: `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9`, Render `dep-dcc0nrfavr4c73erdrh0`. Historický základ nie je odporúčanie vrátiť celý build.

## Izolovaný kandidát

Iba pri návrate k viditeľnému prehrávaču (získanie fokusu alebo zobrazenie karty) sa preverí, či aktívny prehrávač sám hlási dohratie pri konci skladby. Existujúca obsluha vykoná najviac jeden prechod. Bez ďalšieho časovača, skracovania skladby alebo vynucovania štartu mimo viditeľného prehrávača. Táto zmena sama o sebe neobnovuje nepretržité prehrávanie v skrytej karte. Pôvodný štart poslednej uloženej skladby, HTML/CSS, rozloženie, API a vetva iPhonu sa nemenia.

## Overenie a nasadenie

`node --check public/tesla-app.js` a `node --test test/tesla-ended-fallback.test.cjs` z adresára `longplay-youtube-overlay`: 16 automatických testov. Nie je to fyzický test Tesly. Pred produkciou platí oddelené preview a reálny test podľa APP_CHANGE_SAFETY_RULES.md a TESLA_MUSIC_PRODUCTION_RULES.md, vrátane prvého načítania, prechodov bez rádia/preblikania, dvakrát Next, Previous, pokračovania na pozadí a regresie iPhonu. Na trvalý plynulý prechod bez závislosti od klientského časovača treba samostatne overiť natívny playlist a podporované správanie zariadenia. Produkcia týmto zápisom nemení verziu.

## Pokračovanie na pozadí: samostatné technické overenie

Simulácia aktuálneho kódu potvrdila, že samotná výmena `loadVideoById` za `loadPlaylist` nestačí. Pri natívnom prechode z A na B sa stav B odmietne, lebo `matchesCurrentVideo` ešte očakáva A. Existujúci `start()` aktualizuje internú skladbu, ale zároveň nahradí playlist načítaním jedného videa. Pre viditeľný natívny playlist treba najprv synchronizovať potvrdenú identitu skladby, frontu, históriu a ovládanie bez druhého načítania.

[Pravidlá YouTube API, III.I.9](https://developers.google.com/youtube/terms/developer-policies) nepovoľujú funkciu prehrávajúcu z vloženého prehrávača v skrytej karte alebo mimo zobrazenej obrazovky. Preto nenavrhujeme časovač, tichý zvuk ani iný obchvat. Podporované možnosti pre jazdu sú natívna hudobná aplikácia vo vozidle, ak je dostupná a už aktivovaná, alebo hudba z telefónu cez Bluetooth z aplikácie, ktorá sama podporuje prehrávanie na pozadí. [Tesla: Media](https://www.tesla.com/ownersmanual/modely/en_eu/GUID-7A85FB6B-9DF6-4C55-A2F9-793207E48E9D.html). Toto nie je nasadenie ani reálny test vo vozidle.

## Rozhodnutie vlastníka: doplnky iba nad pôvodným prehrávačom

Pôvodný prehrávač zostáva samostatne obnoviteľný a bez zmien. Východisko pre tento incident je snapshot `3e2a7655`; pravidlo nemenného upstream jadra zostáva v [CORE_LOCK.md](../longplay-youtube-overlay/CORE_LOCK.md). Nová funkcia patrí do samostatného, vypínateľného doplnku nad jadrom, ktorý používa existujúce rozhrania a nepreberá vlastníctvo prehrávania. Pri vypnutí doplnku musí zostať pôvodné správanie.

- Bez zásahu do prvého načítania, spustenia poslednej skladby, fronty, Next/Previous, pozadia, vyhľadávania, vzhľadu, iPhone/TV vetiev alebo API.
- Pri probléme vypnúť alebo vrátiť iba doplnok. Pôvodný prehrávač sa kvôli chybe doplnku neprepisuje.
- Starší kandidát `1def14bc` mení `public/tesla-app.js` priamo a nespĺňa toto rozhodnutie. Nezlúčiť ho a nenasadiť v tej podobe; je len záznamom diagnostiky a testov, nie schválenou opravou.
- Pred nasadením: čisté porovnanie s východiskom, oddelený test s doplnkom zapnutým aj vypnutým, reálne overenie prechodu a prvého načítania v Tesle. Bez potvrdenia sa produkcia nemení.

## Porovnanie na reálnej Tesle · 9. decembra 2026

Vlastník pri porovnávacej skúške na samostatnej adrese `/hisense-legacy.html` uviedol, že sa hudba tiež zastavila. Na hlavnej adrese už predtým hlásil zastavenie po dohraní v pozadí. Pôvodný aj aktuálny prehrávač teda vykazujú rovnaký problém v tomto scenári. Pozorovanie vyvracia návrat na pôvodný prehrávač ako potvrdenú opravu; neurčuje príčinu ani nevylučuje rozdiely medzi implementáciami. Nie je to dôkaz o stave udalosti `ENDED` z vozidla.

Výsledok: nenasadzovať rollback ani kandidáta určeného iba na prechod po návrate k viditeľnému prehrávaču ako opravu prehrávania na pozadí. Pravidlá pre vložený prehrávač YouTube nepovoľujú funkciu skrytého prehrávania. Render v čase kontroly naďalej uvádzal živý produkčný commit `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9` s vypnutým automatickým nasadzovaním. Tento zápis nemení aplikáciu ani produkciu.
