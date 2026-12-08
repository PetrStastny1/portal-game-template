# Herní vrstva

Rozhraní mezi šablonou (rám, shell, služby) a hrou. Typy: `src/game/contract.ts`, popis volání: `docs/plan/API.md`, sekce „Herní vrstva“.

## Požadavky

### R1 Výběr hry na jednom místě

`src/game/index.ts` exportuje `game: GameDefinition`. Jinou hru vybere jen změna tohoto exportu; `src/main.ts` ani shell se nemění.

- **Scénář:** Při startu stránky `src/main.ts` vytvoří hru z `src/game/index.ts`. Ověřuje e2e `e2e/smoke.spec.ts` (zástupná hra v rámu).

### R2 Hra nezávislá na způsobu vykreslení

Hra dostane prázdný `host` element, který už je v dokumentu a má rozměr. Šablona do něj nic nevkládá a nečte jeho obsah. Kontrakt neobsahuje nic, co by předpokládalo DOM vykreslení, takže na něm jde postavit 2D canvas i WebGL (Three.js) hra.

- **Scénář:** Zástupná hra vykreslí vlastní `<canvas>` do hostu v rámu označeném „Game“. Ověřuje e2e `e2e/smoke.spec.ts`.
- **Scénář:** Ukázková hra (WP5) kreslí do `<canvas>`. Ověří e2e WP5.

### R3 Rozměr a ostrost

Šablona po `create` a před prvním `startLevel` zavolá `resize` s rozměrem hostu v CSS px a `devicePixelRatio`, pak při každé změně rozměru hostu.

- **Scénář:** Po načtení má plátno zástupné hry rozměr hostu krát `devicePixelRatio`. Ověřuje e2e `e2e/smoke.spec.ts`.
- **Scénář:** Po změně okna na 390 × 844 má plátno šířku 390 CSS px. Ověřuje e2e `e2e/smoke.spec.ts`.

### R4 Řízení úrovně

Šablona hru ovládá přes `startLevel`, `restart`, `pause`, `resume` a `destroy`. `startLevel` se vyřídí, až je úroveň hratelná. `pause` zastaví čas, animace i vstup; opakované `pause` nebo `resume` nic nemění. `destroy` odstraní vše, co hra vytvořila.

- **Scénář:** Kostra spustí úroveň 1 zástupné hry po startu stránky bez chyb v konzoli. Ověřuje e2e `e2e/smoke.spec.ts`.
- **Scénář:** Pauza při otevřeném okně, reklamě a skryté kartě a obnovení po nich. Ověří e2e WP4.

### R5 Služby pro hru

Hra dostane zvuk, vibrace, aktuální jazyk a texty, `prefersReducedMotion()`, vlastní část profilu (`storage`), `gameplayStart`/`gameplayStop` a `reportOutcome`. Výsledek úrovně (`won` s hvězdami a skóre, nebo `lost`) hlásí jednou za pokus; šablona ho uloží a ukáže výsledek.

- **Scénář:** Výhra ukázkové úrovně uloží hvězdy a odemkne další úroveň. Ověří e2e WP4/WP5.

### R6 Přehrání řešení pro video

`GameInstance.playSolution` je volitelné. Když ho hra má, po `startLevel` přehraje řešení aktuální úrovně sama a vyřídí se po výhře. Nástroj pro videa (WP6) jiný přístup ke hře nemá.

- **Scénář:** `media:video` natočí ukázkovou úroveň přes `playSolution`. Ověří WP6.
