# Tesla Music — izolovaná oprava MediaSession pauzy pri automatickom prechode

**Dátum:** 10. december 2026, Europe/Bratislava.

## Stav a dôkazová hranica

**Produkčná aplikácia na jedinej pôvodnej adrese** https://music-tesla-bottom8.onrender.com/ má od **18:43:02 CET (17:43:02 UTC)** nasadený kandidát `2e4e0914450d380baf963d5f56e07ef2606a103f`, Render deployment `dep-dcde92e8bjmc738ih4rg` so stavom **live**. Samotné nasadenie, mock testy ani HTTP kontrola **nepotvrdzujú**, že Tesla automaticky prejde A→B→C, ani že prehrávanie pokračuje pri minimalizácii. Zatiaľ **nie je fyzicky overená oprava**.

## Pozorovanie v produkcii pred zásahom

Neautentizovaný klientsky záznam `tesla_transition_diagnostic`, session identifikátor nezverejňujeme, zaznamenal **10.12.2026 približne 18:29–18:31 CET**:

- Na konci skladby A prišlo `ENDED` a bolo prijaté. Aplikácia odoslala `load-request` na B.
- **109 ms po načítavacej požiadavke** sa zaznamenala systémová akcia `media-pause`, následne `pause-call`. `wantPlayback` sa zmenilo na false, teda aplikácia sama vykonala pauzu. Keďže B ešte neprehrávala, systémová akcia sa neodlíšila od zámerného pozastavenia.
- Po ďalšom prehrávaní prišiel nový `ENDED` pre B, požiadavka načítania C a o **133 ms** následná `media-pause` / `pause-call`.
- Tento klient bol v telemetrii označený `desktop`, `j:false` a `n:false` (Tesla UA regex sa nezhodoval a historický Tesla addon nebol aktivovaný). **Bez nezávislého priradenia netvrdíme, že log pochádza z konkrétneho auta vlastníka.** Je to však reálny dôkaz aplikáciou obslúženej systémovej pauzy v kritickom prechodovom okne. Zodpovedá nahlásenému výsledku „názov ďalšej skladby + Pozastavené“.

Predchádzajúce V2/V3 pokusy zlyhali vo fyzickej Tesle. Historická verzia `3e2a7655` mala near-end tick, ktorý commit `84a95241` odstránil, ale jeho návrat V3 sám túto novú príčinu neodstránil.

## Open-source prieskum — použiteľnosť

