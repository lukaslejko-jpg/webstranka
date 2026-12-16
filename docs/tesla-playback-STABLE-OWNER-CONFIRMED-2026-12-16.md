# TESLA MUSIC — PLNÉ FUNKČNÁ VERZIA / REFERENČNÝ STAV (POTVRDENÉ POUŽÍVATEĽOM)

**Stav: PLNÉ FUNKČNÁ — používateľom potvrdené 16. 12. 2026.**

Toto je referenčná, používateľom označená **plne funkčná verzia** prehrávača Tesla Music. Toto označenie vychádza z explicitného potvrdenia vlastníka po predchádzajúcich fyzických neúspechoch; nejde o nezávislé automatické meranie zvuku v aute.

## PRESNÝ PRODUKČNÝ BOD — CHRÁNIŤ

- URL (jediné používateľské): https://music-tesla-bottom8.onrender.com/
- Git commit: **`5c799e47b0adc461bd914c2a8de112078cb9916f`**
- Render produkčná služba: `srv-dbia7fvlk1mc73fnlf1g`
- Render deployment: `dep-dchbbtom7kps73c7688g`, **live**, 16.12.2026 o **17:02:44 SEČ** (`2026-12-16T16:02:44.800995Z`)
- Referenčná GitHub vetva (snapshot): `stable/tesla-playback-2026-12-16-owner-confirmed` — smeruje presne na uvedený commit. **Neposúvať a nepoužívať ako vývojovú vetvu.**
- Prehrávací súbor: `longplay-youtube-overlay/public/tesla-app.js`, blob SHA `a2efc2af92046be86886e2755fc77fe01503bd54` — pôvodný prehrávač z 30.10.2026.
- Súčasný vzhľad a QR kód v hornej lište: `longplay-youtube-overlay/public/index.html`; zachovaný layout aj ovládanie, pôvodné poradie načítania YouTube IFrame API, čerstvý cache kľúč `20261216-oct30-playback-restored-1`.
- Mobilné a televízne súbory, server, vyhľadávanie, údaje, QR relácie, posledná skladba a ostatné funkcie sa nemajú meniť.

## Kritické pravidlo pre každú budúcu zmenu

1. **NEMENIŤ** túto referenčnú verziu ani produkčné prehrávanie bez explicitného schválenia vlastníka.
2. Všetky nové pokusy robiť **iba na izolovanej TEST vetve/službe**. Zachovať všetky ostatné funkcie 1:1.
3. Pred akýmkoľvek nasadením porovnať súbory, commit a správanie s týmto referenčným bodom; testovať celú skladbu, automatické A→B→C, otvorený a minimalizovaný prehrávač v zaparkovanej Tesle, ručné prehratie/pauzu/ďalšiu, poslednú skladbu, QR hore, iPhone a TV.
4. Výsledok simulácie alebo samotný stav Render `live` nie je dôkaz fyzickej funkčnosti; rozhodujúce je používateľské potvrdenie.
5. Pri akejkoľvek regresii okamžite obnoviť **presný commit vyššie**, nie iba vybrané skripty. V prípade zmien údajov alebo serverových závislostí overiť kompatibilitu pred návratom.
6. Žiadne alternatívne linky pre používateľa; ostáva výlučne pôvodná produkčná URL.

## História zlyhaní a výsledok

Decembrové experimenty (samostatné `loadVideoById`, natívny `loadPlaylist`, MediaSession ochrana a synchronizácia videa) podľa fyzických hlásení vlastníka spôsobovali zastavenie po dohraní, nesúlad názvu/video, alebo zastavenie po sekundách. Bezpečné riešenie bolo **obnovenie pôvodného prehrávača z 30.10.2026 a jeho pôvodného YouTube bootstrapu**, no s aktuálnym dizajnom a QR tlačidlom hore.

**16.12.2026 vlastník následne výslovne označil túto produkčnú verziu ako „plne funkčnú“.** Tento stav má prednosť pred staršími neúspešnými testami a je odteraz referenčným bodom.

Tento dokument slúži ako verzované označenie; jeho vytvorenie nesmie spôsobiť zmenu produkčného prehrávača alebo nasadenie.
