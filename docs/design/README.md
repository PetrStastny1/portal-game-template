# Vizuální směr šablony

Stav: **kandidát ke schválení** (snímky v `candidate/`). Po schválení se snímky přesunou do `approved/` a pravidla níže jsou závazná pro všechny obrazovky shellu.

## Směr

Čistý, neutrální a herní vzhled podle principů skillu `ui-direction` (inspirace Apple HIG). Šablona nemá vlastní značku: nová hra přebarví shell jen hodnotami v `src/styles/tokens.css` a dvěma obrázky pozadí v `src/assets/`.

- Jedno téma bez tmavého režimu. Vzhled hry nesleduje systémové nastavení, aby portálové snímky, videa a hra vypadaly všude stejně.
- Pozadí: dva vlastní obrázky (`backdrop-landscape.svg` 16:9, `backdrop-portrait.svg` 9:16), `object-fit: cover` přes celé okno, podle orientace okna (`<picture>` + `(orientation: portrait)`). Žádné rozmazané pruhy po stranách; okraje obrázku se smí oříznout, proto na nich nesmí být nic důležitého.
- Obrazovky a okna shellu leží na panelu (`.sheet`) nad pozadím: jediná průsvitná plocha (`--material-sheet` + rozmazání), aby text zůstal čitelný na libovolném pozadí hry.

## Klíčová obrazovka: výběr úrovní

- Hlavička: tlačítko zpět vlevo, nadpis „Select a level“ (title-2, bold), vpravo součet hvězd v kapsli.
- Stránkování světů: šipky vlevo a vpravo, mezi nimi „World n“ a tečky stránek (čtečce se čte „Page: n / m“). PageUp/PageDown přepíná světy, šipky posouvají fokus po dlaždicích.
- Mřížka 5 × 4 dlaždic (svět po `levelsPerWorld` = 20). Na telefonu na šířku (výška ≤ 520 px) jeden řádek hlavičky a mřížka 10 × 2.
- Dlaždice je čtverec, velikost se počítá z místa, které okno nechá (max. `--tile-max`); na 390 × 844 i 844 × 390 vychází 54 px a 72 px. Stavy:
  - dokončená: bílá plocha s jemnou linkou, číslo semibold, 3 hvězdy (získané `--star`, chybějící `--star-empty`);
  - další na řadě: plná v `--accent` – jediný plný akcentový prvek na obrazovce;
  - zamčená: šedá výplň `--fill`, menší tlumené číslo a zámek, `aria-disabled`.
- Fokus z klávesnice se při otevření přesune na další úroveň; po dotyku nebo kliknutí se kroužek fokusu neukazuje.
- Přechod mezi světy: krátké prolnutí s posunem o 8 px (`--duration`), při `prefers-reduced-motion` žádná animace.

## Pravidla pro další obrazovky

- Jen tokeny: barvy, písmo, mezery, poloměry a délky animací z `tokens.css`. Mezery v mřížce po 4 px.
- Ovládací prvky aspoň `--hit-target` (48 px). Ikonová tlačítka kulatá na `--fill`, ikony Lucide s tahem 2.
- Na obrazovce nejvýš jeden plný akcentový prvek (hlavní akce), ostatní tlačítka tónovaná nebo šedá.
- Hierarchie velikostí a tloušťkou písma, ne barvami, rámečky a stíny. Stíny se nepoužívají.
- Všechny texty přes i18n; čeština je delší než angličtina, rozložení s tím počítá (ověřeno snímkem `level-select.390x844.cs-CZ.png`).