- [Hiepler/LongPlay](https://github.com/Hiepler/LongPlay) sa už používa ako základ; jeho Spotify orientácia a riešenia pomocným médiom nie sú prenositeľné ako spoľahlivá náhrada bez zmeny zdroja a prehrávača.
- [jwsky/navidrome-music-tesla](https://github.com/jwsky/navidrome-music-tesla) a [MichaelSinz/SimpleWebAudioPlayer](https://github.com/MichaelSinz/SimpleWebAudioPlayer) využívajú vlastný HTML5/audio stream (Navidrome alebo vlastné audio súbory). Nejde o drop-in prehrávanie aktuálneho YouTube IFrame playlistu.
- Open-source YouTube IFrame prehrávače nevedia zaručiť činnosť, keď browser pozastaví stránku alebo YouTube odmietne autoplay. Rozhranie [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference) hlási `onAutoplayBlocked`; [Developer Policies](https://developers.google.com/youtube/terms/developer-policies) obmedzujú funkcie prehrávania nezobrazeného videa. Žiadny nový skrytý prehrávač, oddelený zvuk, tichý keep-alive alebo obchádzanie obmedzení nebol pridaný.

**Výber:** Namiesto nasadenia celej cudzej aplikácie bola izolovaná konkrétna chyba v už existujúcom prehrávacom jadre, bez zmeny poskytovateľa hudby.

## Presná zmena

[Commit iba hlavného prehrávača](https://github.com/lukaslejko-jpg/webstranka/commit/2e4e0914450d380baf963d5f56e07ef2606a103f) mení len `longplay-youtube-overlay/public/tesla-app.js`: **33 vložených, 3 odstránené riadky**.

- Pre `start(B,true)` vyvolaný skutočným prijatým `ENDED` je chránená jedna prechodová epocha na **220 ms**, len kým nový player nie je `PLAYING`.
- V tomto úzkom okne sa ignoruje nanajvýš **jedna** systémová `MediaSession pause` akcia, keď stav iframe je `UNSTARTED`, `BUFFERING` alebo `CUED`; nezavolá sa `pauseVideo`. Ďalšia systémová pauza, oneskorená pauza alebo pause po `PLAYING` normálne funguje. Používateľská pauza tlačidlom v aplikácii funguje vždy.
- Publikovanie MediaSession metadát a keep-alive claim pri automatickom handoffe sa odloží do potvrdeného `PLAYING`, bez nových príkazov `playVideo` a bez obchádzania `onAutoplayBlocked`.
- Ručné Next/Previous, nový výber skladby, fronta, uloženie poslednej skladby, vyhľadávanie, layout a first-load sa nemenia. iPhone `public/stabilna/tesla-app.js` je **identický** s produkčnou východiskovou verziou. Hisense sa nemení.
- Potenciálne riziko: skutočná zámerná pauza cez systémové ovládanie presne počas prvej 220 ms fázy prirodzeného prechodu môže byť zamenená za nevyžiadanú (iba prvý raz). Nepoužíva sa dlhšie okno ani opakované resume pokusy.

## Overenia

- Samostatný preview `https://music-tesla-transition-test-20261209.onrender.com` nasadil tú istú hlavnú JS vetvu, bez zmeny aplikácie používateľa.
- Preview-only `npm prestart` spustilo celé `qa-regression.cjs` + päť nových testov `test/tesla-media-pause-handoff.test.cjs` pred spustením webu; **32/32 PASS, 0 FAIL** v Render app logoch. Pokrývajú automatický ENDED → B a 27 ms systémovú pauzu, druhú systémovú pauzu, 221 ms oneskorenú pauzu, app Pauzu, PLAYING B a ručné Next. Ide o simulovaný YouTube, **nie o zvuk ani background test v aute**.
- GitHub porovnanie produkčnej východiskovej revízie `7f9f9da` s runtime commitom `2e4e091` potvrdilo **jeden zmenený runtime súbor**, bez zmien balíkov, mobilnej vetvy, TV, fronty, dizajnu alebo backendu.
- Render production deployment `dep-dcde92e8bjmc738ih4rg`: **live** dokončený `2026-12-10T17:43:02.674959Z`. Verejná produkčná `/tesla-app.js` už obsahuje `ignoreTransientMediaPause` a `autoMediaHandoff` (overené čítaním aktuálneho URL).
- Ostatné testovacie súbory a preview-only balíkový `prestart` neboli súčasťou produkčného runtime commitu.

## Vypnutie a návrat

Pre interný vývoj `teslaMediaHandoff=0` vypína prechodovú ochranu. **Používateľ má jedinú adresu, netreba mu posielať ďalší parameter.** Bezpečné zdrojové vypnutie je návrat len zmien z commitu `2e4e091` pre `public/tesla-app.js`, nie plošný rollback iných častí. V Renderi je automatické nasadzovanie vypnuté. Ak fyzická skúška zlyhá, výsledok označiť ako FAIL, nie „opravené“.

## Neuzavretá fyzická akceptácia

V zaparkovanej Tesle obnoviť **https://music-tesla-bottom8.onrender.com/**, skontrolovať pôvodný štart poslednej skladby, následne pri minimalizovanom browseri nechať **dva prirodzené prechody A → B → C**, bez stláčania Ďalšia a bez návratu na obrazovku. Overiť aj otvorený prehrávač. Prípadné pokračovanie až po návrate na obrazovku nie je úspech na pozadí. iPhone/TV zostali nezmenené, no ich fyzické preverenie po tomto nasadení neprebehlo.
