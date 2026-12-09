# Bible vzhledu: <název hry>

Závazná pro vývojáře i kontrolu. Píše ji `visual-designer` ve fázi Design (agent kit, skill `ui-direction`), schvaluje manažer, variantu vybírá Petr na bráně vzhledu. Dokud nejsou vyplněné všechny sekce a vybraná varianta v `approved/`, žádný balíček, který mění vzhled, nezačne.

Stav: <rozpracováno | varianty k bráně vzhledu | schváleno <datum>, varianta <a|b|c>>

Podklady: zadání `docs/game/BRIEF.md` §9, průzkum `COMPARISON.md` (10 schválených her kategorie, kopie `COMPARISON.template.md`), požadavky portálů `~/Documents/Projekty/hry/pruzkum/PORTALY-POZADAVKY.md` a pravidla rámu šablony `README.md`.

## Paleta

| Token | Hex | Role | Kontrast |
|---|---|---|---|
| `--accent` | | hlavní akce, jediný plný akcentový prvek na obrazovce | |

Rám šablony se přebarvuje jen v `src/styles/tokens.css`.

## Typografie

- Text: systémové písmo (`-apple-system, system-ui, …`) s přibaleným volným fallbackem (Inter, OFL). SF Pro ani SF Symbols se nepřibalují.
- Logo a čísla: <volitelně jedno volné přibalené písmo, licence>.
- Škála: <large-title, title-2, body, caption: velikost / tloušťka / řádkování>.

## Mezery, rozměry, zaoblení

- Mřížka 4 px. Cíle dotyku aspoň `--hit-target` (48 px).
- <škála mezer, zaoblení, max. šířky panelů>

## Materiály

- <průsvitnost, rozmazání, stíny a kde smí být; rám šablony má jedinou průsvitnou plochu `.sheet`>

## Ikony

- Lucide (ISC), přibalené, tah 2. Ikonová tlačítka místo textových, kde to jde.

## Obrázky

- Perspektiva: <např. pohled shora pod 30°, izometrie>
- Světlo: <směr, měkkost, barva; stejné pro všechny obrázky>
- Materiál a úroveň detailu: <…>
- Složka obrázků ve hře: `src/assets/` (pozadí `backdrop-landscape` 16:9 a `backdrop-portrait` 9:16, okraje se smí oříznout).

**Blok stylu** (vkládá se beze změny do každého promptu v `assets/ASSETS.md`):

> <odstavec>

## Pohyb

| Událost | Délka | Křivka / pružina |
|---|---|---|
| tap | ≤ 100 ms do odezvy | |
| přechod obrazovky | | |
| otevření okna | | |
| odměna | | |

`prefers-reduced-motion`: <co zůstane>

## Zvuk a vibrace

- <charakter zvuků, hlasitost, vibrace na mobilu>

## Rozvržení

Telefon na výšku a desktop jsou rovnocenné. Žádné prázdné plochy kolem obsahu. Na desktopu hover a ovládání klávesnicí.

- Telefon (390 × 844): <rozložení herní plochy, HUD, ovládání>
- Desktop (1440 × 900, 1920 × 1080): <rozložení>
- Telefon na šířku (844 × 390): <rozložení>

## Portály

Body z `PORTALY-POZADAVKY.md` a z `docs/release/CHECKLIST.md` §0, které se týkají vzhledu, a jak je hra splňuje.

## Rozdíly variant

<jen do brány vzhledu; po výběru smazat>
