# iPhone: preverenie YouTube playlist API, 10. decembra 2026

## Výsledok

Hypotéza, že aktuálny YouTube ignoruje `loadPlaylist({playlist: ids, ...})`, je **vyvrátená pre získané verejné buildy**. Adaptér argumentov nemá preukázaný prínos a nebol implementovaný ani nasadený.

Verejný widget API posiela argumenty iframe bez premenovania. Normalizátory v embed shelli aj samotnom playeri explicitne zachovávajú vlastnosť `playlist`; pozičnú formu s poľom ID prevádzajú na tú istú vlastnosť. Playlistový konštruktor potom z `playlist` vytvára položky videí.

Kontrola prebehla cez verejné HTTP odpovede, bez skrytého stavu prehliadača. Predvolená HTTP UA dostala ES5 player `b6fad11a`; reprezentatívne iPhone Safari a Tesla UA dostali rovnaký ES6 player `98ec7f09`. Obe získané vetvy podporujú vlastnosť `playlist`. Nie je to dôkaz, aký presný build, experiment alebo stav dostal používateľov telefón.

## Reprodukcia bez prehrávania

[`youtube-playlist-normalization.cjs`](../../longplay-youtube-overlay/test/manual/youtube-playlist-normalization.cjs) izolovane vykonal skutočné normalizačné funkcie a ich objektové predikáty zo stiahnutých verejných súborov. Nevykonal celý player, DOM, sieťové API ani prehrávanie.

Šesť prípadov: dva buildy × `(index, startSeconds)` hodnoty `(0,0)`, `(1,0)`, `(2,12.5)`:

- Objekt s `playlist` a pozičná forma so štvrtým legacy quality argumentom majú identický normalizovaný výsledok.
- Dokumentovaná trojargumentová forma zachováva tie isté ID, poradie, index a čas. Oproti pôvodnému objektu vynechá iba `suggestedQuality`.
- Oficiálna história API z 24. októbra 2019 uvádza, že `suggestedQuality` je ignorované bez chyby. Z jeho prítomnosti nemožno odvodiť nastavenie kvality ani príčinu zastavenia.

Výsledok testu nie je skúškou v iPhone alebo Tesle a nedokazuje prehrávanie na pozadí.

## Zdroje a kontrolné súčty

Oficiálna referencia: https://developers.google.com/youtube/iframe_api_reference#loadPlaylist

Oficiálna história: https://developers.google.com/youtube/iframe_api_revision_history#october_24_2019

Verejný vstup: https://www.youtube.com/iframe_api

Nasledujúce URL neobsahujú cookies, visitor identifikátory ani používateľský playlist. Plné externé zdrojové súbory nie sú súčasťou tohto reportu.

### widgetapi.js

- URL: https://www.youtube.com/s/player/98ec7f09/www-widgetapi.vflset/www-widgetapi.js
- SHA-256: `ad1714e02376aa1c14749cbe9a6bf9a2cdb995fd7d976f25554e65c64bf7b927`
- Získané: 2026-12-10T11:08:53.421207+00:00

### embed-shell.js

- URL: https://www.youtube.com/s/_/ytembeds/_/js/k=ytembeds.base.en_US.qXw7S3hMo8I.es5.O/am=AAAAAEAAADg/d=1/excm=base,root/rs=AGKMywElRd5QdDexNNZaUPaNOP1JQCyicQ/m=root,base
- SHA-256: `55eace5000591ede10cd56841c2d15156f074850dd7807d3280c38d7010a11a8`
- Získané: 2026-12-10T11:09:13.718296+00:00

### player-base.js

- URL: https://www.youtube.com/s/player/b6fad11a/player_embed_tcl.vflset/en_US/base.js
- SHA-256: `1a0a1e726e47ae2e51955dedf165203e6ea15e0e1abd9d91eaf60905004acdea`
- Získané: 2026-12-10T11:09:13.806520+00:00

### iphone-embed-shell.js

- URL: https://www.youtube.com/s/_/ytembeds/_/js/k=ytembeds.base.en_US.UQ4AJlXS6ek.2021.O/am=AAAAAEAAADg/d=1/excm=base,root/rs=AGKMywGvsctcOUjd_jZLVwoiCvu55yik7g/m=root,base
- SHA-256: `6ba0cf196ace4ecc09cdb2ad041fb0e4f31e5a8b615df168dbda2f3b642d0188`
- Získané: 2026-12-10T11:11:15.968157+00:00

### iphone-player-base.js

- URL: https://www.youtube.com/s/player/98ec7f09/player_embed_es6_tcl.vflset/en_US/base.js
- SHA-256: `76d60533f00249eea8a531ed01975388cba1c3bbaec82cc15fc66d2ed757b9c1`
- Získané: 2026-12-10T11:11:16.039144+00:00

## Explicitné pause volania v existujúcom mobile

V `public/stabilna/tesla-app.js` pri `mobileMode === true` sa explicitné `pauseVideo()` vykonáva z existujúceho používateľského tlačidla Play/Pause. Ďalšie pause handlery sú v desktopových MediaSession vetvách, ktoré mobilný režim opustí alebo ich vôbec neinštaluje. Mobilný `visibilitychange` a `pagehide` ukladajú stav; nevolajú pause. `keepAlive` je v mobilnom režime `null`.

Nenašla sa ďalšia preukázaná aplikáciou vyvolaná samovoľná pauza. Volania `loadPlaylist()` môžu vyústiť do neprehrávajúceho stavu iframe; zo statického kódu nemožno určiť, či provider, autoplay pravidlá alebo iná podmienka spôsobili používateľovo konkrétne zlyhanie.

## Najmenší konkrétny test existujúcej produkcie

https://music-tesla-bottom8.onrender.com/?mobile=1

Tento parameter už teraz vyberie mobilné HTML aj mobilný režim. Nevyžaduje nasadenie, nemení uložený posledný track ručne a nie je novou opravou. Kontrolovať zachované prvé načítanie, vybrať frontu aspoň troch skladieb, spustiť prvú a nechať dva prirodzené prechody bez Next; výsledok otvoreného Safari a pozadia uviesť oddelene. Samotné otvorenie v Safari nevylučuje desktopovú UA, ale používateľovi taký režim nepripisujeme.

Žiadne runtime zmeny jadra, fronty, rozhrania ani produkčné nasadenie sa v tomto preverení nevykonali. Do GitHubu sa ukladajú dokumentácia a samostatné reproduktory.

## Reprodukčné súbory

Stiahnite štyri konkrétne verejné JS URL vyššie do vlastného adresára pod názvami `embed-shell.js`, `player-base.js`, `iphone-embed-shell.js`, `iphone-player-base.js` a pred spustením porovnajte SHA-256. Potom spustite `node longplay-youtube-overlay/test/manual/youtube-playlist-normalization.cjs /absolutna/cesta/k/suborom`. Plný externý kód sa do repozitára nekopíruje. [Výstup experimentu](music-iphone-provider-normalization-20261210.json).
