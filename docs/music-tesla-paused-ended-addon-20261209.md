# Tesla Music: izolovaný doplnok pre koncové PAUSED → ENDED

**Následná fyzická skúška vlastníka po nasadení V2: FAIL.** V Tesle sa zobrazí názov ďalšej skladby, potom stav „Pozastavené“, bez pokračovania. Nasledujúci text zaznamenáva návrh a technické kontroly neúspešného kandidáta; nie je potvrdením opravy. Presné hlásenie je v [produkčnom zázname](music-tesla-production-trial-20261209.md).

## Novší stav: povolená skúška na pôvodnom origin

Vlastník následne nariadil produkčné nasadenie, lebo v Tesle nevie otvoriť inú adresu. Predchádzajúci zákaz nasadenia pred car testom bol týmto konkrétnym pokynom zmenený na autorizovanú produkčnú skúšku. **Od 9. 12. 2026 20:23:12 CET je na pôvodnej produkcii commit `11c230d27816080b01158d25e065634a47e3c464`, deploy `dep-dccql15g1s2s73fgsq60`. Fyzický úspech tým potvrdený nie je.** Aktuálny [produkčný záznam](music-tesla-production-trial-20261209.md) má prednosť pred historickým stavom nižšie. Default v2 zapína doplnok bez parametra iba pri Tesla UA; explicitné `teslaEndFix=0` ho vypne aj v Tesle. V2 má 127/127 automatických testov PASS; nižšie zachované výsledky 121/121 a vypnutie odstránením parametra opisujú starší V1 test.

## Historický stav V1: oddelený test pred produkčným poverením

Kandidát je pripravený na vetve `fix/music-tesla-paused-ended-addon-20261209` nad auditným `c710f35a`, ktorého runtime je totožný s produkčným `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9`. Technické porovnanie prešlo **94/94 automatickými testmi a ďalšími 27/27 existujúcimi testmi so zapnutým doplnkom** (spolu 121 úspešných vykonaní). **Nasadený je iba oddelený test. Oprava nie je overená na Tesle a produkcia zostáva bez zmeny.**

