# Tesla Music: dôkaz priebehu na jedinej pôvodnej adrese

## Stav k príprave 10. 12. 2026

**Prehrávanie zostáva NEOPRAVENÉ podľa fyzických hlásení vlastníka. Tento krok pripravuje pasívny mobilný záznam; nemení prehrávacie príkazy a nesmie byť označený za opravu.** Pôvodná produkčná adresa zostáva jediným vstupom: <https://music-tesla-bottom8.onrender.com/>. Používateľovi sa neposiela alternatívny host, cesta alebo parameter. Interný preview slúži iba vývoju.

Pred týmto krokom je Render produkcia na `92d676df551ba9d4a13a7443fe3e0874b7493460`, deployment `dep-dcd5prtbedkc73e50ul0`. Nezávislý agent overil tento stav 10. 12. o 12:46 CET, automatické nasadzovanie je vypnuté. V kompletnom intervale 11:22:00–11:46:16 UTC nebol nový `tesla_transition_diagnostic` záznam (`hasMore: false`). Mobilná vetva collector vôbec nemala, preto absencia záznamu nevyvracia chybu. [HTTP kontrola presného root URL](evidence/music-same-url-iphone-headers-20261210.json) o 12:48 CET potvrdila mobilné HTML bez presmerovania pre syntetickú iPhone UA.

Vlastník počas riešenia výslovne povolil skúšku na pôvodnej produkčnej adrese. Toto oprávnenie nepredstavuje fyzický PASS a nemení požiadavku pravdivého stavu. Pred každým nasadením sa musí overiť konkrétny commit a porovnanie OFF/ON. Kým nie je nižšie zapísaný hotový deployment, ide o prípravu.

## Čo presne doložili traja agenti

1. História a [15 scenárov nad štyrmi revíziami](evidence/music-main-transition-causal-probe-20261210.json) rozlišujú dve vetvy, ktoré v hlavnom prehrávači vytvoria názov B + „Pozastavené“: prijatý B PLAYING nasledovaný PAUSED bez app `pauseVideo()`, alebo explicitná MediaSession/app pauza so skutočným `pauseVideo()`. Samotný PAUSED pred B PLAYING sa od `84a95241` ignoruje. Vstupy v reproduktore sú injektované; neidentifikujú skutočnú udalosť v aute.
2. Mobilný kód má jediný `YT.Player` a pri prirodzenom natívnom prechode sám nevydáva pauzu. `visibilitychange` ani `pagehide` mobil nepauzujú. Integrovaný HTML Storage bridge zachováva v1 aj v2 frontu. Hypotézy nefunkčného `playlist` aliasu a straty v2 fronty už boli vyradené, pozri [predchádzajúci audit](music-iphone-transition-regression-20261210.md).
3. **Konkrétna medzera záznamu:** mobilný `startupAutoplayBlocked()` po prvom PLAYING nemá aktívny `startupAttempt` a neskoršie `onAutoplayBlocked` okamžite zahodí. Nový záznam zachytí udalosť pred touto podmienkou, pôvodné startup správanie nemení.

Preukázaný historický rozdiel `3e2a7655 → 84a95241` je odstránenie prechodu pri posledných 0,8 s aj bez ENDED. Simulácia rozdiel potvrdila, V3 obnovenie však vlastníkovi nestačilo. Neskorší neúspech legacy stránky nevyvracia pôvodné fungovanie a nedáva dôkaz pre plošný rollback. Žiadny dnešný fyzický golden stav nebol nájdený.

Hlavný Tesla addon má predvolené brány `/Tesla/i`. Neznáma UA konkrétneho auta zostáva neznáma; nepriradený desktopový boot ju nedokazuje. Hlavná diagnostika už zaznamenáva svoju aktiváciu. Tento krok neprepína addon na všetky zariadenia.

## Izolovaný rozsah

Mobilný diagnostický modul má vlastnú closure v existujúcom `public/stabilna/tesla-app.js`. Nie je nový JS request. Adaptér odovzdáva iba obmedzené skaláre; collector nemá prístup k prehrávaču ani funkciám ovládania.

- HTML sa mení iba v cache značke existujúceho JS assetu. Bootstrap, Storage bridge, DOM a CSS zostávajú rovnaké.
- Nepribúda prehrávač, zvuk, player príkaz, listener, interval alebo samostatný HTTP request. Záznam sa pridáva ako `td` k existujúcemu remote GET.
- Server rozširuje existujúci whitelist; nemení route, response ani remote príkazy.
- Hlavný Tesla JS, jeho handoff addon, Hisense, ostatné TV súbory a vendor core sa nemenia.
- Žiadne názvy skladieb, video ID, raw UA, cookies, uložené session, IP alebo URL sa do diagnostického záznamu neukladajú.

Marker `mobile-diag-20261210-1` potvrdí vykonanie mobilného bootstrapu. `mm` označuje vypočítaný mobileMode, `ql/cl/nl` počty app fronty/očakávaného/natívneho zoznamu, `ci/ni` indexy, `pm` zhodu celého playlistu. `s/y` odlišujú getter a callback, `i` iba zhodu identity, `p/d` pozíciu a trvanie. Generácia `x` označuje pôvodný load požiadavok. Neskorý autoplay block, explicitné Play/Pause a viditeľnosť sú samostatné udalosti.

