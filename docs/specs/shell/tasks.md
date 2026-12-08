# Shell – postup

- [x] Vizuální směr, tokeny, rám s pozadím a výběr úrovní; schváleno arbitrem (WP4 krok 1)
- [x] Zastavení hry, gameplay u portálu a doba úrovně (`src/shell/gameplay.ts`) s unit testy
- [x] Titulní obrazovka, okna (pauza, nastavení, výsledek, denní odměna, chyba startu)
- [x] Zapojení služeb v `src/main.ts`: platforma, úložiště, jazyk, zvuk (odemčení při každém gestu, ztlumení), vibrace
- [x] Reklamy: interstitial mezi úrovněmi, rewarded pro denní odměnu, zámek vstupu a ztlumení
- [x] Pravidla interstitialu v configu (po 5. úrovni, nikdy po prohře; od 2026-12-08 bez vlastního časovače a počítadla) a připsání denní odměny při zavření okna
- [x] `__gameTestControl` nad shellem
- [x] E2E obrazovek a portálových pravidel nad testovací hrou a zaznamenávající platformou (Chromium + WebKit)
- [x] Podmínky schválení: zámek a `aria-disabled`, hvězdy na panelu s obrysem, tečky jen ukazatel, kontrola kontrastu v `docs/design/README.md`, snímky v `docs/design/approved/`
- [x] Ověření s ukázkovou hrou (WP5) po sloučení `release/portal-game-template-v1`: celé e2e (včetně `smoke` a `demo` nad skutečnou hrou) a průchod úroveň → `playSolution` → výsledek → znovu → pauza → výběr úrovní → úroveň v Chromiu a WebKitu na 1366×768 a 390×844
- [x] Požadavky portálů v šabloně: pauza P/mezerník/Esc, přeskočitelný návod (`tutorial.offerSkip`), tlačítko odměny 🎬 ne zelené, jazyk z portálu, paměťový režim bez úložiště s jedním varováním, kontrola 16:9 na velikostech Poki (`e2e/portal-rules.spec.ts`)
