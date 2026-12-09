# Tesla Music — produkčná skúška na výslovný pokyn vlastníka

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

Cieľ je pôvodná adresa <https://music-tesla-bottom8.onrender.com/>, služba [`srv-dbia7fvlk1mc73fnlf1g`](https://dashboard.render.com/web/srv-dbia7fvlk1mc73fnlf1g), workspace `tea-dbhips8ae00c73dsq0m0`. Použije sa existujúca vetva `fix/music-bottom8-viewport-edge-20261030`, bez zmeny konfigurácie služby. Auto-deploy ostáva OFF.

Najprv sa overí presný v2 commit na existujúcom oddelenom preview; následne sa tento commit fast-forwardne na produkčnú vetvu a vyvolá sa jeden produkčný deploy. MCP nevystavuje promóciu build artefaktu; ide o nový build rovnakých runtime zdrojov, nie o premenu preview artefaktu na produkciu. Výsledné SHA, deployment ID a kontroly sa doplnia po stave `live`.

## Vypnutie a návratový bod

- Individuálne OFF: <https://music-tesla-bottom8.onrender.com/?teslaEndFix=0>, nové načítanie. Prepínač sa neukladá.
- Predchádzajúci produkčný commit: `fb8d07623c5d72ed5a4a99dafcbae6f57441d2c9`.
- Predchádzajúci produkčný deploy: `dep-dcc0nrfavr4c73erdrh0`, dokončený 8. 12. 2026 14:54:12 CET.
- Presný artefaktový rollback je dostupný cez Render Dashboard/API, pokiaľ je zachovaný; aktuálny MCP samostatný rollback nevystavuje. Bez dashboard/API je možný nový forward commit rušiaci iba kandidátny runtime diff a jeden `trigger_deploy`, bez force-resetu vetvy.
- Širší návrat aplikácie na preddecembrovú verziu nie je súčasťou tohto nasadenia.

Akceptácia zostáva dva prirodzené prechody A → B → C v zaparkovanej Tesle s minimalizovaným prehliadačom, bez Next a bez návratu na obrazovku počas prechodov, plus zachovaný automatický štart poslednej skladby. Samotné nasadenie, simulácia ani obnova po návrate nie sú úspešným testom pozadia.
