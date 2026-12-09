# Obrázky: <název hry>

Píše `visual-designer` po bráně vzhledu. Petr obrázky vygeneruje (ChatGPT / Codex) a uloží do `incoming/` s názvy podle tabulky. Designér je zkontroluje proti `STYLE.md`, vyhovující přesune do `src/assets/`, nevyhovující vrátí s opraveným promptem. `incoming/` do buildu nejde.

| Soubor | Rozměr (px) | Alfa | Formát | Kde se použije |
|---|---|---|---|---|
| `backdrop-landscape` | 1920 × 1080 | ne | | pozadí na šířku |
| `backdrop-portrait` | 1080 × 1920 | ne | | pozadí na výšku |

## Dávka 1

Každý prompt = blok stylu ze `STYLE.md` beze změny + popis obrázku + rozměr a pozadí. Nejvýš 6 obrázků v dávce.

### `<soubor>`

```
<blok stylu>

<popis obrázku>

<rozměr>, <průhledné pozadí | plné pozadí>
```
