# Music for Tesla — Hisense / VIDAA — potvrdený referenčný bod R5 (23. 12. 2026)

**Stav: fyzické prehrávanie na televízore potvrdené vlastníkom do 4:42 a ďalej.**  
Dňa 23. 12. 2026 o 19:58 SEČ vlastník oznámil, že prehrávanie dosiahlo 4:42 a stále pokračuje. Ide o reálny výsledok na Hisense, nie simulovaný test. Predchádzajúce zlyhania nastávali typicky po 42–47 sekundách. Nejde ešte o dôkaz dohrania celej skladby ani o nezávislé meranie zvuku; nebolo potvrdené, či v tomto pokuse bolo potrebné obnovovanie.

## PRESNÝ PRODUKČNÝ BOD — CHRÁNIŤ
- Jediná produkčná URL: https://music-tesla-bottom8.onrender.com/
- Produkčný commit **`fba7a788a5bd05873d4b83e75f347945a59dc69c`**
- Git tree: `14ac92863c8df9d9a6e1bdf2a1dd0c359ba1465e`
- Render služba: `srv-dbia7fvlk1mc73fnlf1g`, autoDeploy vypnutý
- Render deployment: `dep-dcm1genlot8c738svehg`, live od **23. 12. 2026 19:52:03 SEČ** (18:52:03.425548 UTC)
- `longplay-youtube-overlay/public/tesla-app.js`: blob **`df4c9a64e68b317530b4c3744183f68f7cceb110`**
- `longplay-youtube-overlay/public/index.html`: blob `5ec8111b848f2f403b1bdd9fd5dcbcd16ed3e35d`
- Cache kľúč: `20261223-code5-r5-df4c9a64`
- Živá HTTPS kontrola: root, JS a /health HTTP 200, presné hashe; bez novej telemetrie.

## Čo bolo opravené
R5 jednotne posudzuje existujúce spustenia skladby cez obnovenie poslednej skladby, výber kartou, QR, ďalšiu/predchádzajúcu skladbu a automatický rad. Obnovu pripustí až po potvrdení skutočnej identity, reštartu a kontinuálneho prehrávania v popredí; žiadny nový automatický štart, najviac jedna automatická obnova na potvrdený pokus. Pri obnove uvoľní vlastný pomocný zvukový zdroj a overí posun v blízkosti požadovaného času. Úmyselné prerušenie a neoverené stavy obnovu rušia; konečná chyba sa nesmie zmeniť na falošný úspech.

- 189 nezávislých automatizovaných regresných kontrol prešlo (152 základných, 32 historických, 5 dodatočných); 10 porovnávacích kombinácií bežného prehrávania bez zmeny správania.
- Kontrolovaná skúška QR v skutočnom Chrome s generovaným HTML5 videom a simulovanou chybou kódu 5: 0:43 → jediné obnovenie tej istej skladby → 1:10, potvrdený stav advanced. Nie je to fyzický test televízora.
- Fyzické potvrdenie vlastníka do 4:42 a pokračovanie je samostatný dôkaz. Presná podkladová príčina YouTube Code 5 nie je nezávisle preukázaná.

## Pravidlá budúcich úprav
1. Tento produkčný bod chrániť; bez výslovného schválenia nemeniť prehrávač, dizajn, QR, server, uložené dáta ani správanie Tesla/iOS.
2. Nové zmeny pripravovať v izolovanom TESTe. Porovnať s presným referenčným commitom, vrátane opakovaného prehrávania, QR, prechodu skladieb, pauzy, seek a reštartu. Výsledok simulácie ani Render live nenahrádzajú potvrdenie fyzického zariadenia.
3. Pri regresii je tento commit referenčným kandidátom na bezpečný návrat po porovnaní kompatibility; zachovať pôvodnú URL. Dokument o potvrdenej Tesla verzii zo 16. 12. 2026 zostáva historickou, samostatnou referenciou.
4. Toto je výhradne dokumentačný záznam. Nesmie spustiť nasadenie ani meniť funkčný produkčný kód.
