# Zvuk a vibrace

Typy: `src/audio/contract.ts`, `src/haptics/contract.ts`, popis volání: `docs/plan/API.md`, sekce „Zvuk“ a „Vibrace“. Implementace: `src/audio/`, `src/haptics/`, zvukovka `sounds.html` + `src/dev/sounds.ts`.

## Požadavky

### R1 Dvě sběrnice a ztlumení

Hudba a efekty mají každá svůj přepínač (`setMusicEnabled`, `setEffectsEnabled`) a svou sběrnici. Důvody ztlumení `ad`, `hidden` a `portal` ztlumí obě sběrnice; zvuk se vrátí až po odpadnutí všech důvodů a jen tam, kde je zapnutý přepínač. Opakování téhož důvodu se nenasčítá.

- **Scénář:** Důvody `ad` a `hidden` současně, `ad` skončí: zvuk dál mlčí; po konci `hidden` zní. Ověřuje `src/audio/muting.test.ts` a `src/audio/audio.test.ts`.
- **Scénář:** Vypnutý přepínač efektů zůstane vypnutý i po skončení důvodu ztlumení, hudba na něm nezávisí. Ověřuje `src/audio/muting.test.ts` a `src/audio/audio.test.ts`.

### R2 Syntetické efekty a odemčení

Efekty šablony (`tap`, `toggle`, `move`, `blocked`, `win`, `star`, `coin`) vznikají ve Web Audio bez souborů; recepty jsou v `effectRecipes` (`src/audio/effects.ts`). Hra přidá jméno do `Effect` v kontraktu a recept do `effectRecipes`; překladač pak chce recept pro každé jméno. `AudioContext` vznikne až v `unlock()` (první vstup hráče, iOS) a `unlock()` ho po každém volání obnoví, když neběží. Efekty před odemčením se zahodí.

- **Scénář:** Před `unlock()` se nevytvoří `AudioContext` a `play` nic nepřehraje. Ověřuje `src/audio/audio.test.ts`.
- **Scénář:** Po `unlock()` zní každý efekt šablony. Ověřuje `src/audio/audio.test.ts`; sluchem `sounds.html`.

### R3 Hudba

Hudba je volitelná: smyčka ze souboru `<musicBaseUrl>audio/<jméno>.ogg` (Opus) nebo `.m4a` tam, kde Opus není; jména jsou v mapě `musicFiles` (`src/audio/index.ts`, `MusicTrack → jméno souboru bez přípony`). Šablona hudbu nedodává, mapa je prázdná a `playMusic` stopy bez souboru nic nenačítá a hraje ticho, takže v prohlížeči nevzniká žádná chyba 404. Hra přidá do `public/audio/` oba formáty (`.ogg` i `.m4a`) a zapíše stopu do `musicFiles`. Soubor se stahuje až při prvním přehrání stopy. Požadovaná stopa před `unlock()` začne hrát s ním. Změna stopy, vypnutí přepínače a ztlumení hlasitost plynule stáhnou (konstanta 30 ms) a smyčka se pozastaví po doznění; po návratu pokračuje, kde přestala. Zapsaný, ale nepřehratelný soubor (`NotSupportedError`) nechá stopu tichou a nepokouší se o ni znovu, bez chyby v konzoli; odmítnutí mimo gesto (`NotAllowedError`) se zopakuje při dalším `unlock()`.

- **Scénář:** `playMusic('menu')` před `unlock()` rozehraje smyčku až po něm. Ověřuje `src/audio/audio.test.ts`.
- **Scénář:** Změna stopy, `null`, ztlumení a návrat po ztlumení pozastaví a obnoví správný prvek. Ověřuje `src/audio/audio.test.ts`.
- **Scénář:** Stopa bez zapsaného souboru nevytvoří `Audio` a hraje ticho, stopa se souborem hraje. Ověřuje `src/audio/audio.test.ts`.
- **Scénář:** Zapsaný soubor, který nejde přehrát, nechá stopu tichou a nezkouší se znovu. Ověřuje `src/audio/audio.test.ts`.

### R4 Vibrace

`createHaptics()` hlásí `supported` jen tehdy, když existuje `navigator.vibrate` a `navigator.maxTouchPoints > 0`. `pulse` nic nedělá, když vibrace nejsou podporované nebo je přepínač vypnutý. Vzory (`hapticPatterns`): `tap` 10 ms, `success` 15-40-25 ms, `failure` 50-40-50 ms. Přepínač je ve výchozím stavu zapnutý, shell ho nastaví podle profilu.

- **Scénář:** Bez `vibrate` nebo bez dotykové obrazovky je `supported` nepravda a `pulse` nevibruje. Ověřuje `src/haptics/haptics.test.ts`.
- **Scénář:** Vypnutý přepínač nevibruje, zapnutý vibruje vzorem události. Ověřuje `src/haptics/haptics.test.ts`.

### R5 Zvukovka

`sounds.html` (+ `src/dev/sounds.ts`) je jen pro vývojový server; Vite buildí `index.html`, takže se do buildu nedostane. Stránka přehraje tlačítkem každý efekt, každou smyčku a každý vibrační vzor, a nabízí přepínače hudby, efektů a důvodů ztlumení. Vibrační tlačítka jsou bez podpory zařízení zakázaná.

- **Scénář:** Stránka se otevře a všechna tlačítka jdou stisknout bez chyby v konzoli. Ověří e2e smoke WP4 (viz tasks.md); do té doby automaticky neověřeno.
- **Scénář:** `npm run build` nevytvoří `dist/sounds.html`. Hlídá ho `release:check` (WP6); do té doby se ověřuje ručním buildem.
