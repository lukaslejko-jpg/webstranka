# Tesla Music: neprejde na ďalšiu skladbu (9. 12. 2026)

- Hlásenie: v Tesle na pozadí skladba dohrá, ďalšia sa nespustí.
- Posledné nasadenie pred sériou úprav: `3e2a7655`, Render `dep-dbia7gvlk1mc73fnlhj0` (30. 10. 2026 15:04:28 CET).
- Kód zmenil `84a9524`; prvý živý build s ním bol `734beb4`, `dep-dca2iqd9el5s7380lofg` (5. 12. 2026 16:11:13 CET). Vypadol záložný prechod tesne pred dohratím. Simulácia rozdiel potvrdila, no nedokazuje, čo Tesla nahlásila v reálnej jazde.
- Základ vetvy a rollback pre prípad budúceho nasadenia: `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9`, Render `dep-dcc0nrfavr4c73erdrh0`. Historický základ nie je odporúčanie vrátiť celý build.

## Izolovaný kandidát

Iba pri návrate k viditeľnému prehrávaču (získanie fokusu alebo zobrazenie karty) sa preverí, či aktívny prehrávač sám hlási dohratie pri konci skladby. Existujúca obsluha vykoná najviac jeden prechod. Bez ďalšieho časovača, skracovania skladby alebo vynucovania štartu mimo viditeľného prehrávača. Táto zmena sama o sebe neobnovuje nepretržité prehrávanie v skrytej karte. Pôvodný štart poslednej uloženej skladby, HTML/CSS, rozloženie, API a vetva iPhonu sa nemenia.

## Overenie a nasadenie

`node --check public/tesla-app.js` a `node --test test/tesla-ended-fallback.test.cjs` z adresára `longplay-youtube-overlay`: 16 automatických testov. Nie je to fyzický test Tesly. Pred produkciou platí oddelené preview a reálny test podľa APP_CHANGE_SAFETY_RULES.md a TESLA_MUSIC_PRODUCTION_RULES.md, vrátane prvého načítania, prechodov bez rádia/preblikania, dvakrát Next, Previous, pokračovania na pozadí a regresie iPhonu. Na trvalý plynulý prechod bez závislosti od klientského časovača treba samostatne overiť natívny playlist a podporované správanie zariadenia. Produkcia týmto zápisom nemení verziu.
