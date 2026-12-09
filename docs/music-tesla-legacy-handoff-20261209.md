# Tesla Music: úzky návrat pôvodného časovania prechodu

## Stav a dôvod

**Pripravený kandidát, 129/129 automatických kontrol PASS; úspech na Tesle nie je potvrdený.** V2 `11c230d` vlastník po nasadení označil za neúspešný. Jeho posledné spresnenie je, že **naskočí názov ďalšej skladby B**, potom „Pozastavené“ a hudba nepokračuje. [Záznam neúspešného pokusu](music-tesla-production-trial-20261209.md) zostáva zachovaný.

Vlastník následne výslovne žiadal prevziať iba staré nastavenia súvisiace s pozadím a prechodmi, ostatné ponechať. Pokyn použiť pôvodnú produkčnú adresu na skúšku stále platí, pretože inú adresu v Tesle nevie otvoriť. Toto nie je súhlas s plošným rollbackom, s druhým prehrávačom ani so zmenou prvého načítania či mobilnej/TV vetvy.

## Konkrétna prevzatá časť

Zdrojom je [`3e2a7655cbc7ae7fd10dd1d4ed857415e237f562`](https://github.com/lukaslejko-jpg/webstranka/blob/3e2a7655cbc7ae7fd10dd1d4ed857415e237f562/longplay-youtube-overlay/public/tesla-app.js), posledný nasadený základ pred decembrovými zmenami. Jeho existujúci `tick()` bežal každých 350 ms a obsahoval:

```js
if (current && d > 1 && c > 0 && d - c < .8 && lastAuto !== current.id) {
  lastAuto = current.id;
  setTimeout(next, 80);
}
```

Táto vetva **nečakala na callback ENDED**. Zmena [`84a95241`](https://github.com/lukaslejko-jpg/webstranka/commit/84a95241d6ffa16a49c7b170db37981808c0d83d) ju odstránila. Ani následný V2 doplnok ju nevrátil: ten čakal na ďalší potvrdený ENDED po PAUSED.

Dvaja agenti porovnali celé historické zdroje, nie iba názvy commitov. Pri A na 99,5/100 s a starom 80 ms časovači sa zavolá `loadVideoById({videoId: B, startSeconds: 0})` ešte pri stave A `PLAYING`. Po skutočnom ENDED používajú stará aj nová verzia presne rovnaké volanie pri stave A `ENDED`. **Rozdiel, ktorý sa vracia, je časovanie rovnakého príkazu.** V tomto prechode nie je historický chýbajúci príkaz `playVideo()` ani `cueVideoById()`.

Oficiálny [YouTube IFrame API reference](https://developers.google.com/youtube/iframe_api_reference) dokumentuje `loadVideoById()` ako načítanie aj prehrávanie a tiež udalosť `onAutoplayBlocked`. Neposkytuje záruku, že odoslanie o zlomok sekundy skôr zachová oprávnenie na prehrávanie v Tesle. Také vysvetlenie preto zostáva hypotézou, nie potvrdenou príčinou auta.

## Rozsah prenosu a ochrany

Kandidát nahrádza neúčinnú V2 policy jedinou izolovanou policy pre historický handoff. Používa existujúci tick a pôvodný jednorazový odklad 80 ms; nepridáva druhý periodický časovač. Samostatný modul dostáva skalárne hodnoty. Iba existujúci vlastník prehrávača môže zavolať pôvodné `next()`.

Oproti nekontrolovanému historickému riadku musí platiť: pripravená a predtým hraná epocha, striktne rovnaké neprázdne ID, skutočné PLAYING alebo ENDED, zachovaný zámer prehrávať, platný čas a trvanie. Pred vykonaním po 80 ms sa údaje znova načítajú. Ručná Pauza, chyba, blokovaný autoplay, seek, nová skladba alebo už vykonaný ENDED zneplatnia starý čakajúci prechod. Ochrana epochy je spoločná s bežným automatickým koncom, aby jeden koniec nespustil B aj C.

Samotné PAUSED sa neprebíja. Policy musí v danej epoche/ID najprv vidieť platný PLAYING mimo posledných 0,8 s; až následný pohyb do okna môže vytvoriť ticket. Seek túto kvalifikáciu vymaže. Tým ani neskoro načítaný async modul neprevezme hotový seek do poslednej časti ako prirodzené dohrávanie. Opätovné povolenie potrebuje potvrdené hranie mimo koncového okna. Bežný ENDED callback zostáva spracovaný pôvodným handlerom. Nepreberajú sa historické zmeny MediaSession ani tichého keep-alive audia.

Samostatný súbor ponecháva existujúcu cestu `public/tesla-terminal-end-addon.js`, ale jeho V2 implementáciu nahrádza `TeslaLegacyHandoffAddon`; V2 globál a PAUSED → END výnimka sa nepoužívajú. HTML loader aj hlavný JS majú nové cache verzie `20261209-3`. Pri OFF sa modul nesťahuje a adaptér sa okamžite vráti.

Nemenný základ je `vendor/LongPlay` s tree `7af3e7fd67ed6d2dfe74b2ded27967920cff688b`; CORE_LOCK pin je `Hiepler/LongPlay@c98c0353f1b78b311255ce56fd901ecd7cd83155`. Zmena sa týka lokálneho adaptéra automatického prechodu nad ním. Server, balíky, vyhľadávanie, layout, prvé načítanie, uloženie/štart poslednej skladby, výber fronty, telá Next/Previous, iPhone `/stabilna`, `/overenie` a Hisense opravné vetvy sa nepreberajú zo starej verzie.

## Čo tento návrat nepreukazuje

- **Môže skrátiť záver A.** Historická podmienka je posledných menej než 0,8 s a odklad 80 ms. Pri pravidelnom vykonaní môže prechod vzniknúť takmer 0,72 s pred úplným koncom. Nie je to dôkaz prirodzeného dohratia.
- **Neopravuje už pozastavenú B.** V pôvodnom `3e2a7655` sa nenašiel bezpečný automatický retry B pri PAUSED a čase 0. Taký nový mechanizmus sa nepridáva.
- **Neobchádza blokovanie prehrávača.** Nová skúška môže overiť prínos pôvodného časovania; nepovažuje sa za zaručený spôsob zachovania autoplay oprávnenia.
- **Nevykoná sa pri zmrazenom JavaScripte.** Ak nebeží tick ani callback, prenos nemá čo vykonať. Pokračovanie až po návrate na obrazovku nie je úspech pozadia.
- Stav B + PAUSED môže vzniknúť viacerými cestami. V simulácii napríklad B PLAYING pri čase 0 → B PAUSED alebo explicitná MediaSession Pause vedú k rovnakému textu. Presný sled z auta nemáme.

## Prepínač

Na pôvodnom URL bez parametra je doplnok zapnutý iba pri rozpoznanom Tesla UA (`/Tesla/i`). `?teslaEndFix=1` zapína výslovne, `?teslaEndFix=0` vypína aj na Tesle. Iná hodnota vypína. Prepínač sa neukladá. iPhone serverové smerovanie zostáva nezmenené. Skutočný identifikačný reťazec používateľovej Tesly nebol zachytený.

## Technické overenie kandidáta

Root aj implementujúci agent spustili tú istú úplnú sadu: **129/129 PASS, 0 fail**, bez duplicitného započítania ON runnera. Druhý agent nezávisle zopakoval 52 cielených testov a skontroloval runtime diff; nenašiel blokátor pre oddelený preview. Ide o simulovaný DOM, YouTube API a čas, nie o fyzické prehrávanie.

| Sada | Výsledok | Význam |
|---|---|---|
| Pôvodný `qa-regression.cjs`, OFF | 27/27 | Existujúce správanie hlavnej vetvy |
| Nezmenený `tesla-existing-qa-addon-on.test.cjs` | 27/27 | Tie isté pôvodné QA assertions s ON |
| `bottom8-background.test.cjs` | 10/10 | Zachované mobilné správanie v mocku |
| `tesla-transition-history.test.cjs` | 13/13 | Historická missing-END regresia a limity simulácie |
| Aktuálny `tesla-terminal-end-addon.test.cjs` | 52/52 | Historické porovnanie, aktuálny legacy handoff, ochrany, OFF/ON, default UA a prvé načítanie |

Historické testy načítavajú celé pinned zdroje `3e2a7655`, `84a95241`, `fb8d0762`, neúspešný `11c230d` a aktuálneho kandidáta. Pri bežiacom ticku a chýbajúcom ENDED sa starý zdroj a nový kandidát posunú; odstránený zdroj a V2 zostanú. Samostatný test zaznamenáva, že kandidát zavolá B ešte počas PLAYING A na 99,29/100 s: zámerne dokazuje skorý handoff, nie úspech prirodzeného dohratia.

Negatívne testy pokrývajú normálny ENDED pred dokončením 80 ms, ručnú Pauzu, chybu aj blokovaný autoplay s následným starým getterom ENDED, seek aj po jeho usadení, neskoré načítanie modulu po seeku, ručné Next/Previous, chýbajúce alebo iné ID, čerstvé PAUSED/BUFFERING/CUED/UNSTARTED a vrátený čas. B PLAYING0 → PAUSED0 zostáva pozastavená bez dodatočného Play. Zmrazené timery nevytvoria predstieraný úspech pozadia.

Porovnanie celých stôp OFF s `fb8d0762` zahŕňa player príkazy, storage, časovače, požiadavky a UI stav. ON sa porovnáva pri bežnom END, Next/Previous, seek a pauze/obnovení. Prvé načítanie uloženej skladby a fronty je rovnaké pre základ, OFF, explicitné ON aj Tesla default. HTML/CSS okrem addon loadera a cache značky zostalo bajtovo rovnaké.

Root programmaticky overil nezmenené telá `start`, `applyStart`, `pickNext`, `next`, `prev`, `claimTeslaMedia`, `teslaPanelBridge`, `bindMediaActions` a `restoreLastTrack` voči `fb8d0762`. Chránené runtime súbory uvedené vyššie nemajú rozdiel. Syntax JS a `git diff --check` prešli.

```sh
node --test longplay-youtube-overlay/qa-regression.cjs longplay-youtube-overlay/test/bottom8-background.test.cjs longplay-youtube-overlay/test/tesla-transition-history.test.cjs longplay-youtube-overlay/test/tesla-terminal-end-addon.test.cjs longplay-youtube-overlay/test/tesla-existing-qa-addon-on.test.cjs
```

| Kandidátny runtime súbor | SHA-256 |
|---|---|
| `public/index.html` | `48849a12abbe9c837da7b167780a44ef32c3a9c7f10dcc921fd3f8f7718c125c` |
| `public/tesla-app.js` | `f99de04540cda1d039f48f809d42110ac55d0227fc81a929ef4b995bfbec4d7d` |
| `public/tesla-terminal-end-addon.js` | `8f8347c379858828a58134872d918aa7e79fbfb3e771309dca2bf034ea50fc8a` |

## Nasadenie a zostávajúci test

Presný preview commit/deploy a prípadný následný produkčný deploy sa doplnia až po skutočnom stave live a HTTP kontrole. V tejto fáze je produkcia stále na neúspešnom V2; príprava kandidáta neznamená, že je už nasadený.

Pôvodné kritérium dvoch prirodzených prechodov v zaparkovanej minimalizovanej Tesle nie je nahradené zeleným buildom ani simuláciou. Pri skúške historického časovania treba navyše odlíšiť skorý handoff od úplného dohratia. Bez tejto skúšky sa kandidát neoznačí za obnovené prehrávanie na pozadí ani za nový GOLDEN stav.
