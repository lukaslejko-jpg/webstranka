# Tesla Music — produkčná skúška na výslovný pokyn vlastníka

**Tento dokument zaznamenáva neúspešný V2 pokus.** Od 9. 12. 2026 20:54:48 CET ho na výslovný pokyn vlastníka nahradil [úzky prenos pôvodného časovania](music-tesla-legacy-handoff-20261209.md), commit `88a67b6`. Nový kandidát zatiaľ nemá výsledok skúšky v aute.

**Fyzická skúška vlastníka po nasadení: FAIL.** Kandidát nezabezpečil požadovaný prechod v Tesle. Bol skutočne nasadený na pôvodnej adrese od 9. 12. 2026 20:23:12 CET; Render potvrdil `live` pre commit [`11c230d27816080b01158d25e065634a47e3c464`](https://github.com/lukaslejko-jpg/webstranka/commit/11c230d27816080b01158d25e065634a47e3c464). HTTP kontrola nasadených súborov prešla o 20:25:18 CET. Technicky úspešné nasadenie ani 127 simulovaných kontrol neznamenali úspech opravy v aute.

## Nový výsledok z Tesly a oprava opisu

Vlastník po nasadení uviedol, že sa nič nezlepšilo: skladba skončí, ďalšia zostane pripravená a stav je „Pozastavené“. Na otázku o hlavnom názve najprv vybral možnosť „Zostane názov dohratej skladby“, následne ju výslovne opravil správou **„Naskočí názov ďalšej skladby“**. Posledné spresnenie má prednosť: aplikácia už zobrazí B, ale prehrávanie nepokračuje. Požadované dva prechody neprešli. Nejde iba o chýbajúci budúci test.

Nezávislá kontrola o 20:32:56–57 CET stále našla presný live `11c230d`, HTTP 200 a bajtovú zhodu index/main/addon. Použitý UA bol syntetický; Render request logy v dostupnom intervale nemali žiadny záznam a app logy neobsahujú verziu ani udalosti klientskeho playera. Nemožno nimi dokázať načítanie konkrétneho buildu alebo vykonanie flagu v aute. Táto medzera nemení používateľom oznámený neúspech.

Aktualizácia logov: do 20:32:27 CET bolo dostupných 25 app záznamov, vrátane piatich `youtubei_related_failed`/upstream 403 a jedného timeoutu referenčného vyhľadávania, po ktorom server zaznamenal 20 výsledkov. Klient pri chybe related používa existujúci fallback vyhľadávania a nemaže už pripravenú frontu. Ak B už je vo fronte, `next()` nečaká na túto sieť. Tieto nekorelované logy neurčujú príčinu najnovšieho opisu B + PAUSED.

Ďalší postup na výslovný pokyn vlastníka smeruje k prevzatiu iba historického časovania prechodu z `3e2a7655`; nejde o prepis MediaSession, tichého audia, fronty ani prvého štartu. Predošlý doplnok čakal na následný `ENDED`, a preto nevrátil odstránenú vlastnosť prejsť bez tohto callbacku. Podrobnosti ďalšieho kandidáta sa evidujú oddelene; tento záznam zostáva záznamom neúspešného V2 pokusu.

## Poverenie a hranica tvrdení

Vlastník po výsledku oddeleného testu napísal: „Čiže je to nasadené do produkcie? Ak nie je, nasaď to na produkciu, lebo ja v Tesle to nijak ináč neviem otvoriť.“

Tým výslovne povoľuje skúšobné nasadenie úzkeho doplnku na pôvodný origin pred fyzickou akceptáciou. Nemenia sa projektové pravidlá ani záznamy testov na PASS. **Prehrávanie v Tesle, najmä dva prirodzené prechody pri minimalizácii, zostáva neoverené; nejde o nový GOLDEN checkpoint.**

## Presný rozsah

Opravná podmienka PAUSED → skutočný ENDED je tá istá ako v [oddelenom kandidáte](music-tesla-paused-ended-addon-20261209.md). Nová zmena v2 upravuje iba zapnutie v troch existujúcich miestach: HTML loader, skalárny adaptér, modul doplnku. Cache značky oboch JS sa zmenili na `20261209-2`.

| Voľba | Výsledok |
|---|---|
| Pôvodný URL bez parametra a UA obsahujúci `Tesla` (bez ohľadu na veľkosť písmen) | ON |
| Pôvodný URL bez parametra, iný UA | OFF |
| `?teslaEndFix=1` | ON |
| `?teslaEndFix=0` | OFF aj na Tesle |
| Iná hodnota prepínača | OFF |

Používa sa `/Tesla/i`, teda podporí `Tesla/…` aj `TeslaBrowser`. Skutočný identifikačný reťazec používateľovho auta zatiaľ nebol zachytený; syntetické UA testy nie sú fyzickou identifikáciou auta. Nemení sa serverové smerovanie, takže root iPhone naďalej dostane pôvodný `/stabilna` runtime. Hisense a desktop bez Tesla tokenu ostanú štandardne OFF. Bezpodmienečné zapnutie pre celý main bolo odmietnuté, aby sa rozsah nerozšíril na TV.

Funkcie štartu, posledná skladba, fronta, Next/Previous, MediaSession, vzhľad, server, závislosti, `/stabilna`, `/overenie`, Hisense porovnania a `vendor/LongPlay` sa nemenia. Asynchrónny loader neblokuje prvý štart. Nepribúda skrytý player, tiché audio ani mechanizmus vynucujúci prehrávanie na pozadí.

## Testy pred nasadením

**127/127 automatických testov PASS:** 27 existujúcich QA OFF, rovnakých 27 ON, 10 mobilných, 50 kandidátskych/historických a 13 pôvodných historických testov. Všetky bežia v simulácii; oba agenti samostatne skontrolovali default a ochrany.

V2 navyše overuje šesť syntetických UA × chýbajúci/0/1/neplatný parameter v loaderi, addone a celom playback adaptéri. Explicitné OFF na Tesla UA je porovnané s pôvodnou stopou playera, storage, timerov a požiadaviek. Prvé načítanie uloženej skladby je porovnané aj v default Tesla režime. Samotná prechodová policy sa oproti oddelenému testu nemení.

```sh
node --test longplay-youtube-overlay/qa-regression.cjs longplay-youtube-overlay/test/bottom8-background.test.cjs longplay-youtube-overlay/test/tesla-transition-history.test.cjs longplay-youtube-overlay/test/tesla-terminal-end-addon.test.cjs longplay-youtube-overlay/test/tesla-existing-qa-addon-on.test.cjs
```

| Runtime súbor v2 | SHA-256 |
|---|---|
| `public/index.html` | `55c1b288bc47ebd6fd3dd931da947102280265e830509db2a2a96eb669941785` |
| `public/tesla-app.js` | `8bddc1ec8c41fce82df9ff0ffa8fef29d5da2c7133a7348c2689cb9933914cac` |
| `public/tesla-terminal-end-addon.js` | `e041cec2b81675883c373ed61bbf11ba78f82dd54b6044afa38605ab9e10f465` |

## Nasadenie

Nasadená je pôvodná adresa <https://music-tesla-bottom8.onrender.com/>, služba [`srv-dbia7fvlk1mc73fnlf1g`](https://dashboard.render.com/web/srv-dbia7fvlk1mc73fnlf1g), workspace `tea-dbhips8ae00c73dsq0m0`. Existujúca vetva `fix/music-bottom8-viewport-edge-20261030` bola fast-forwardnutá z `fb8d0762` na presný overený v2 commit. Konfigurácia služby sa nemenila; auto-deploy ostáva OFF. [PR #5](https://github.com/lukaslejko-jpg/webstranka/pull/5) GitHub následne označil za merged s týmto commitom.

| Prostredie | Commit | Render deployment | `finishedAt` v CET | Stav |
|---|---|---|---|---|
| [Oddelený test](https://music-tesla-transition-test-20261209.onrender.com/) | `11c230d27816080b01158d25e065634a47e3c464` | `dep-dccqke0n74is738fi8p0` | 9. 12. 2026 20:21:53 | live, HTTP/hashe overené pred produkčným deployom |
| [Pôvodná produkcia](https://music-tesla-bottom8.onrender.com/) | `11c230d27816080b01158d25e065634a47e3c464` | `dep-dccql15g1s2s73fgsq60` | 9. 12. 2026 20:23:12 | live, HTTP/hashe overené po deployi |

Produkčný deploy sa začal o 20:22:44 CET a skončil o `2026-12-09T19:23:12.310816Z`. Vyvolané bolo jedno produkčné nasadenie. MCP nevystavuje promóciu build artefaktu; išlo o nový build rovnakých runtime zdrojov, nie o premenu preview artefaktu na produkciu. Nasledujúci dokumentačný commit nemení runtime a nevyvoláva ďalšie nasadenie.

### Výsledky kontroly produkcie

O 20:25:18 CET prešlo všetkých osem HTTP kontrol: `/health`, root so syntetickým Tesla UA, rovnaký root s explicitným OFF, hlavný JS, addon JS, root so syntetickým iPhone UA, nezmenený mobilný JS a samostatný sprievodca testom. Všetky odpovede mali HTTP 200; sedem súborových odpovedí sa bajtovo zhodovalo s konkrétnymi zdrojmi v nasadenom commite. `/health` vrátil `ok:true`. [Presný strojový záznam kontroly](evidence/music-tesla-production-http-20261209.json) obsahuje cesty, syntetické UA, čas a hashe. Hash HTML samotný nedokazuje vykonanie klientskeho prepínača; jeho OFF/ON a default vetvy pokrýva vyššie uvedená simulácia.

Root s iPhone UA stále vracia nezmenený `public/stabilna/index.html` (SHA-256 `e2f05995db98c728b08a879564a703ee3f159cb8fb26c485dcca625a6ede1fe1`) a jeho JS má SHA-256 `8c2b451006137193036493569b6a86601a3b664849377ee2ed471ef952a1bfad`. Nový fyzický test iPhonu ani Hisense sa tým netvrdí.

Druhý agent nezávisle potvrdil presný živý deploy a prečítal všetkých 17 app logov od 20:22:44 do približne 20:25:19 CET (`hasMore=false`). Oba existujúce štartové `music_smoke_test` skončili `pass:true`, HTTP 200 a 20 výsledkami. **V logu však o 20:24:34 CET bol `youtubei_related_failed` s upstream HTTP 403 z YouTube `/youtubei/v1/player`.** Nezmenený server v tejto chybovej vetve vracia `502 related_unavailable`; úspešný smoke vyhľadávania preto nedokazuje dostupnosť odporúčaní. Vo vybranom intervale nie je zaznamenaný pád servera. Táto upstream chyba neurčuje príčinu prechodu v aute a týmto doplnkom sa neopravuje. Stav sa neoznačuje ako „bez všetkých aplikačných chýb“.

Rozlíšenie v čase nasadenia: **nasadenie a HTTP identita overené; simulácia OFF/ON 127/127 PASS; hardvér ešte bez výsledku.** Následný výsledok vlastníka vyššie je **FAIL pre požadovaný prechod** a má prednosť pred týmto historickým stavom. Zvukový autostart a samostatný výsledok dvoch minimalizovaných prechodov neboli hlásením potvrdené.

## Vypnutie a návratový bod

- Individuálne OFF: <https://music-tesla-bottom8.onrender.com/?teslaEndFix=0>, nové načítanie. Prepínač sa neukladá.
- Predchádzajúci produkčný commit: `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9`.
- Predchádzajúci produkčný deploy: `dep-dcc0nrfavr4c73erdrh0`, dokončený 8. 12. 2026 14:54:12 CET.
- Presný artefaktový rollback je dostupný cez Render Dashboard/API, pokiaľ je zachovaný; aktuálny MCP samostatný rollback nevystavuje. Bez dashboard/API je možný nový forward commit rušiaci iba kandidátny runtime diff a jeden `trigger_deploy`, bez force-resetu vetvy.
- Širší návrat aplikácie na preddecembrovú verziu nie je súčasťou tohto nasadenia.

Akceptácia zostáva dva prirodzené prechody A → B → C v zaparkovanej Tesle s minimalizovaným prehliadačom, bez Next a bez návratu na obrazovku počas prechodov, plus zachovaný automatický štart poslednej skladby. Samotné nasadenie, simulácia ani obnova po návrate nie sú úspešným testom pozadia.
