# Tesla Music: regresia prechodu skladieb · 9. 12. 2026

## Diagnostika od 10. 12. 2026 09:04:31 CET

Na pôvodnej adrese je commit `92d676df551ba9d4a13a7443fe3e0874b7493460` s dočasným pasívnym záznamom udalostí. **Neobsahuje ďalšiu zmenu prehrávania a nie je deklarovaný ako oprava.** 169/169 automatických kontrol PASS, preview/produkčný deploy a HTTP identita sú potvrdené; presná stopa z auta zatiaľ chýba. [Rozsah, dôkazy, vypnutie a jediný diagnostický krok](music-tesla-client-evidence-20261210.md).

## Aktualizácia 10. 12. 2026: V3 tiež neprešiel skúškou v Tesle

Vlastník z auta hlási rovnaký výsledok: po A sa zobrazí názov B, stav „Pozastavené“ a hudba nepokračuje. **V2 aj V3 majú fyzický FAIL.** Ranné overenie Renderu a súborov potvrdilo nasadený `88a67b6`; nezachytilo však skutočný kód a udalosti otvorenej stránky v aute. [Aktuálny dôkazový záznam](music-tesla-client-evidence-20261210.md) oddeľuje potvrdenú historickú regresiu, úspešný deployment a neúspešné fyzické skúšky. Ďalšia playback zmena sa neprezentuje ako oprava bez tejto stopy.

## Aktuálny produkčný pokus: návrat pôvodného časovania

Na ďalší výslovný pokyn vlastníka bol namiesto neúčinného V2 prenesený iba historický handoff z `3e2a7655` (posledných menej než 0,8 s + 80 ms), s ochranou ručnej pauzy, seeku a dvojitého prechodu. Produkcia je od **20:54:48 CET** na `88a67b61990e3b321aa4786bbe8ac2d139e249dc`, deploy `dep-dccr3sflot8c73a0dfm0`. **Je to skúška pôvodného časovania, nie potvrdená oprava B PAUSED alebo pozadia; môže skrátiť záver A.** [Aktuálny rozsah, výsledky, presný deployment a vypnutie](music-tesla-legacy-handoff-20261209.md). Nasledujúce časti zachovávajú históriu dôkazov.

## Následná fyzická skúška V2: neúspech

Vlastník po produkčnom pokuse oznámil, že skladba nepokračuje, a naposledy spresnil: **„Naskočí názov ďalšej skladby“**, potom ostane „Pozastavené“. Kandidát `11c230d` teda nie je opravou overenou v Tesle. [Aktualizovaný záznam pokusu](music-tesla-production-trial-20261209.md) rozlišuje úspešné nasadenie a simulácie od neúspešnej skúšky v aute. Používateľ ďalej výslovne žiada prevziať iba starú časť prechodu/pozadia a zachovať ostatné nastavenia.

## Novší výslovný pokyn vlastníka: pôvodná produkčná adresa

Po pripravení oddeleného testu vlastník výslovne požiadal nasadiť doplnok na produkciu, pretože v Tesle nevie otvoriť inú adresu. Toto novšie poverenie povoľuje **skúšobné nasadenie pred fyzickým testom**, nemení však stav dôkazov na „overené v aute“. Od **9. 12. 2026 20:23:12 CET** je na pôvodnej produkcii `11c230d27816080b01158d25e065634a47e3c464`, deploy `dep-dccql15g1s2s73fgsq60`. Aktuálne nasadenie, default pre Teslu, vypnutie a návratový bod sú v [produkčnom zázname](music-tesla-production-trial-20261209.md). Nasledujúce závery o nenasadení opisujú skoršie fázy vyšetrovania.

## Doplnenie po novom hlásení vlastníka

Vlastník následne potvrdil, že skladba dohrá a zastaví sa **aj pri otvorenom, viditeľnom prehrávači**, pod ním je **„Pozastavené“** a ručná **Ďalšia ihneď spustí inú skladbu**. Požiadal skontrolovať iba posledný týždeň a vybrať iba časť ovplyvňujúcu automatický prechod. To zužuje vyšetrovanie na spracovanie konca; nejde o súhlas s plošným návratom starej verzie.