- [Jeden porovnávací test pre Teslu](https://music-tesla-transition-test-20261209.onrender.com/tesla-transition-check.html).
- Testový commit: [`3c9d7e467329a557711ef2e94884a7df1eecdc1a`](https://github.com/lukaslejko-jpg/webstranka/commit/3c9d7e467329a557711ef2e94884a7df1eecdc1a).
- Render test: [`srv-dccqe9rl550s739r00i0`](https://dashboard.render.com/web/srv-dccqe9rl550s739r00i0), deployment `dep-dccqeb3l550s739r0690`, **live od 9. 12. 2026 20:09:00 CET**.
- Plán `free`, región Frankfurt, `autoDeploy=no` / `off`. Žiadne nové premenné, databáza, disk ani kľúč. Nasledujúci dokumentačný/testový commit nemení nasadené runtime súbory a nevyvoláva automatické nasadenie.
- Produkcia: [`srv-dbia7fvlk1mc73fnlf1g`](https://dashboard.render.com/web/srv-dbia7fvlk1mc73fnlf1g), `fb8d0762`, `dep-dcc0nrfavr4c73erdrh0`, bez zmeny. Starý `music-bottom8-background-test` tiež bez zmeny.

## Nový dôkaz a úzky rozsah

Vlastník 9. 12. potvrdil tri pozorovania z Tesly: zastavenie aj pri viditeľnom prehrávači, text „Pozastavené“ po dohraní, a okamžité spustenie ďalšej skladby po ručnom Ďalšia. Ručný prechod teda v tejto skúške fungoval. Neznamená to, že poznáme poradie udalostí vo vnútri iframe.

V simulácii celých, nezmenených historických súborov sa reprodukuje:

1. A sa potvrdí ako `PLAYING`.
2. Pri konci príde `PAUSED`; od zmeny `84a95241` obsluha nastaví `wantPlayback=false` a zobrazuje „Pozastavené“.
3. Následne príde `ENDED` a `getPlayerState()` je tiež `0`, ale podmienka `!wantPlayback` ukončí obsluhu bez `next()`.
4. Starý kód v tejto simulácii pokračuje. Slepo prebrať jeho podmienku by však znovu rušilo aj výslovnú používateľovu pauzu. Starý časový fallback navyše vedel preskočiť už pred koncom a aj pri pauze; neprenáša sa.

Toto je **potvrdená chyba stavovej logiky pri uvedenom poradí udalostí**, nie zatiaľ potvrdená úplná príčina konkrétneho zastavenia v aute. Samostatne zostáva potvrdené historické odstránenie fallbacku pri nedoručenom `ENDED` — [pôvodný audit](music-tesla-transition-regression-20261209.md).

## Kontrola posledného týždňa: 2.–9. 12. 2026

Časy sú Europe/Bratislava (CET), z Render `finishedAt`; SHA v stĺpcoch runtime sú prefixy **Git blobov**, nie označenie úspešného hardvérového testu.

| Dostupné od | Nasadený commit | Hlavný Tesla JS | `/stabilna/` JS | `/overenie/` JS |
|---|---|---|---|---|
| 2.–5. 12. pred 16:11 | `3e2a7655` | `a2efc2af9204` | — | — |
| 5. 12. 16:11:13 | `734beb48` | `87e208b84cc2` | — | — |
| 5. 12. 16:20:03 | `2c66980c` | `3072dfd39d47` | — | — |
| 5. 12. 16:21:21 | `83d9d37a` | `1819a093d7bd` | — | — |
| 5. 12. 16:28:22 | `ef52c9ba` | `5575ca6d2e6f` | — | — |
| 5. 12. 16:33:25 | `ede61fc2` | `dd5088a7c4e6` | — | — |
| 5. 12. 17:16:06 | `fda9aace` | `f6ccdfa520c5` | — | — |
| 5. 12. 17:24:54 | `d220147b` | `abd8b96019c2` | — | — |
| 5. 12. 17:29:48 | `6d8c6f0f` | `b9a82fe2af95` | — | — |
| 5. 12. 17:35:54 | `c02589c7` | `780d5c281f67` | — | — |
| 5. 12. 17:41:28 | `5cb65901` | `780d5c281f67` | — | — |
| 7. 12. 18:18:19 | `98901b32` | `780d5c281f67` | — | `162333e6384d` |
| 7. 12. 18:32:34 | `5a1b7b50` | `780d5c281f67` | — | `9a07ae1f47aa` |
| 7. 12. 18:43:35 | `0e9c2a46` | `780d5c281f67` | `e85a5dff9566` | `9a07ae1f47aa` |
| 7. 12. 18:52:22 | `84aaaabe` | `780d5c281f67` | `f21d47173ee8` | `9a07ae1f47aa` |
| 7. 12. 19:06:59 | `35f00423` | `780d5c281f67` | `76e12078c066` | `9a07ae1f47aa` |
| 7. 12. 19:42:16 | `249bca00` | `780d5c281f67` | `5f42e58e352f` | `9a07ae1f47aa` |
| 8. 12. 14:54:12 až audit | `fb8d0762` | `780d5c281f67` | `8f8a13ccd8e4` | `9a07ae1f47aa` |

Hlavná obsluha prechodu je od `c02589c7` z 5. 12. totožná až po live. Všetky nasadené decembrové hlavné verzie pri `PAUSED` rušia `wantPlayback`. Posledná zmena 8. 12. upravila iba mobilnú `/stabilna/` a jej test; hlavný Tesla runtime sa v nej nemenil. Dátum nasadenia nie je dôkazom dátumu, kedy používateľ prvýkrát zmenu načítal, ani vyvrátením jeho skúsenosti „fungovalo do včera“.

Samostatný test `music-bottom8-background-test.onrender.com` na `e4d26d34` obsahuje v hlavnej vetve presne runtime produkčného `/overenie/`, ale v mobilnej vetve `/stabilna/` zo 7. 12. Nejde teda o OFF verziu dnešnej produkcie. Celý `/overenie/` zavádza natívnu frontu a synchronizáciu a nemožno ho preniesť bez zásahu do fronty, štartu a Previous. Neprenáša sa.

V dohľadaných správach z 2.–9. 12. sa nenašlo presné nové používateľovo potvrdenie dvoch prirodzených prechodov na konkrétnej testovacej URL. Názvy commitov „verified“ a „owner-approved“ taký dôkaz nenahrádzajú. Používateľovo potvrdenie historického fungovania sa zachováva; neskoršie zlyhanie `/hisense-legacy.html` ho nevyvracia, iba bráni označiť rollback za overenú opravu.

## Architektúra doplnku

Doplnok má samostatný súbor a pri vypnutí je nečinný. Nemá referenciu na player ani prístup k fronte. Existujúci lokálny playback owner mu poskytne iba skalárne hodnoty a ostáva jediný, ktorý volá existujúci `next()`.

Mení sa iba lokálna obsluha automatického konca cez minimálny adaptér. **Nie je pravda, že celý `tesla-app.js` ostáva bajtovo nezmenený:** obsahuje integračné volania. Nemenná upstream kópia `vendor/LongPlay` sa nemení, rovnako ako server, vzhľad, fronta, `start/applyStart`, Next/Previous, iPhone a Hisense opravné vetvy.

Pôvodný `vendor/LongPlay` má tree `7af3e7fd67ed6d2dfe74b2ded27967920cff688b`; CORE_LOCK pin je `Hiepler/LongPlay@c98c0353f1b78b311255ce56fd901ecd7cd83155`. Render Bottom8 spúšťa lokálny `longplay-youtube-overlay`, nie tento upstream build. Nepridáva sa ďalší playback owner ani monkeypatch YouTube API.

Doplnok nepovažuje samotnú pauzu alebo uplynutý čas za koniec. Môže iba povoliť existujúci prechod po následnom doručenom, skutočne potvrdenom `ENDED`. Nepridáva časovač, polling, `playVideo`, focus/visibility recovery, tichý zvuk ani skrytý player. Existujúci starší keep-alive sa nemení a nie je navrhovaným mechanizmom opravy.

Konkrétna podmienka: aktívna a už hraná epocha, zhodné neprázdne ID playera a aplikácie, bez ručnej pauzy, posúvania a HTML5 recovery. `PAUSED` sa zapamätá len v posledných 0,8 s; **v tejto chvíli sa nič neprepína**. Opravný súhlas nastane až pri ďalšom `ENDED`, keď aj getter hlási `0`, poloha neklesla a zostáva najviac 0,25 s podľa API. Existujúca deduplikácia ďalej bráni druhému preskoku. Explicitná Pauza, chyba, nový PLAYING alebo platný ručný seek pamäť rušia. Pri chýbajúcom ID alebo údajoch sa oprava nepoužije.

Integračný rozsah je `public/tesla-app.js` (+22 riadkov / −1): scalar adapter, reset pri Pause/error/seek/PLAYING, zaznamenanie PAUSED a rozšírenie jedinej podmienky pri ENDED. Nový `public/tesla-terminal-end-addon.js` obsahuje samotnú podmienku. `public/index.html` pridáva iba podmienený asynchrónny loader a novú cache značku hlavného JS; zvyšná HTML/CSS štruktúra je bajtovo rovnaká. Pri OFF sa skript doplnku ani nesťahuje; pri ON naň prvé načítanie nečaká. Chýbajúci alebo chybný doplnok vracia pôvodné správanie.

Oficiálny [YouTube IFrame API reference](https://developers.google.com/youtube/iframe_api_reference) dokumentuje `onStateChange`, `getPlayerState`, `getCurrentTime` a `getDuration`. Dôvod `PAUSED` v evente neposkytuje; preto doplnok samotnú pauzu neobchádza. Nezaručuje pokračovanie pri zmrazení stránky a neobchádza blokovanie automatického prehrávania.

## Testy, testovací deployment a vypnutie

Lokálne vykonané 9. 12. 2026:

| Sada / kontrola | Výsledok | Čo dokazuje |
|---|---|---|
| `qa-regression.cjs` | 27/27 PASS | Existujúca hlavná logika vrátane hľadania, seek, QR, bežného ENDED a TV/HTML5 error handling, s predvolene vypnutým doplnkom |
| `test/tesla-existing-qa-addon-on.test.cjs` | 27/27 PASS | Tie isté nezmenené existujúce QA assertions s načítaným a zapnutým doplnkom |
| `test/bottom8-background.test.cjs` | 10/10 PASS | Nezmenené mobilné fronty a stalled transition mechanizmy v mocku; nie fyzický iPhone |
| `test/tesla-transition-history.test.cjs` | 13/13 PASS | Reprodukovateľné rozlíšenie starého missing-END fallbacku, bežného ENDED a neprítomného vykonávania |
| `test/tesla-terminal-end-addon.test.cjs` | 44/44 PASS | OFF/ON, dva potvrdené prechody, Pause/resume, identity, seek, error, dedupe, startup, loader a zlyhanie addon assetu; 17 testov opakuje PAUSED→END na všetkých decembrových nasadených hlavných runtime |
| Syntax oboch JS | PASS | Súbory sú syntakticky platné |
| Chránené súbory vs live `fb8d0762` | Bez rozdielu | `vendor/LongPlay`, server, balíky, `/stabilna`, `/overenie`, oba Hisense porovnávacie HTML a legacy JS |

OFF porovnanie kontroluje rovnaké player príkazy, uložené údaje, časovače, požiadavky a UI stav oproti živému zdrojovému základu. ON porovnanie kontroluje bežný ENDED, Next/Previous, seek a explicitnú Pause/resume proti tomu istému základu. Zvlášť sa porovnáva prvé načítanie uloženého tracku a fronty v live/OFF/ON. **To overuje aplikačný kontrakt v simulácii, nie povolenie autoplay v konkrétnom prehliadači.**

Reprodukcia z koreňa checkoutu s dostupnou Git históriou:

```sh
node --test longplay-youtube-overlay/qa-regression.cjs longplay-youtube-overlay/test/bottom8-background.test.cjs longplay-youtube-overlay/test/tesla-transition-history.test.cjs longplay-youtube-overlay/test/tesla-terminal-end-addon.test.cjs longplay-youtube-overlay/test/tesla-existing-qa-addon-on.test.cjs
```

Fyzický test Tesla/iPhone/Hisense nebol vykonaný. Predošlý pokus v cloud Chrome na produkcii zostal pri načítaní videa na 0:00; nebolo možné nechať reálnu skladbu prirodzene dohrať. Toto nie je reprodukcia Tesly ani dôkaz úspechu kandidáta.

Samostatná stránka `public/tesla-transition-check.html` je sprievodca jediným A/B testom; nevstupuje do UI prehrávača. Verejný odkaz je overený v HTTP aj otvorením v cloud Chrome. Existujúca staršia mobilná testovacia služba sa nemení.

### Kontrola živého testovacieho deploymentu

HTTP 200 a bajtová zhoda s kandidátom boli overené pre obe hlavné OFF/ON adresy, hlavný JS, addon JS a stránku testu. `/health` vrátil `ok:true`. iPhone User-Agent na rovnakom origin aj s `teslaEndFix=1` dostal nezmenený `/stabilna/index.html`; jeho JS sa tiež bajtovo zhodoval s produkciou. V aplikačných error logoch od vzniku deployu po 20:09:43 CET nebol záznam chyby.

| Živý súbor | SHA-256 |
|---|---|
| Hlavný `index.html` pre OFF aj ON | `392ea059abe0757e12e9ae773aeabd236b2226ae8eb17e9bda286e34e7a764ac` |
| `tesla-app.js` | `eaa786fa75a8d599f4f5abfa6558e3df4b322333edd51221e25e90aa87aefeda` |
| `tesla-terminal-end-addon.js` | `4d7b45593227d8cdb2e59beb097280b6c7787b984d7ac17df0f0fec077b2154e` |
| iPhone HTML | `e2f05995db98c728b08a879564a703ee3f159cb8fb26c485dcca625a6ede1fe1` |
| iPhone JS | `8c2b451006137193036493569b6a86601a3b664849377ee2ed471ef952a1bfad` |

**Cloud Chrome OFF/ON, približne 20:10–20:12 CET:** rovnaké ovládanie a rozloženie; OFF mal nula script tagov doplnku, ON jeden s presným addon URL. Vyhľadanie `Kali` vrátilo 45 položiek. Zvolená `Náhody 2` (`mxUtjA6gvfI`) sa načítala ako aktuálna skladba a pri otvorení ON sa obnovila z uloženého stavu bez ďalšieho výberu. **Samotné video v oboch režimoch zostalo na 0:00**, neskôr so správou „Skladba sa načítava dlhšie. Stlač Prehrať a skús znova.“ Jedno ponúknuté obnovenie v OFF prehrávanie nepotvrdilo. V ON konzole sa nenašla aplikačná chyba; chyby rozšírenia prehliadača sa nevyhodnocujú ako chyba aplikácie. Reálne prirodzené prechody ani zvukový autostart preto v tomto prostredí neboli overené. Príčina nenačítaného videa nie je týmto pokusom určená.

Nový Render build používa rovnaké zdroje, build/start príkazy a nezmenený `package.json`; nie je to totožný produkčný image. `npm install` môže vyriešiť rozsahové závislosti odlišne. OFF aj ON však bežia z jedného konkrétneho testovacieho deploymentu vyššie.

Prepínač: [ON — `teslaEndFix=1`](https://music-tesla-transition-test-20261209.onrender.com/?teslaEndFix=1) doplnok výslovne zapína; [OFF — `teslaEndFix=0`](https://music-tesla-transition-test-20261209.onrender.com/?teslaEndFix=0) alebo neprítomný parameter ho vypína. Po otvorení OFF sa addon skript nenačíta. Prepínač sa neukladá do localStorage. Rovnaký testovací origin a rovnaký nasadený commit slúžia pre OFF aj ON.

Nový origin má samostatné uložené skladby. Na overenie obnovy poslednej skladby sa najprv musí skladba uložiť bežným prehratím priamo na testovacej adrese; nemôže automaticky zdediť produkčné localStorage.

## Jediný akceptačný test pred zmenou produkcie

Ide o jeden A/B scenár na rovnakom testovacom origin. V zaparkovanej Tesle sa v oboch režimoch porovná prvé načítanie, uloženie/obnova poslednej skladby a prirodzený koniec. Pri zapnutom doplnku musia po minimalizácii prehliadača zaznieť **dva prirodzené prechody A → B → C**, bez stlačenia Ďalšia a bez návratu na obrazovku počas prechodov. Návrat na obrazovku sa vykoná až po počutom začiatku C alebo pri zlyhaní; ak sa prehrávanie obnoví až návratom, test pozadia je neúspešný.

Výsledok sa zapisuje oddelene: OFF/ON, posledná skladba sa pri novom otvorení spustila/nespustila, A→B áno/nie, B→C áno/nie, prípadné „Pozastavené“, zásah do ovládania a či sa pokračovanie spustilo až po návrate. Akceptácia v aute zatiaľ chýba; produkčný deploy je zablokovaný týmto používateľom určeným kritériom.
