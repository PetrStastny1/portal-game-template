# Vizuální směr šablony

Stav: **schváleno a závazné** (arbitr, 2026-12-08; snímky klíčové obrazovky v `approved/`). Pravidla níže platí pro všechny obrazovky a okna shellu i pro hru, která šablonu přebarví.

## Směr

Čistý, neutrální a herní vzhled podle principů skillu `ui-direction` (inspirace Apple HIG). Šablona nemá vlastní značku: nová hra přebarví shell jen hodnotami v `src/styles/tokens.css` a dvěma obrázky pozadí v `src/assets/`.

- Jedno téma bez tmavého režimu. Vzhled hry nesleduje systémové nastavení, aby portálové snímky, videa a hra vypadaly všude stejně.
- Pozadí: dva vlastní obrázky (`backdrop-landscape.svg` 16:9, `backdrop-portrait.svg` 9:16), `object-fit: cover` přes celé okno, podle orientace okna (`<picture>` + `(orientation: portrait)`). Žádné rozmazané pruhy po stranách; okraje obrázku se smí oříznout, proto na nich nesmí být nic důležitého.
- Obrazovky a okna shellu leží na panelu (`.sheet`) nad pozadím: jediná průsvitná plocha (`--material-sheet` + rozmazání), aby text zůstal čitelný na libovolném pozadí hry.

## Klíčová obrazovka: výběr úrovní

- Hlavička: tlačítko zpět vlevo, nadpis „Select a level“ (title-2, bold), vpravo součet hvězd v kapsli.
- Stránkování světů: šipky vlevo a vpravo, mezi nimi „World n“ a tečky stránek (čtečce se čte „Page: n / m“). PageUp/PageDown přepíná světy, šipky posouvají fokus po dlaždicích. Tečky jsou jen ukazatel; kdyby měly být klikací, každá dostane cíl aspoň `--hit-target` (48 px).
- Mřížka 5 × 4 dlaždic (svět po `levelsPerWorld` = 20). Na telefonu na šířku (výška ≤ 520 px) jeden řádek hlavičky a mřížka 10 × 2.
- Dlaždice je čtverec, velikost se počítá z místa, které okno nechá (max. `--tile-max`); na 390 × 844 i 844 × 390 vychází 54 px a 72 px. Stavy:
  - dokončená: bílá plocha s jemnou linkou, číslo semibold, 3 hvězdy (získané `--star`, chybějící `--star-empty`);
  - další na řadě: plná v `--accent` – jediný plný akcentový prvek na obrazovce;
  - zamčená: šedá výplň `--fill`, menší tlumené číslo a zámek, `aria-disabled`. Zámek a `aria-disabled` zůstávají vždy: stav se nesmí rozlišovat jen barvou.
- Fokus z klávesnice se při otevření přesune na další úroveň; po dotyku nebo kliknutí se kroužek fokusu neukazuje.
- Přechod mezi světy: krátké prolnutí s posunem o 8 px (`--duration`), při `prefers-reduced-motion` žádná animace.

## Pravidla pro další obrazovky

- Jen tokeny: barvy, písmo, mezery, poloměry a délky animací z `tokens.css`. Mezery v mřížce po 4 px.
- Ovládací prvky aspoň `--hit-target` (48 px). Ikonová tlačítka kulatá na `--fill`, ikony Lucide s tahem 2.
- Na obrazovce nejvýš jeden plný akcentový prvek (hlavní akce), ostatní tlačítka tónovaná nebo šedá.
- Hierarchie velikostí a tloušťkou písma, ne barvami, rámečky a stíny. Stíny se nepoužívají.
- Všechny texty přes i18n; čeština je delší než angličtina, rozložení s tím počítá (ověřeno snímkem `level-select.390x844.cs-CZ.png`).
- Hvězdy: `--star-on-accent` a `--star-empty-on-accent` jen na akcentové ploše (dlaždice další úrovně). Na světlém panelu má získaná hvězda výplň `--star` a obrys `--star-outline` (3,8 : 1 proti bílé), chybějící jen světlou výplň `--star-empty`; počet hvězd se navíc čte čtečce („Stars: 2“).

## Další obrazovky a okna

- Titulní obrazovka: úzký panel (`--sheet-max-width-narrow`), vlevo nahoře mince v kapsli, vpravo nastavení, název hry (large-title), „Play“ jako jediné plné akcentové tlačítko, pod ním šedé „Levels“. Když se postup neuloží, pod tlačítky je poznámka `progressUnavailable`.
- Okna (pauza, nastavení, výsledek, denní odměna, chyba startu): úzký panel uprostřed nad ztmavením `--scrim`, nadpis title-2 vlevo, zavírací křížek vpravo jen u oken, která jde zavřít (Esc dělá totéž), tlačítka pod sebou v plné šířce, hlavní akce první a jako jediná akcentová.
- Během úrovně je nad hrou jen kulaté tlačítko pauzy vlevo nahoře na vlastním panelu (`.floating`), v bezpečné zóně. Do herní plochy šablona nic jiného nekreslí.
- Nastavení: přepínače ve stylu iOS (`role="switch"`), jazyk jako nativní `<select>` s názvy jazyků v daném jazyce. Vibrace jen na zařízení, které vibruje.
- Výsledek: číslo úrovně, tři velké hvězdy, kapsle se skóre, nejlepším výsledkem a získanými mincemi. Hvězdy naskakují postupně, při `prefers-reduced-motion` bez animace.
- Denní odměna: řada 7 dní ve dvou řádcích (den 7 přes dvě pole), dnešní den tónovaný `--accent-tint` s akcentovým rámečkem a `aria-current`, vybrané dny šedé s fajfkou.

## Kontrola při přebarvení šablony

Hra, která mění tokeny nebo obrázky pozadí, před vydáním zkontroluje kontrast textu na panelu:

- Text `--label` (4,5 : 1) i `--label-secondary` (4,5 : 1) na `--material-sheet` nad nejtmavším místem obou pozadí, a to i pod ztmavením `--scrim` (okna). Šablona má `--label-secondary` na nejhorším místě okna ≈ 5,3 : 1 (změřeno na snímcích 1366 × 768).
- `--accent-contrast` na `--accent` (4,5 : 1), obrys hvězdy a ikona mincí (`--star-outline`, `--coin`) proti panelu (3 : 1).
- Když kontrast nevychází, zvyš neprůhlednost `--material-sheet` nebo ztmav texty; panel nesmí být průhlednější, než dovolí nejtmavší pozadí.
- Ověření: snímky na 1920 × 1080 a 390 × 844 a změření nejtmavšího pixelu písma proti nejsvětlejšímu pixelu panelu v jeho okolí.