Na základe tohto nového príznaku bol pripravený samostatný vypínateľný doplnok pre jediný reprodukovaný prípad: **koncové `PAUSED` → následné skutočné `ENDED`**, ktoré pôvodná aplikácia odmietne po vynulovaní `wantPlayback`. Najprv bežal na [oddelenom teste](https://music-tesla-transition-test-20261209.onrender.com/tesla-transition-check.html); na novší pokyn vlastníka bol nasadený aj na pôvodný origin. Rozsah prepojenia, OFF/ON a testovací protokol sú v [samostatnom zázname doplnku](music-tesla-paused-ended-addon-20261209.md).

**Nejde o dôkaz, že fyzická Tesla doručila práve túto postupnosť. Ak prichádza iba `PAUSED`, chýba `ENDED` alebo je vykonávanie stránky pozastavené, tento úzky doplnok nepokračovanie nevyrieši. Produkčná skúška je výslovne autorizovaná; fyzická akceptácia v aute stále chýba.**

Nasledujúce časti 1–7 zachovávajú výsledok prvého auditu z 18:20 CET. Ich záver „doplnok neexistuje“ opisuje túto prvú fázu; aktuálny stav je v zázname vyššie. Rozlíšenie simulácie, historickej skúsenosti a fyzického testu zostáva platné.

## Pôvodný audit: stav a rozsah rozhodnutia o 18:20 CET

**Regresia aplikačnej logiky je potvrdená. Podporovaná oprava prehrávania v minimalizovanej Tesle ako samostatný vypínateľný doplnok nebola nájdená. Oprava nie je potvrdená na Tesle a nič z tohto auditu sa nenasadzuje.**

Audit začal [požadovaným dokumentom na vetve `fix/music-tesla-ended-fallback-20261209`](https://github.com/lukaslejko-jpg/webstranka/blob/1b76e59df7b102b44d8c662ea84a5b30f438db32/docs/music-tesla-transition-regression-20261209.md). Dvaja agenti pracovali paralelne: prvý porovnal kód a reprodukoval historické správanie; druhý nezávisle skontroloval Render, históriu a dôkazy testov Tesla/iPhone/Hisense. Hlavný agent overil identitu živých HTTP súborov a posúdil podporované rozhrania podľa aktuálnej primárnej dokumentácie.

Výsledky sú uložené na samostatnej vetve `audit/music-tesla-background-evidence-20261209`, založenej priamo na živom `fb8d0762`. Obsahuje iba tento dokument a diagnostický test. Starší kandidát s priamou zmenou jadra sa do nej neprenáša. `public/`, server, balíky, štart, vzhľad, fronta, Next/Previous, iPhone/TV vetvy ani konfigurácia nasadenia sa v tomto audite nemenia.

Overenie stavu: **9. 12. 2026, 18:20 CET (Europe/Bratislava)**. Časy nasadení nižšie znamenajú Render `finishedAt`, nie čas vytvorenia commitu.

## 1. Skutočná produkcia a história nasadenia

- Aplikácia: <https://music-tesla-bottom8.onrender.com/>.
- [Render služba](https://dashboard.render.com/web/srv-dbia7fvlk1mc73fnlf1g): `srv-dbia7fvlk1mc73fnlf1g`, workspace `job's workspace` / `tea-dbhips8ae00c73dsq0m0`.
- Aktuálny commit: [`fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9`](https://github.com/lukaslejko-jpg/webstranka/commit/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9).
- Aktuálne nasadenie: `dep-dcc0nrfavr4c73erdrh0`, stav `live`, dokončené 8. 12. 2026 o **14:54:12 CET**.
- Konfigurovaná vetva Renderu: `fix/music-bottom8-viewport-edge-20261030`; `autoDeploy=no`, `autoDeployTrigger=off`.
- Toto je návratový identifikačný bod, **nie pokyn na rollback**. Nebolo vyvolané nasadenie, reštart, zmena premenných ani prepnutie vetvy služby.

| Udalosť | Čas CET | Commit | Render deployment |
|---|---|---|---|
| Historický checkpoint s dokumentovaným potvrdením vlastníka v Tesle | 30. 10. 2026 12:46:56 | `8500f046123a18730a49680ef01490f80fcf693e` | `dep-dbi871s9v7es738vks10`, služba `music-tesla-dock-qa` |
| Posledný nasadený stav Bottom8 pred decembrovými zmenami | 30. 10. 2026 15:04:28 | `3e2a7655cbc7ae7fd10dd1d4ed857415e237f562` | `dep-dbia7gvlk1mc73fnlhj0` |
| Zmena kódu odstraňujúca near-end fallback | 5. 12. 2026 16:10:05, čas commitu | `84a95241d6ffa16a49c7b170db37981808c0d83d` | Nie samostatné prvé nasadenie |
| Prvé živé nasadenie obsahujúce túto zmenu | 5. 12. 2026 16:11:13 | `734beb4863742524c850a1be82b9f02e9a0ffeff` | `dep-dca2iqd9el5s7380lofg` |
| Aktuálna produkcia, vrátane neskorších mobilných opráv | 8. 12. 2026 14:54:12 | `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9` | `dep-dcc0nrfavr4c73erdrh0` |

Render história bola čítaná od októbrového východiska po aktuálnu produkciu. Na pomenovaných nasadeniach sa samostatne overila identita commitov. Commit v GitHube ani zelený build sa nezamieňajú za skúšku prehrávania.

### Overenie toho, čo Render skutočne posiela

HTTP odpovede mali stav 200 a ich obsah sa bajtovo zhodoval so súbormi v živom `fb8d0762`:

| URL / profil požiadavky | Súbor v `longplay-youtube-overlay/` | SHA-256 obsahu |
|---|---|---|
| `/`, bežný UA | `public/index.html` | `6467bb1951cd2e80ad2dcfd66bc7f2ed8517c73bad6d54553ab7cdc46ad91738` |
| `/tesla-app.js` | `public/tesla-app.js` | `d5a48f530ccc54ae2dcdd687946e4a5d9cbe285e9a972126138acea19ffbbc5d` |
| `/`, iPhone UA | `public/stabilna/index.html` | `e2f05995db98c728b08a879564a703ee3f159cb8fb26c485dcca625a6ede1fe1` |
| `/stabilna/tesla-app.js` | `public/stabilna/tesla-app.js` | `8c2b451006137193036493569b6a86601a3b664849377ee2ed471ef952a1bfad` |
| `/hisense-legacy.html` | `public/hisense-legacy.html` | `9fbff2cc797ee994b65375d843db3ad85d459748749c1d1824eef0323930e29b` |
| `/tesla-app-legacy-3e2a7655.js` | `public/tesla-app-legacy-3e2a7655.js` | `6100255de39dade94976c696c3420a762a9409158a1174bf0f75be8b1641c2d0` |

Požiadavka s iPhone UA overuje serverové smerovanie, **nie iPhone ani Safari**. Odpoveď z HTTP nedokazuje stav cache, udalostí či prehrávania v používateľovom aute.

## 2. Čo presne spôsobila zmena kódu

V [`3e2a7655`, `public/tesla-app.js`, funkcia `tick()`](https://github.com/lukaslejko-jpg/webstranka/blob/3e2a7655cbc7ae7fd10dd1d4ed857415e237f562/longplay-youtube-overlay/public/tesla-app.js#L10) bola podmienka:

```js
if(current&&d>1&&c>0&&d-c<.8&&lastAuto!==current.id){
  lastAuto=current.id;
  setTimeout(next,80)
}
```

Ak API hlásilo menej než 0,8 sekundy do konca a rodičovský JavaScript ďalej vykonával časovače, kód naplánoval `next()` o 80 ms. Nepotreboval callback `onStateChange(ENDED)`. Podmienka nekontrolovala `PLAYING`; mohla konať už tesne pred dohratím. Nešlo preto o dôkaz spoľahlivého prirodzeného dohratia každej skladby.

[`84a95241`](https://github.com/lukaslejko-jpg/webstranka/commit/84a95241d6ffa16a49c7b170db37981808c0d83d) odstránil `lastAuto` aj túto vetvu. V [`tick()` aktuálneho `fb8d0762`](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/public/tesla-app.js#L398) ostáva aktualizácia časovej osi a MediaSession. Automatický prechod je závislý od [`onPlayerState()`](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/public/tesla-app.js#L446), ktorý musí dostať platné `ENDED` so zodpovedajúcou identitou a epochou; následne kontroluje seek, pause, recovery a duplicity.

**Preukázaná príčina regresie v simulovanom scenári:** odstránenie alternatívnej cesty k `next()` zmenilo správanie pri chýbajúcom callbacku `ENDED`. Nie je preukázané, že práve chýbajúci callback je príčinou konkrétneho zastavenia v dnešnej Tesle.

Bez telemetrie z vozidla nevieme odlíšiť nedoručenie `ENDED`, odmietnutie udalosti kvôli identite/epoche, pozastavenie rodičovského JavaScriptu, stav iframe, autoplay blokáciu alebo inú ochranu. Pravidlá platformy samy osebe nevysvetľujú konkrétnu historickú regresiu.

## 3. Oddelenie historických a súčasných dôkazov z Tesly

### Pozitívny historický podklad

[`docs/music-tesla-visible-controls-20261030.md`](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/docs/music-tesla-visible-controls-20261030.md) zaznamenáva potvrdenie vlastníka, že checkpoint `8500f046` fungoval v Tesle vrátane background audio a ovládania médií v aute. Súbor `public/tesla-app.js` v tomto checkpointe aj vo východisku `3e2a7655` má **identický Git blob `a2efc2af92046be86886e2755fc77fe01503bd54`**.

To podporuje používateľovo hlásenie, že prehrávanie pred decembrovým zásahom fungovalo. Je to dokumentovaný historický používateľský výsledok a zhoda zdrojového kódu, nie surový log `ENDED` ani presný záznam dnešného akceptačného scenára s dvoma prechodmi.

### Neskorší neúspech porovnávacej stránky

Vlastník 9. 12. uviedol, že pri skúške v Tesle sa zastavila aj [`/hisense-legacy.html`](https://music-tesla-bottom8.onrender.com/hisense-legacy.html). Hlavná aplikácia už predtým vykazovala zastavenie po dohraní v pozadí. Názov `hisense-legacy` neurčuje zariadenie; tento pokus bol podľa hlásenia v Tesle.

Z výsledku vyplýva, že **plošný rollback nie je overená oprava**. Nevyplýva z neho, že aplikácia nikdy nefungovala, že dnešné a historické podmienky boli totožné ani že poznáme stav `ENDED`. V tomto audite sa rollback nevykonáva.

## 4. Opakované testy a ich hranice

### Nový diagnostický test: presné historické verzie

Súbor: [`longplay-youtube-overlay/test/tesla-transition-history.test.cjs`](../longplay-youtube-overlay/test/tesla-transition-history.test.cjs).

Spustenie z koreňa plného Git checkoutu:

```sh
node --test longplay-youtube-overlay/test/tesla-transition-history.test.cjs
```

Test načíta celé nezmenené runtime súbory troch pripnutých SHA pomocou `git show` a použije QA harness z `fb8d0762`. Simuluje DOM, YouTube, sieť, Audio a časovače; neprehráva reálne médium. **Výsledok: 13/13 diagnostických tvrdení PASS. PASS znamená potvrdenie opísaného rozdielu, vrátane neúspešného prechodu v novej verzii; neznamená opravené prehrávanie.**

| Simulovaná situácia | `3e2a7655` | `84a95241` | live `fb8d0762` |
|---|---:|---:|---:|
| Hidden, 99,5/100 s, `PLAYING`, bez callbacku `ENDED`, časovač beží | 1 posun | 0 posunov | 0 posunov |
| Hidden, 99,5/100 s, stav `ENDED`, bez callbacku, časovač beží | 1 posun | 0 posunov | 0 posunov |
| Hidden, doručený platný `ENDED` | 1 posun | 1 posun | 1 posun |
| Rodič nevykoná žiadny callback ani časovač | 0 posunov | 0 posunov | 0 posunov |

Posledný riadok modeluje nevykonávanie rodičovského kódu; nie je meraním skutočného zamrznutia browsera. Trinásty test simuluje natívny prechod A → B: v aktuálnom Tesla kóde player hlási B/`PLAYING`, ale UI a `teslaYT:last` ostanú na A. Ani tento test nespúšťa skutočný YouTube playlist.

### Existujúce testy aktuálnej produkcie

Druhý agent nezávisle spustil presné súbory z `fb8d0762`:

```sh
node --test longplay-youtube-overlay/qa-regression.cjs longplay-youtube-overlay/test/bottom8-background.test.cjs
```

**37/37 PASS, 0 FAIL, 0 SKIP:** 27 desktopových testov a 10 mobilných logických testov. Overujú obsluhu vyhľadávania s fixture dátami, frontu, Next, prítomnosť ovládacích prvkov, duplicitné `ENDED`, seek, pause/buffering/error 5 a obnovu mobilnej fronty. Funkčný scenár Previous tieto dva harnessy neobsahujú. Používajú Node VM a falošný `YT.Player`; mobilný fixture iba nastavuje UA `iPhone`. Nie je to fyzický iPhone, Tesla ani Hisense a neoveruje zvuk pri prvom načítaní zariadenia.

Zdrojové testy: [desktop harness](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/qa-regression.cjs), [mobilný harness](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/test/bottom8-background.test.cjs). Diagnostický test bol spustený na Node v24.22.3.

GitHub API nevrátilo `push` Actions runy pre kontrolované `fb8d0762` a `734beb4`. Render build je `npm install`, štart `npm start`; `package.json` neobsahuje test script. Úspešný deployment sám nie je dôkazom absolvovania prehrávacích testov.

### Tesla, iPhone a Hisense: fyzické overenie

| Zariadenie / dôkaz | Čo máme | Čo tento audit nepotvrdil |
|---|---|---|
| Historická Tesla | Záznam potvrdenia vlastníka pri `8500f046`; jeho playback JS zhodný s `3e2a7655` | Presný historický záznam dvoch prirodzených hidden prechodov a telemetriu |
| Súčasná Tesla | Používateľské hlásenie zastavenia hlavnej aj legacy stránky | Dva úspešné prirodzené prechody pri minimalizácii, zachovaný prvý automatický štart |
| iPhone | 10 logických testov a zhoda serverovej mobile route so živým commitom | Aktuálny fyzický Safari test, zvuk pri cold starte a zamknutej obrazovke |
| Hisense | Zdroj porovnávacích stránok a logické testy spoločného kódu | Aktuálnu úspešnú skúšku na TV ani prechody fronty |

[`hisense-test.html`](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/public/hisense-test.html) obsahuje jeden oficiálny YouTube iframe s mixom a pokyn hrať aspoň do 1:30. Neobsahuje aplikačnú frontu. Ani jeho úspech by nepotvrdzoval automatické prechody Tesla Music.

## 5. Konkrétne prekážky podporovaného doplnku

### A. Chýba rozhranie na bezpečné napojenie natívneho playlistu

Aktuálny Tesla runtime je uzavretý v IIFE. `player`, `current`, `activeQueue`, `start`, `next`, `prev` a playback epochy nie sú vystavené cez verejné rozhranie pre doplnok. Iniciátor `window.onYouTubeIframeAPIReady` nie je rozhraním na synchronizáciu fronty.

Samotná výmena `loadVideoById` za dokumentované `loadPlaylist` nestačí:

1. [`matchesCurrentVideo()`](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/public/tesla-app.js#L165) pri natívnom prechode na B ešte očakáva A a nový stav odmietne.
2. [`start()`](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/public/tesla-app.js#L285) síce mení identitu/frontu/históriu, ale [`applyStart()`](https://github.com/lukaslejko-jpg/webstranka/blob/fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9/longplay-youtube-overlay/public/tesla-app.js#L270) znova načíta jedno video cez `loadVideoById`.
3. Synchronizácia bez druhého načítania by vyžadovala zmenu playback ownera alebo jeho rozhrania. To je mimo výslovne povoleného rozsahu. Presmerovanie cez druhého prehrávača alebo prepisovanie interných funkcií nie je samostatný doplnok zachovávajúci jadro.

### B. Dokumentované rozhranie negarantuje vykonávanie skrytej stránky

[Chrome Page Lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) uvádza, že zmrazená stránka nevykonáva pozastaviteľné úlohy vrátane JS časovačov a fetch callbackov. To vysvetľuje limit návrhu založeného na ďalšom časovači; **nepreukazuje, že konkrétna Tesla bola zmrazená**.

[Oficiálna dokumentácia IFrame API](https://developers.google.com/youtube/iframe_api_reference#Events) uvádza `onAutoplayBlocked` aj pre `loadPlaylist`, `loadVideoById` a `playVideo`. Dokumentované playlistové API preto samo neposkytuje výnimku z politiky browsera ani záruku skrytého prehrávania.

### C. Požadovaná funkcia musí rešpektovať obmedzenia YouTube

[YouTube API Services Developer Policies, III.I.9](https://developers.google.com/youtube/terms/developer-policies#iii.-general-developer-policies) obmedzujú funkcie prehrávajúce obsah z playera nezobrazeného na používateľom sledovanej stránke, karte alebo obrazovke. Primárny zdroj bol znovu načítaný 9. 12. 2026. Nie je to tvrdenie o príčine chyby z 5. decembra; je to konkrétna prekážka novej implementácie požadovanej ako podporovaná, bez obchádzania.

Nebol pridaný skrytý player, tiché pomocné audio, worker udržiavajúci stránku ani opakované vynucovanie štartu. Historický aj živý kód už obsahujú starší `Audio keepAlive`; audit ho nepoužíva ako navrhovanú opravu, nerozširuje ho ani nemení.

## 6. Starší kandidát, testovacia adresa a vypnutie

Kandidát [`1def14bc`](https://github.com/lukaslejko-jpg/webstranka/commit/1def14bc04b211655e9171f90cec4c7e5ab8fe61) z pôvodnej fix vetvy reaguje na návrat fokusu/viditeľnosti a priamo mení `public/tesla-app.js`. Jeho 16/16 testov bolo zopakovaných; pri skrytom dokumente zámerne nič neurobí. **Nie je to oprava prehrávania počas minimalizácie a nesmie sa tak označiť ani nasadiť.**

Existujúci server <https://music-bottom8-background-test.onrender.com/> je stále starý mobilný kandidát:

- služba `srv-dcbe15ei0phs73fds5u0`, [Render](https://dashboard.render.com/web/srv-dcbe15ei0phs73fds5u0);
- commit `e4d26d34384ce8554d63772f93e9c3f168443e31`;
- deployment `dep-dcbfr7e1egvs73f6ksb0`, dokončený 7. 12. 2026 o 19:41:11 CET;
- vetva `fix/music-bottom8-background-queue-20261207`, automatické nasadzovanie vypnuté.

**Tento URL nie je testom novej Tesla opravy ani zostavou aktuálnej produkcie s doplnkom.** Nová opravná testovacia adresa sa nevytvorila, pretože nebol nájdený podporovaný kandidát. Existujúca služba nebola zmenená.

**Vypnutie doplnku:** žiadny nový runtime doplnok nebol vytvorený, pripojený ani zapnutý. Nie je teda žiadny nový prepínač ani zásah, ktorý treba v produkcii vypnúť. Do aplikácie sa nepridal ani diagnostický test; je to samostatný Node test vykonávaný výlučne príkazom v checkout-e.

Porovnanie nového doplnku OFF/ON nebolo možné vykonať, lebo vyhovujúci doplnok neexistuje. Starší core patch ani rozdiel medzi dvoma odlišnými verziami služby sa nesmie označiť ako takéto A/B porovnanie.

## 7. Akceptácia a konečný stav

Ak by neskôr vznikol podporovaný doplnok spĺňajúci rozsah, produkcia sa môže meniť až po samostatnom preview s rovnakým základom, porovnaní OFF/ON, zachovanom prvom načítaní a automatickom štarte poslednej skladby. Rozhodujúci fyzický scenár zostáva: v zaparkovanej Tesle minimalizovať browser a počuť **dva prirodzené prechody A → B → C**, bez stlačenia Ďalšia a bez návratu na obrazovku počas prechodov. Simulácia, PC Chrome ani obnova po foreground nie sú náhradou.

Tento scenár sa teraz neoznačuje ako splnený a používateľ nedostáva odkaz na neexistujúce preview opravy. Platí používateľom určený postup pri nenájdení podporovanej cesty: zapísať konkrétnu prekážku, nič nenasadiť a neoznačiť problém za opravený.

| Oblasť | Stav |
|---|---|
| Porovnanie `3e2a7655` → `84a95241` → live | Dokončené; odstránenie fallbacku a rozdiel správania potvrdené |
| Presná bezprostredná príčina zastavenia v súčasnej Tesle | Neurčená bez telemetrie; hypotéza missing `ENDED` nie je dôkaz z auta |
| Historické fungovanie pred decembrovým zásahom | Podporené záznamom vlastníka a totožným playback JS |
| Nový doplnok / OFF-ON preview | Nevytvorené; podporovaná cesta v povolenom rozsahu nenájdená |
| Dva prirodzené prechody v minimalizovanej Tesle | Neoverené |
| Nová fyzická regresná skúška iPhone / Hisense | Nevykonaná |
| Zmena produkčného runtime / konfigurácie / nasadenia | Žiadna |
| Výstup tejto práce | Tento audit a reprodukovateľný diagnostický test v GitHube |

Repo pokyny: [AGENTS.md](../AGENTS.md), [APP_CHANGE_SAFETY_RULES.md](../APP_CHANGE_SAFETY_RULES.md), [TESLA_MUSIC_PRODUCTION_RULES.md](../TESLA_MUSIC_PRODUCTION_RULES.md), [CORE_LOCK.md](../longplay-youtube-overlay/CORE_LOCK.md). K zastaveniu nasadenia vedie predovšetkým výslovný rozsah a akceptačné podmienky vlastníka v zadaní tejto úlohy; nežiada sa nový súhlas na obchádzanie týchto podmienok.
