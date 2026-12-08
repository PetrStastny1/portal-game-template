# Vydání

Portálové buildy, kontrola balíčku, balíček k nahrání, videa a snímky, CI a dokumentace vydání. Kód: `tools/release/`, skripty `build:*`, `release:*`, `media:*` v `package.json`, `.github/workflows/ci.yml`; texty: `docs/release/`, `README.md`.

## Požadavky

### R1 Portálové buildy do složek

`build:crazygames` (Basic, `VITE_CRAZYGAMES_LAUNCH=basic` výslovně), `build:crazygames:full` a `build:poki` vytvoří každý složku `dist/<cíl>/` s `index.html` v kořeni a relativními cestami. `build` dělá build pro GitHub Pages do `dist/` a vyprázdní ho, proto běží první (`build:all`, CI).

- **Scénář:** Po `build:all` mají `dist/crazygames`, `dist/crazygames-full` a `dist/poki` `index.html` a `release:check` projde. Ověřuje CI a lokální běh.

### R2 Kontrola portálové složky

`release:check [složka…]` (výchozí tři portálové složky) hlásí chybu a končí nenulovým kódem, když chybí `index.html` v kořeni, je v HTML, CSS, JS, SVG, JSON nebo `.webmanifest` absolutní cesta (včetně každého kandidáta v `srcset`/`imagesrcset` a hodnot `src`, `href`, `url`, `start_url`, `scope`, `action` v JSON a manifestu) nebo adresa mimo oficiální SDK portálů, je souborů víc než 1 500, velikost přes 50 MB, soubor `sounds.html`, source mapa nebo text `__gameTest`. Dále chyba na `requestFullscreen` (výjimku pro soubor knihovny, která ho jen obsahuje, vypíše `gameConfig.fullscreenAllowedFiles`; portály dávají vlastní tlačítko celé obrazovky) a na každou cizí adresu včetně písem z fontové služby (Poki: žádné externí požadavky, písma se přibalí s relativní cestou; šablona používá systémové písmo, hra s vlastním písmem dá `woff2` do `public/fonts/` a `@font-face` s relativní URL). Nad 20 MB jen varuje.

- **Scénář:** Dobrá složka projde bez chyb; každé porušení má vlastní test a hlášku. Ověřuje `tools/release/check.test.ts`.

### R3 Balíček k nahrání

`release:package -- <cíl>` sestaví cíl, zkopíruje ho do `release/<id hry>-<cíl>-<datum>-<krátký commit>/` (při neuložených změnách s příponou `-dirty`; složka, ne ZIP), ověří ji kontrolou z R2 a existující složku nepřepíše.

- **Scénář:** `npm run release:package -- crazygames` vytvoří složku a vypíše `OK`; druhé spuštění skončí chybou, že složka existuje. Ověřeno ručně.

### R4 Videa

`media:video -- --level <n>` spustí dev server na `PORT`, otevře úroveň přes `__gameTestControl.openLevel`, přehraje řešení přes `playSolution` (ke hře nesahá jinak) a natočí videa 1920×1080 a 1080×1620, 15–20 s, MP4 H.264 bez zvuku, začínající statickým obalem CrazyGames (1 s, z `media:covers`), pak hratelnou úrovní, bez kurzoru myši. Bez obalů se natáčení nespustí. Když je řešení kratší, hraje další úrovně (po poslední od první). Výstup `release/media/`, rozměry, délku, kodek a velikost (≤ 50 MB) ověří `ffprobe`; porušení končí nenulovým kódem.

- **Scénář:** Na ukázkové hře vzniknou dvě videa správné velikosti a délky. Ověřeno ručně lokálně (CI videa netočí).

### R4a Obaly

`media:covers -- --art <obrázek bez textu>` vyrobí z jednoho obrázku dvě sady do `release/media/`: `crazygames/` (1920×1080, 800×1200, 800×800, jen název hry dole uprostřed, nic v levém horním rohu) a `poki/` (čtverec 1024×1024, bez textu). Obrázek má být hlavní postava nebo věc, ne snímek obrazovky.

- **Scénář:** Tvar obou sad, název jen na CrazyGames a escapování ověřuje `tools/release/covers.test.ts`; výstup ověřen ručně lokálně.

### R5 Snímky

`media:screens -- --level <n>` uloží snímky titulní obrazovky, výběru úrovní a úrovně v 1920×1080 a 1080×1620 do `release/media/`.

- **Scénář:** Po spuštění je v `release/media/` šest PNG. Ověřeno ručně lokálně.

### R6 CI

`ci.yml` pouští lint, typecheck, test, build, tři portálové buildy, `release:check` a e2e v Chromiu a WebKitu. `pages.yml` se nemění.

### R7 Dokumentace

`docs/release/CHECKLIST.md`, `crazygames-form.md`, `qa-answers.md` a `README.md` (jak založit novou hru) existují a odkazují na skutečné příkazy.