Bezprostredne po load požiadavke je odpoveď iframe asynchrónna. Okamžitá nezhoda zoznamu sa nesmie označiť za chybu; hodnotí sa až následný priebeh. Server označuje záznamy `client_report`, nie overená identita zariadenia.

## Vypnutie a limity

Pre vlastníka je diagnostika automatická na pôvodnom root URL. Interné OFF/ON porovnanie používa existujúci `teslaDiag=0/1`; používateľ nemusí otvárať tieto varianty.

Záznam sa vypne po 15 minútach jednej stránky a najneskôr **11. 12. 2026 o 01:00 CET (00:00 UTC)**. Buffer je obmedzený na 24 udalostí / 3072 znakov, jeden batch na 6 udalostí / 2000 encoded znakov, najviac raz za 10 sekúnd, vzorka najviac raz za 5 sekúnd. Server zachováva 100 aktívnych stránok, 120 batchov na stránku a 600 celkovo v priebehu 15 minút. OFF, expirácia alebo interná chyba nesmú ovplyvniť prehrávanie.

Úplné vypnutie vo verzii sa dá vykonať nastavením `const ENABLED=false` v samostatnej `MOBILE_TRANSITION_DIAGNOSTICS` closure a nasadením iba tejto zmeny; samotné inaktívne hooky nerobia dodatočné player gettery. Pevná expirácia funkciu vypne aj bez nového deploymentu. Existujúci Tesla handoff má samostatné vypnutie `teslaEndFix=0`; toto nie je iPhone oprava.

## Overenie pred nasadením

**196/196 automatizovaných kontrol PASS**, [presný príkaz, súbory a kontrolné súčty](evidence/music-same-url-off-on-20261210.json). Z toho je 35 nových nezávislých integračných porovnaní celého HTML Storage bridge + mobilného JS + onReady proti `92d676df`, 16 kontrol mobilného collectora a 19 serverových kontrol. Ostatné sú existujúce historické/aplikačné regresné scenáre; názov historického testu s `fb8d076` sa nevzťahuje na dnešný živý Render commit.

OFF/ON/default/expired zachovali príkazy prehrávača, prvé načítanie, v1/v2 frontu, storage, UI, timery, listenery a počet existujúcich requestov. Prázdny stav zachoval päť pôvodných discovery requestov; pending výber pred ready aj posledná skladba sa zachovali. OFF, chýbajúce crypto a expirácia nepridali player gettery. ON reálne vytvorilo batch, takže pozitívne testy nemohli prejsť iba vďaka vypnutému observeru. Neskorý `autoplay-blocked` bol zachytený bez zmeny startup UI. Skutočný výstup collectora prešiel serverovým whitelistom.

Root overil, že jediný runtime diff proti `92d676df` tvorí mobilný HTML marker, mobilný pasívny adaptér a serverový whitelist. Hlavné HTML/JS, Tesla addon, oba Hisense súbory, server routes, závislosti a CORE_LOCK sú bajtovo rovnaké. Nulový rozdiel príkazov v simulácii je dôkaz izolácie pozorovania, nie funkčného prehrávania v aute.

Cloud Chrome bol v tomto pokračovaní skontrolovaný cez app Play aj viditeľné YouTube Play. Podmienené čakanie na ovládanie „Pozastaviť“ vypršalo, čas zostal 0:00. Nebola zobrazená konkrétna blokácia ani chyba. Tento výsledok nepreukazuje príčinu na iPhone/Tesle a neposkytuje fyzický PASS.

## Jediný konkrétny používateľský test po potvrdení deploymentu

Otvoriť/obnoviť **<https://music-tesla-bottom8.onrender.com/>**. Zaznamenať, či prvé načítanie samo spustilo poslednú skladbu. V zaparkovanej Tesle použiť existujúcu frontu aspoň troch skladieb, prípadne raz spustiť A a potom minimalizovať prehliadač. Nechať dva prirodzené konce A → B → C bez Ďalšia alebo Prehrať. Pri zastavení nechať stav bez zásahu; v odpovedi uviesť zariadenie a približný čas, aby sa oddelil správny anonymný priebeh.

Tento jediný odkaz funguje aj pre iPhone v Safari; pre iPhone sa nevytvára ďalšia používateľská adresa. Ak test prebehne iba na iPhone, výsledok sa tak aj označí a nenahradí Tesla akceptáciu. Pokračovanie až po návrate na obrazovku nie je úspech pozadia. Dva prirodzené prechody v minimalizovanej Tesle a pôvodný startup zostávajú neoverené.

## Skutočne nasadené

Zatiaľ v tomto kroku nič. Produkcia je pri príprave na `92d676df`. Táto sekcia sa zmení až podľa výsledku Render a HTTP kontroly konkrétneho deploymentu.
