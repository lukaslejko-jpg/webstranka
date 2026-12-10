# Tesla Music: neúspešná skúška V3 a záznam udalostí z klienta

> **Aktualizácia 10. 12. 2026 napoludnie:** vlastník hlási aj nefunkčné pozadie a prechody na iPhone, otvorenom priamo v Safari na pôvodnej adrese. [Nový nezávislý audit](music-iphone-transition-regression-20261210.md) potvrdzuje doručené verzie, oddeľuje fyzický FAIL od simulácií a vyradil nepodloženú zmenu playlist API argumentov. Produkcia je stále `92d676d`; nový playback zásah sa nenasadil. Žiadny iPhone ani Tesla PASS sa nevyvodzuje z nezmenených súborov.

## Aktuálny stav po nasadení diagnostiky

**Od 10. 12. 2026 09:04:31 CET je na pôvodnej produkcii dočasná diagnostika, commit `92d676df551ba9d4a13a7443fe3e0874b7493460`. Prehrávacia logika sa týmto krokom nemení a problém nie je označený za opravený.** [PR #7](https://github.com/lukaslejko-jpg/webstranka/pull/7). Doručenie správnych súborov bolo potvrdené o 09:05:09 CET. Samotný záznam z používateľovej Tesly zatiaľ chýba.

## Stav 10. 12. 2026 ráno

**V2 aj V3 majú podľa vlastníka fyzický FAIL v Tesle. Prehrávanie nie je označené za opravené.** Po dohraní A sa zobrazí názov ďalšej skladby B, no prehrávač zostane na „Pozastavené“ a B nezačne hrať. Vlastník predtým potvrdil aj zastavenie pri otvorenom prehrávači a funkčné ručné Ďalšia. Jeho posledné spresnenie názvu B nahrádza skoršiu odpoveď, že zostal názov A.

V3 bol skutočne nasadený 9. 12. 2026 o **20:54:48 CET** na pôvodnej adrese <https://music-tesla-bottom8.onrender.com/>: commit `88a67b61990e3b321aa4786bbe8ac2d139e249dc`, Render deployment `dep-dccr3sflot8c73a0dfm0`. Ranné nezávislé overenie o **08:33 CET** a následná kontrola rootom potvrdili ten istý live commit. Root HTML, hlavný JS aj addon mali HTTP 200 a presnú bajtovú zhodu so zdrojom. [Sanitizovaný ranný záznam](evidence/music-tesla-morning-production-20261210.json). [PR #6](https://github.com/lukaslejko-jpg/webstranka/pull/6) je aktualizovaný na fyzický FAIL.

Toto potvrdzuje stav servera. Nepotvrdzuje, aký JS má už otvorený prehliadač v aute, či jeho UA obsahuje Tesla token, či sa addon načítal, ani aké udalosti YouTube a MediaSession prišli pri prechode. Doterajšie app logy tieto údaje neobsahujú. V rannom intervale 07:30–08:33 CET bol viditeľný štart procesu a pomalé vyhľadávanie s fallbackom; nejde o playback stopu ani dôkaz novej regresie nasadenia.

## Čo presne potvrdzuje história

Porovnané celé zdroje: posledný základ `3e2a7655cbc7ae7fd10dd1d4ed857415e237f562`, odstránenie fallbacku `84a95241d6ffa16a49c7b170db37981808c0d83d`, decembrový základ `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9`, neúspešný V2 `11c230d27816080b01158d25e065634a47e3c464` a V3 `88a67b61990e3b321aa4786bbe8ac2d139e249dc`.

| Dôkaz | Potvrdené | Čo z neho nevyplýva |
|---|---|---|
| Pôvodný zdroj a simulácia bez ENDED | `tick()` vedel pri zostávajúcom čase pod 0,8 s vyvolať `next()` po 80 ms. `84a95241` túto cestu odstránil. | Že skopírovanie časovania vyrieši dnešné zastavenie B v aute. |
| Porovnanie príkazov pri bežnom ENDED | Starý aj nový vlastník volajú rovnaké `loadVideoById({videoId: B, startSeconds: 0})`. | Že sa B v Tesle skutočne rozhrá alebo že chýba dodatočný príkaz Play. |
| V3 129/129 simulovaných testov | Obnovená izolovaná časová cesta, ochrany pauzy/seeku/dvojitého prechodu, zachované mock správanie. | Fyzické prehrávanie, minimalizácia alebo zvukový autostart. |
| Skúška vlastníka 10. 12. | A skončí, zobrazí sa B, ostane Pozastavené. V3 nevyhovel. | Presné poradie callbackov, stav oprávnenia autoplay alebo identita JS v aute. |
| Neskorší neúspech `/hisense-legacy.html` | Samotný historický rollback nebol potvrdený ako oprava. | Vyvrátenie skúsenosti vlastníka, že pred decembrovým zásahom prehrávanie fungovalo. |

Pri B `PLAYING` na čase 0 a následnom `PAUSED` moderný handler okrem textu zruší zámer prehrávať a pozastaví existujúce keep-alive audio. Pôvodný handler nemal identické následné spracovanie. To však nastáva **až po prijatej PAUSED udalosti**; nie je tým dokázaná príčina prvého pozastavenia. Starý finálny MediaSession pause handler a nový `pausePlayback()` majú tiež odlišné následné účinky. Neprenášame ich naslepo a nepridávame ani nerozširujeme tiché audio.

Názov B znamená zvolenú ďalšiu skladbu a pokus o jej štart, nie potvrdený zvuk. Rovnaký výsledný text môže v simulácii vzniknúť po B PLAYING → PAUSED, po MediaSession Pause alebo po autoplay block nasledovanom PAUSED. Bez stopy z auta by výber jednej príčiny bol odhadom.

## Dočasná pasívna diagnostika

Tento krok **nemení prehrávanie a nie je ďalšou opravou**. Účelom je zachytiť jediné opakovanie chyby na pôvodnej adrese, ktorú vlastník vie otvoriť v Tesle. Novší výslovný pokyn vlastníka povoľuje úzko ohraničené skúšky na tomto origin; nepovoľuje plošný rollback ani tvrdenie úspechu bez auta.

Samostatne ohraničená diagnostická closure je vložená do existujúceho hlavného JS. Dostáva iba skalárne hodnoty; nedostáva hráč, nesmie ho ovládať a nepridáva Play, Next, retry, seek, prehrávač, zvuk, periodický časovač ani sieťový endpoint. Existujúci poll `/api/simple-remote` môže k už plánovanej GET požiadavke pripojiť obmedzený parameter `td`. Jeho časovanie, timeout a odpoveď zostávajú rovnaké. Nepribúda ani požiadavka na ďalší JS asset. Cache značka existujúceho hlavného súboru umožňuje pri obnovení načítať túto verziu.

Zaznamenávajú sa iba: pevná značka buildu, hrubá kategória UA a výsledok Tesla detekcie, aktivácia/načítanie addonu, viditeľnosť, číselné epochy a stavy, čas/trvanie, zámer prehrávať, príznak požiadavky pauzy, zhoda identity `match/missing/other`, príkaz na načítanie, prijatie/odmietnutie udalosti, arm/fire/cancel historického handoffu, autoplay block a zdroj pauzy app/MediaSession. Nezaznamenávajú sa názvy, video ID, hľadané výrazy, raw UA, IP, cookies, prihlasovacie údaje ani existujúca remote session. Diagnostický nonce je nový dočasný náhodný identifikátor iba pre túto stránku; neukladá sa do storage.

Klient uchováva obmedzený buffer, najviac šesť udalostí v jednom batche a najviac 2000 znakov po URI encodingu. Flush je najviac raz za 10 s v existujúcom polli, vzorka najviac raz za 5 s cez existujúci tick. Platnosť je najviac 15 minút od načítania a najneskôr do **11. 12. 2026 00:00 UTC, teda 01:00 CET**. Server prijíma iba pevne povolené enumy, čísla a booleany, ohraničuje počet stránok na 100, zápisy na 120 batchov/stránku/15 minút a globálne na 600 batchov/15 minút. Výnimka v diagnostike nesmie zastaviť pôvodnú požiadavku ani prehrávanie.

Serverové logy sú označené `tesla_transition_diagnostic` a `source: client_report`. Ide o neautentizovaný report klienta; verejný vstup nie je autoritatívnym serverovým dôkazom prehrávania v Tesle. Na priradenie treba čas skúšky vlastníka a súvislú postupnosť tej istej dočasnej stránky. Syntetické kontrolné payloady musia byť v dôkazoch označené ako syntetické. Prerušený poll alebo zmrazený JS môžu zabrániť doručeniu; chýbajúci log sám neurčuje príčinu.

### Čítanie kompaktnej stopy

Obal má `v:1`, `p` ako diagnostický nonce a `e` ako pole udalostí. `receivedAt` je serverový UTC čas v milisekundách; klientské `t` je relatívny čas od načítania, `q` poradie udalosti a `k` pevný druh udalosti. Medzery v `q` môžu znamenať orezanie obmedzeného buffera alebo nedoručený poll; nejde o bezstratový audit.

| Polia udalosti | Význam |
|---|---|
| `b` | Pevná značka diagnostického alebo hlavného JS; iba pri boot |
| `u`, `j`, `f` | Hrubá kategória UA, Tesla regex zhoda, režim prepínača prehrávacieho addonu |
| `m`, `n` | Modul historického handoffu načítaný, vypočítané povolenie jeho aktivácie |
| `x`, `a`, `g`, `z` | Playback, applied, playing a ended epoch |
| `s`, `y`, `i` | Getter stav, callback stav a zhoda skutočnej identity s aktuálne vybranou skladbou |
| `p`, `d` | Pozícia a trvanie v milisekundách; tieto vnútorné číselné polia sa odlišujú od nonce v obale |
| `w`, `o`, `v` | Zámer prehrávať, čakajúca pauza, viditeľnosť dokumentu |
| `h`, `c` | Čakajúci seek a existujúca HTML5 recovery vetva |
| `r`, `ec` | Pevný dôvod prijatia/odmietnutia, prípadne číselný YouTube error iba pri yt-error |

Príklad dôkazovej hranice: `load-request` s novou epochou dokazuje zaznamenaný pokus vlastníka zavolať načítanie, nie zvuk. Následné `state-accept` pre PLAYING a potom PAUSED pomôžu odlíšiť krátko potvrdený štart od odmietnutého štartu. `media-pause` pred `pause-call` označí cestu cez MediaSession; `app-pause` cestu cez vlastné tlačidlo. Žiadny z týchto záznamov sám osebe nepreukazuje počuteľný zvuk.

Pôvodný addon loader je async: prvý boot môže mať `m:false`, aj keď sa addon o chvíľu načíta. Rozhodujú aj neskoršie samples a udalosti. `m` a `n` samy nepreukazujú vykonanie prechodu; na to slúžia `handoff-arm/fire/cancel`. Vymenované obmedzenia citlivých údajov platia pre nový diagnostický payload a jeho serverový marker. Pôvodné existujúce logy aplikácie sa týmto krokom nemenia.

### Vypnutie

`?teslaDiag=0` vypína diagnostiku pre dané načítanie: <https://music-tesla-bottom8.onrender.com/?teslaDiag=0>. Voľba sa neukladá. Po časovom limite sa diagnostika sama zastaví. Existujúci prepínač prehrávacieho V3 addonu zostáva nezávislý: `?teslaEndFix=0` vypína historický handoff. Kombinácia `?teslaDiag=0&teslaEndFix=0` vypína obe doplnkové časti.

## Overenie, nasadenie a zostávajúci krok

Root po integrácii spustil **169/169 automatických kontrol, 0 fail**: 129 existujúcich regresných kontrol, 24 nových klientskych diagnostických kontrol a 16 serverových. Klientsky agent aj nezávislý reviewer overili skutočný wire kontrakt klient → server; všetky pripravené batche sa prijali bez prístupu k response. Ide o simulovaný kontrakt, nie o test auta.

OFF sa porovnával s celým zdrojom `88a67b6`, vrátane počtu getterov a presných URL. ON zachováva playback/UI/storage/timery/počty požiadaviek po odstránení iba diagnostického `td`. Test B PLAYING0 → PAUSED0 potvrdzuje, že chyba zostáva reprodukovaná a diagnostika ju iba zaznamená. Pokryté sú MediaSession aj app pauza, autoplay block, chyby, stale event, arm/fire/cancel, chýbajúci collector, výnimky diagnostických getterov/funkcií, OFF, hranice expiry a zachovanie oboch boot značiek pri naplnenom buffere. Hodiny testov sú deterministicky v aktívnom intervale; ON nie je náhodne vypnuté expiráciou.

Serverové testy overujú presné pôvodné GET/HEAD/POST route callbacky v `node:http` harnessi, nie celý Express proces. Pokrývajú valid/invalid/duplicate `td`, neznáme polia, typy/rozsahy, prototype kľúče, Unicode, limits, clock/query/logger exceptions a nulový prístup k response. Nezávislé review skontrolovalo aj samotnú registráciu v Express serveri: po odobratí importu a jednej registrácie je server bajtovo totožný s východiskom.

Chránený diff voči `88a67b6` je prázdny pre vendor, `/stabilna`, `/overenie`, Hisense HTML/legacy JS, `tesla-terminal-end-addon.js`, package a lockfiles. Vendor/LongPlay tree zostáva `7af3e7fd67ed6d2dfe74b2ded27967920cff688b`. Root prečítal celý runtime diff a `git diff --check` prešiel.

| Súbor kandidáta | SHA-256 |
|---|---|
| `public/index.html` | `63e486759d56d4cad892406d041885312c3f4c982c7403c3e9d1c2be2c3623cd` |
| `public/tesla-app.js` | `9941a5e3d353c7c2246f6711941d204d69abb5464bcee802b8e8c37e53ad877b` |
| Nezmenený `public/tesla-terminal-end-addon.js` | `8f8347c379858828a58134872d918aa7e79fbfb3e771309dca2bf034ea50fc8a` |
| `server.js` | `70a4af6d5e0d3c46b3ae98d5abd17fca005144a48404852a482275e2b5a05874` |
| `tesla-transition-diagnostic-server.js` | `3f8e1a75b7ae77adc60449a611eb53953d84c7c2c2d63f2b3641dfcb1982e9ef` |

Reprodukcia:

```sh
node --test longplay-youtube-overlay/qa-regression.cjs longplay-youtube-overlay/test/bottom8-background.test.cjs longplay-youtube-overlay/test/tesla-transition-history.test.cjs longplay-youtube-overlay/test/tesla-terminal-end-addon.test.cjs longplay-youtube-overlay/test/tesla-existing-qa-addon-on.test.cjs longplay-youtube-overlay/test/tesla-transition-diagnostics.test.cjs longplay-youtube-overlay/test/tesla-transition-diagnostic-server.test.mjs
```

### Skutočné nasadenie

V oboch prostrediach je rovnaký zdrojový commit [`92d676df551ba9d4a13a7443fe3e0874b7493460`](https://github.com/lukaslejko-jpg/webstranka/commit/92d676df551ba9d4a13a7443fe3e0874b7493460). Auto-deploy zostáva OFF. Po overení preview sa produkčná vetva posunula z `88a67b6` na `92d676d` bez force push a bez zmeny konfigurácie služby. Vyvolaný bol jeden preview a jeden produkčný deploy.

| Prostredie | URL | Deployment | Live od, CET |
|---|---|---|---|
| Oddelený preview | <https://music-tesla-transition-test-20261209.onrender.com/> | `dep-dcd5n8q9lscs73e5auv0` | 10. 12. 2026 08:58:57 |
| Pôvodná produkcia | <https://music-tesla-bottom8.onrender.com/> | `dep-dcd5prtbedkc73e50ul0` | 10. 12. 2026 09:04:31 |

Produkčný presný Render `finishedAt` je `2026-12-10T08:04:31.051875Z`. Root samostatne overil live commit a o 09:05:09 CET tri hlavné HTTP súbory: všetky HTTP 200 a presná zhoda uvedených hashov. [Produkčný HTTP záznam](evidence/music-tesla-diagnostic-production-http-20261210.json). Produkcia naďalej obsahuje V3 handoff; nový commit pridáva pozorovania, nie ďalší prehrávací pokus.

Na preview prešlo deväť HTTP kontrol: health a osem statických odpovedí, vrátane main root default/OFF/ON, hlavného JS, addonu, iPhone root/mobile a mobilného JS. Všetky boli 200 a súbory sa zhodovali so zdrojom. Pôvodný remote GET bez `td`, s platným syntetickým `td` aj s neplatným `td` mal identické bajty odpovede, ETag a `no-store`. Jediný platný syntetický report bol v Renderi potvrdený; neplatný ďalší report sa v úplnom kontrolovanom intervale neobjavil. Toto je test transportu, nie auta. [Úplný preview HTTP/remote/log záznam](evidence/music-tesla-diagnostic-preview-20261210.json).

Cloud Chrome na preview približne 08:59–09:00 CET obnovil pri OFF aj ON rovnaký uložený názov, 45 kariet, rovnaké ovládanie a seek 0. Oba načítali hlavný JS `diagnostic-20261210-1` a nezmenený addon `20261209-3`. V oboch ostalo hlásenie „Automatické prehrávanie je blokované. Stlač Prehrať.“; nezamieňa sa to za zachovaný zvukový autostart. V ON prišli oba build markery, načítanie, `autoplay-blocked` a `failure` do Renderu. [Konkrétny cloudový záznam](evidence/music-tesla-diagnostic-cloud-preview-20261210.json) je výslovne označený ako root-controlled desktop, nie Tesla. Z neho sa nevyvodzuje príčina auta.

Produkčný druhý agent nezávisle potvrdil iPhone root/mobile smerovanie, mobilný JS a health. Remote OFF/valid/invalid odpovede sa opäť presne zhodovali. Jeho jediný syntetický report bol zalogovaný o 09:06:17 CET, neplatný ďalší report nie. [Produkčný kontrakt a log dôkaz](evidence/music-tesla-diagnostic-production-contract-20261210.json). Root navyše skontroloval úplný interval diagnostických logov od deploymentu do **09:07:05 CET**: obsahoval iba tento vopred označený syntetický nonce, žiadnu novú stopu priraditeľnú používateľovej Tesle. Preto zostáva stav **nasadená diagnostika, príčina B + PAUSED v aute zatiaľ nezachytená, prehrávanie neopravené**.

Prípadné ďalšie dokumentačné commity zaznamenávajú výsledky bez zmeny runtime a bez ďalšieho deployu.

### Neskorší nepriradený záznam načítania

O **09:09:01 CET** prišiel jeden nový klientsky batch s oboma build markermi. Uvádza `u:desktop`, `j:false`, `f:default`, `m:false`, `n:false`: pre tento klient sa nezhodoval Tesla UA token a historický prehrávací addon nebol povolený. Kompletná kontrola do **09:11:45 CET** neobsahovala ďalšiu udalosť tejto stránky, iba dva boot záznamy. Vlastník zatiaľ nepotvrdil priradenie k svojmu autu; môže ísť aj o iný desktop klient alebo náhľad stránky. **Nie je to potvrdenie UA Tesly, príčiny zastavenia ani prehrávania.** Na základe tohto nepriradeného vstupu sa prehrávacia konfigurácia nemení.

### Jediný diagnostický krok pre vlastníka

Po potvrdenom diagnostickom nasadení bol vlastník požiadaný v zaparkovanej Tesle obnoviť pôvodnú adresu a **jedenkrát nechať A dohrať pri otvorenom prehrávači**, bez Ďalšia a bez opätovného Prehrať. Po zastavení nechá stránku ešte 30 sekúnd otvorenú, aby existujúci poll odoslal obmedzené batche, a oznámi výsledok; stopy sa načítajú z Renderu. Tento diagnostický pokus nenahrádza pôvodné akceptačné kritérium. Oprava musí neskôr zvládnuť dva prirodzené prechody A → B → C pri minimalizácii a zachovaný pôvodný štart poslednej skladby. Pokračovanie až po návrate na obrazovku nie je úspech pozadia.
