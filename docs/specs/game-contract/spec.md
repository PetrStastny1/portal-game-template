# Herní vrstva

Rozhraní mezi šablonou (rám, shell, služby) a hrou. Typy: `src/game/contract.ts`, popis volání: `docs/plan/API.md`, sekce „Herní vrstva“.

## Požadavky

### R1 Výběr hry na jednom místě

`src/game/index.ts` exportuje `game: GameDefinition`. Jinou hru vybere jen změna tohoto exportu; `src/main.ts` ani shell se nemění.

- **Scénář:** Při startu stránky `src/main.ts` vytvoří hru z `src/game/index.ts`. Ověřuje e2e `e2e/smoke.spec.ts` (ukázková hra v rámu).

### R2 Hra nezávislá na způsobu vykreslení

Hra dostane prázdný `host` element, který už je v dokumentu a má rozměr. Šablona do něj nic nevkládá a nečte jeho obsah. Kontrakt neobsahuje nic, co by předpokládalo DOM vykreslení, takže na něm jde postavit 2D canvas i WebGL (Three.js) hra.

- **Scénář:** Ukázková hra vykreslí vlastní `<canvas>` do hostu v rámu označeném „Game“. Ověřuje e2e `e2e/smoke.spec.ts` a `e2e/demo.spec.ts`.

### R3 Rozměr a ostrost

Šablona po `create` a před prvním `startLevel` zavolá `resize` s rozměrem hostu v CSS px a `devicePixelRatio`, pak při každé změně rozměru hostu.

- **Scénář:** Po načtení má plátno ukázkové hry rozměr hostu krát `devicePixelRatio`. Ověřuje e2e `e2e/smoke.spec.ts`.
- **Scénář:** Po změně okna na 390 × 844 má plátno šířku 390 CSS px. Ověřuje e2e `e2e/smoke.spec.ts`.

### R4 Řízení úrovně

Šablona hru ovládá přes `startLevel`, `restart`, `pause`, `resume` a `destroy`. `startLevel` se vyřídí, až je úroveň hratelná. `pause` zastaví čas, animace i vstup; opakované `pause` nebo `resume` nic nemění. `destroy` odstraní vše, co hra vytvořila.

- **Scénář:** Šablona spustí úroveň 1 ukázkové hry po startu stránky bez chyb v konzoli. Ověřuje e2e `e2e/smoke.spec.ts`; kontrakt s ukázkovou hrou (pauza, obnovení, zrušení) ověřuje `e2e/demo.spec.ts`.
Když `create` vyhodí nebo `startLevel` skončí odmítnutím, shell ukáže chybové okno s tlačítkem „Zkusit znovu“, které neúspěšný krok zopakuje.

- **Scénář:** Pauza při otevřeném okně, reklamě a skryté kartě a obnovení po nich. Ověřuje e2e `e2e/portal.spec.ts`.
- **Scénář:** Hra, jejíž `startLevel` poprvé odmítne, ukáže chybové okno; „Zkusit znovu“ úroveň spustí. Ověřuje e2e `e2e/screens.spec.ts`.

### R5 Služby pro hru

Hra dostane zvuk, vibrace, aktuální jazyk a texty, `prefersReducedMotion()`, vlastní část profilu (`storage`), `gameplayStart`/`gameplayStop`, `requestPause`, `tutorial.offerSkip` a `reportOutcome`. Výsledek úrovně (`won` s hvězdami a skóre, nebo `lost`) hlásí jednou za pokus; šablona ho uloží a ukáže výsledek.

- Dobu úrovně měří shell z `gameplayStart`/`gameplayStop` a nepočítá do ní pauzu, okna, reklamu ani skrytou kartu.
- `requestPause()` otevře pauzu shellu a shell zavolá `pause`; v pauze nebo mimo úroveň nic nemění.
- `tutorial.offerSkip(onSkip)` ukáže shellové tlačítko přeskočení návodu a vrací funkci, která ho stáhne; druhé volání první nahradí. Že hráč návod přeskočil, ukládá hra do `storage`.
- Texty (`text`) nemají množná čísla: formulují se tak, aby holé číslo sedělo ve všech jazycích („Mince: 20“).

- **Scénář:** Výhra ukázkové úrovně uloží hvězdy a odemkne další úroveň. Ověřují e2e `e2e/demo.spec.ts` a `e2e/screens.spec.ts`.
- **Scénář:** `offerSkip` ukáže tlačítko, stisk zavolá `onSkip` (`e2e/portal-rules.spec.ts`).
- **Scénář:** `requestPause()` během úrovně otevře pauzu a hra dostane `pause`. Ověřuje e2e `e2e/portal.spec.ts`.

### R6 Přehrání řešení pro video

`GameInstance.playSolution` je volitelné. Když ho hra má, po `startLevel` přehraje řešení aktuální úrovně sama (z dat úrovně, bez řešiče) a vyřídí se po výhře. Nástroje `media:*` (WP6) běží nad dev serverem a ke hře přistupují jen přes vývojový háček `window.__gameTestControl` (`GameTestControl`): `openLevel(level)` otevře úroveň rovnou, bez titulní obrazovky, denní odměny a okna prvního spuštění, `playSolution()` se vyřídí s koncem přehrávání. Produkční build háček nemá.

- **Scénář:** V dev serveru `__gameTestControl.openLevel(1)` otevře úroveň ukázkové hry, `playSolution()` se vyřídí a úroveň je vyřešená; `openLevel(2)` odmítne `RangeError`. Ověřuje e2e `e2e/smoke.spec.ts`.
- **Scénář:** `media:video` natočí ukázkovou úroveň přes `__gameTestControl` (viz `docs/specs/release/spec.md`).

### R7 Scéna úvodní obrazovky

`GameDefinition.createTitleScene(host, services)` je volitelné. Šablona ho zavolá jednou při prvním zobrazení titulu s prázdným hostem přes celou obrazovku za titulem; hra vrátí `TitleScene` (`resize`, `resume`, `pause`). `resize` přijde po vytvoření a při každé změně velikosti (nikdy s nulovou šířkou nebo výškou, tedy ne po skrytí titulu), `resume` při každém zobrazení titulu, `pause` při každém skrytí (hra pak nesmí běžet žádné animační snímky). Při `prefers-reduced-motion` šablona scénu přesto obnoví a hra podle `services.prefersReducedMotion()` nakreslí klidný obrázek. Scéna se vytváří až po zobrazení titulu; když `createTitleScene` vyhodí výjimku, chyba se nepolyká, titul zůstane zobrazený a použitelný a další zobrazení to zkusí znovu. Bez háčku titul ukáže jen pozadí.

- **Scénář:** `the game's title scene runs only while the title screen is visible, and Play stays the largest control`. `e2e/screens.spec.ts`.
