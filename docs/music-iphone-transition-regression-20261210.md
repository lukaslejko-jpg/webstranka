# Tesla Music: nové zlyhanie v Safari na iPhone, 10. 12. 2026

## Stav

**Následné zadanie vlastníka: jediná adresa je `https://music-tesla-bottom8.onrender.com/`, bez používateľských parametrov alebo ďalších prehrávačov. Pôvodný návrh testu `?mobile=1` je stiahnutý. Pokračovanie a skutočný stav nasadenia sa zaznamenávajú v [zázname na rovnakej adrese](music-same-url-transition-observation-20261210.md). Nasledujúci audit opisuje stav pred týmto pokračovaním.**

**Neopravené. Vlastník hlási zlyhanie pozadia aj automatického pokračovania na iPhone, ktorý otvoril priamo v Safari na pôvodnej adrese. Tesla má už predtým potvrdený fyzický FAIL. Tento audit nemení produkciu a nevytvára nový „golden“ stav.**

Produkcia zostáva na [`92d676df551ba9d4a13a7443fe3e0874b7493460`](https://github.com/lukaslejko-jpg/webstranka/commit/92d676df551ba9d4a13a7443fe3e0874b7493460), Render `dep-dcd5prtbedkc73e50ul0`, live od **10. 12. 2026 09:04:31 CET**. Auto-deploy je vypnutý. Tento commit pridal pasívnu diagnostiku hlavnej vetvy; nie je opravou potvrdenou v aute. [Predchádzajúci záznam](music-tesla-client-evidence-20261210.md).

Audit vykonali paralelne traja agenti: história mobilného kódu a reproduktory; nezávislé nasadenia/HTTP/logy; izolácia zmien a verejný kontrakt YouTube. Root preveril zdroje, výsledky a existujúci mobilný preview v cloud Chrome. Žiadny z týchto prístupov nedáva diaľkový prístup k Safari vlastníka alebo k prehliadaču jeho Tesly.

## Rozlíšenie dôkazov

| Oblasť | Potvrdené | Nepotvrdené |
|---|---|---|
| Tesla | Podľa vlastníka A dohrá, objaví sa názov B, ostane „Pozastavené“. Ručná Ďalšia spustí inú skladbu. V2 aj V3 zlyhali. | Presná udalosť, ktorá pozastavila B; autoplay stav, UA a skutočný JS otvoreného auta. |
| iPhone | Nové hlásenie vlastníka: nefunguje pozadie ani automatické pokračovanie. Otvoril priamo Safari na pôvodnej adrese. | Presná načítaná vetva, uložený stav, prijatý natívny playlist a postupnosť udalostí iframe. Otvorenie Safari sa nesmie zamieňať za dôkaz konkrétnej UA. |
| História | `84a95241` odstránil cestu `tick → 80 ms → next` pri posledných 0,8 s, ktorú mal `3e2a7655`. Simulácia rozdiel reprodukovala. | Že samotné obnovenie tejto cesty dnes vyrieši B + PAUSED; fyzický V3 taký úspech nepotvrdil. |
| Hisense legacy | Neskorší fyzický pokus s `/hisense-legacy.html` podľa vlastníka tiež zastal. | Že pôvodné fungovanie pred zásahom neexistovalo. Plošný rollback nemá úspešnú dnešnú akceptáciu. |
| HTTP | Deväť odpovedí produkcie potvrdzuje správne súbory a existujúci výber režimu. | Zvuk, skutočný telefón, prvý autostart ani background. |
| Cloud Chrome | Existujúci mobilný preview načítal uložený názov a ovládanie; startup hlásil blokovanie. Ani následné kliknutie nepotvrdilo PLAYING alebo pohyb času. [Záznam](evidence/music-iphone-cloud-check-20261210.json). | Príčina v iOS/Tesle alebo úspešné prehrávanie. |

Prvý historický rozdiel je preukázaná regresia logiky. **Nie je to úplná príčina všetkých aktuálne hlásených zlyhaní.** Simulácie ani nezmenené bajty nesmú prebiť hlásenie vlastníka z fyzického zariadenia.

## Nasadenie a izolácia iPhonu

[HTTP dôkaz](evidence/music-iphone-http-routing-20261210.json) bol získaný približne **12:01 CET**, cez reprezentatívne, výslovne syntetické UA. [Render a logy](evidence/music-iphone-render-audit-20261210.json).

Pri bežnej iPhone UA server pre `/` a `/index.html` vracia `/stabilna/index.html`. Ten importuje `/stabilna/tesla-app.js?v=bottom8-queue-20261208-1`; neimportuje nový hlavný diagnostický kód ani Tesla handoff addon. Pri explicitnom `mobile=1` server aj klient vyberú mobilnú vetvu bez závislosti od UA. Pri `mobile=0` alebo desktopovej UA bez Apple Mobile indikátora je možná hlavná vetva. Vlastníkovi taký režim bez dôkazu nepripisujeme.

Mobilné HTML aj JS majú medzi `fb8d076` (8. december), `88a67b6` a `92d676d` presne rovnaké bajty:

| Súbor | SHA-256 |
|---|---|
| `public/stabilna/index.html` | `e2f05995db98c728b08a879564a703ee3f159cb8fb26c485dcca625a6ede1fe1` |
| `public/stabilna/tesla-app.js` | `8c2b451006137193036493569b6a86601a3b664849377ee2ed471ef952a1bfad` |

Nový serverový diagnostický middleware bez `td` pokračuje do pôvodného handlera. Nemení odpoveď ani frontu. Preto návrat `92 → 88` alebo `92 → fb8` **nedodá bežnej mobilnej vetve iný prehrávací súbor**. To neznamená, že je iPhone funkčný; znamená to, že taký rollback nemá pre túto vetvu preukázaný opravný účinok.

## Kandidát zmeny API argumentov bol vyradený

Mobil používa `loadPlaylist({playlist: ids, index: 0, startSeconds, suggestedQuality: 'default'})`. [Oficiálna referencia](https://developers.google.com/youtube/iframe_api_reference#loadPlaylist) dokumentuje pole ID pozične, prípadne objekt s `list`. Existujúci mock v `bottom8-background.test.cjs` číta priamo `x.playlist`, takže neoveruje skutočné prijatie playlistu providerom.

Samotný rozdiel vo verejnej dokumentácii však **nie je dôkaz chyby**. Dvaja agenti nezávisle skontrolovali aktuálne verejné zdroje widgetu, embed shellu a playera. ES5 build `b6fad11a` aj ES6 build `98ec7f09` vlastnosť `playlist` zachovajú a reálne z nej vytvoria položky. Pozičné pole sa interne prevedie na tú istú vlastnosť. Šesť izolovaných prípadov so skutočnými normalizátormi dalo rovnaké ID, poradie, index a čas pre oba tvary.

[Podrobný dôkaz, časy a kontrolné súčty](evidence/music-iphone-provider-contract-20261210.md). [Výsledky normalizácie](evidence/music-iphone-provider-normalization-20261210.json). Nejde o spustenie celého YouTube prehrávača ani o fyzický test. Presný build alebo experiment pridelený vlastníkovi nepoznáme.

**Adaptér argumentov sa neimplementoval a nenasadil ako oprava.** Jednostranný mock, ktorý by zámerne odmietol existujúci alias, by vytvoril falošný dôkaz regresie.

## Test uloženého stavu a podmienený scenár neprijatého zoznamu

[Reprodukčný skript](../longplay-youtube-overlay/test/manual/mobile-state-probe.cjs) a [jeho výsledok](evidence/music-iphone-state-probe-20261210.json) používajú existujúci VM harness. Nejde o Safari alebo YouTube.

1. **Nekompatibilita schém sa v integrovanom štarte nepotvrdila.** Hlavná vetva zapisuje `teslaYT:session` v2 a samotný mobilný JS prijíma v1. Pôvodný izolovaný probe preto vykázal stratu A/B/C na A. Nezávislé review však odhalilo, že tento probe nespustil inline Storage bridge z `stabilna/index.html`: ten už v produkcii pri čítaní mapuje v2 na v1 a mobilné zápisy oddeľuje do archívneho kľúča. Skutočný bridge zachoval A/B/C aj pôvodný raw v2. JS-only scenár je negatívna kontrola neúplného harnessu, **nie dôkaz produkčnej chyby ani dôvod na storage patch**. Reproduktor bol doplnený o skutočný HTML bootstrap; úložisko aplikácie sa nemení.
2. **Predpoklad prijatého natívneho zoznamu.** `mobileCycle` vznikne pred `loadPlaylist`. Ak mock následne hlási prázdny alebo jednopoložkový zoznam a konečný PAUSED, aplikácia neposunie ďalšiu skladbu. Pri skutočnom ENDED funguje existujúci fallback po 1 200 ms. Nemáme záznam, že iframe vlastníka prijal práve taký zoznam alebo takú udalosť. Nepridáva sa ďalší pause retry.

Pri `mobileMode === true` sa explicitné `pauseVideo()` v kontrolovanom kóde volá iba z používateľského Play/Pause. `pagehide` a `visibilitychange` ukladajú/synchronizujú stav, nepauzujú. Pomocné audio je v tomto režime `null`. Tým nie je vysvetlená prípadná pauza vo vnútri iframe.

## Serverové chyby a hranice pozadia

V kontrolovanom intervale 10:45–12:00 CET sa vyskytli parser varovania `DecoratedAvatarView`, timeouty vyhľadávania a prázdne výsledky. Môžu brániť doplneniu jednopoložkovej fronty. **Nevysvetľujú samy osebe pauzu už pripravenej B vo viacpoložkovom natívnom zozname**, ktorý prehráva YouTube priamo. Nebola potvrdená aktualizácia priamo pripnutej `youtubei.js@18.3.0`; súbor závislostí je v porovnaných verziách rovnaký. Server sa reštartoval bez nového deploymentu, presný dôvod nie je z dostupného záznamu určený. Päťminútové metriky neukázali vyčerpanie RAM; nevylučujú krátke výkyvy.

Podľa [WebKit](https://webkit.org/blog/8970/how-web-content-can-affect-power-usage/) môže iOS neaktívne stránky suspendovať. JavaScriptový timer alebo callback preto negarantuje prechod na pozadí. [YouTube](https://developers.google.com/youtube/terms/developer-policies-guide) navyše v pravidlách výslovne vylučuje funkciu prehrávania pri minimalizovanom/zatvorenom okne API klienta. Dokumentované natívne zoznamy sú použiteľná verejná cesta prehrávania; **podporovaná cesta na vynútenie pozadia nezávisle od týchto obmedzení sa nenašla**.

Tieto pravidlá a platformové limity sa nesmú vydávať za dôkaz, že presne ony spôsobili dnešné zastavenie, ani za vyvrátenie predchádzajúceho fungovania. Nepridáva sa skrytý player, tiché audio alebo obchádzanie obmedzení.

## Čo je pripravené a čo sa nenasadilo

- Samostatná [QA stránka kontraktu](../longplay-youtube-overlay/test/manual/playlist-contract.html) porovná dva tvary volania s jedným viditeľným iframe a viditeľnými gettermi. Nie je pripojená k aplikácii, nečíta jej storage a neovláda existujúci prehrávač. Prešla syntaktickou kontrolou; **nie je nasadená ani fyzicky overená**. Nepredstavuje kandidáta opravy.
- Nezmenili sa existujúce runtime súbory, jadro, HTML/CSS aplikácie, startup, fronta, Next/Previous, iPhone ani TV správanie. Dokumentácia, dôkazy a samostatný reproduktor nie sú nový playback deployment.
- Existujúci V3 sa dá vypnúť parametrom `teslaEndFix=0`; dočasná hlavná diagnostika `teslaDiag=0`. Kombinovaný odkaz je <https://music-tesla-bottom8.onrender.com/?teslaEndFix=0&teslaDiag=0>. Tieto moduly sa pri správnej mobilnej vetve vôbec nenačítavajú. Vypnutie preto nie je vydávané za iPhone opravu.
- Pôvodný preview aj produkcia zostávajú na `92d676d`; tento audit nespustil Render deploy a neposunul produkčnú vetvu.

Rozsah kontroly tohto dokumentačného kroku: reproduktor bootstrapu, šesť normalizačných prípadov providera, syntax samostatnej QA stránky, parsovanie JSON dôkazov a kontrola prázdneho runtime diffu. Predošlých 169 simulovaných kontrol sa neprezentuje ako nový fyzický test ani ako dôkaz opravy. Žiadny nový playback addon nemá podložený prínos, preto sa nové OFF/ON nasadenie nevykonalo.

## Jediná používateľská adresa

**Odkaz pre Tesla aj Safari:** <https://music-tesla-bottom8.onrender.com/>

Vlastník výslovne odmietol ďalšiu adresu aj parameter `mobile=1`. Tento parameter bol iba internou diagnostickou pomôckou; nie je ďalším pokynom vlastníkovi ani opravou. Výber prehrávača musí na pôvodnom root URL zostať automatický. Konkrétny nasledujúci test a jeho podmienky sú v [aktuálnom zázname](music-same-url-transition-observation-20261210.md).

Ani prípadný iPhone PASS nenahradí pôvodnú Tesla akceptáciu: dva prirodzené prechody v zaparkovanej Tesle s minimalizovaným prehliadačom a zachované prvé načítanie. **Táto akceptácia zostáva nesplnená.**
