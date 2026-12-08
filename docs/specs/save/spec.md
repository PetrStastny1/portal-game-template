# Úložiště a profil

Nastavení a postup jednoho hráče. Typy: `src/save/contract.ts`, popis volání: `docs/plan/API.md`, sekce „Úložiště a profil“. Implementace: `src/save/index.ts` (`createSave`, výběr úložiště, přenos, změny), `src/save/profile.ts` (čtení, verze, migrace, oprava). Testy: `src/save/save.test.ts` přes `createSave` nad náhradou `localStorage` a portálového úložiště, `src/save/profile.test.ts`.

## Požadavky

### R1 Kde profil leží

Profil je JSON pod klíčem `<gameConfig.id>.profile`. S `portalStore` (`Platform.store`, na CrazyGames `SDK.data`) se ukládá tam a `localStorage` zůstane beze změny, jinak do `localStorage`. `localStorage` se otevírá až uvnitř každého volání, protože už čtení `window.localStorage` může v iframe vyhodit. Portálové úložiště, které nejde přečíst, se nepoužije a profil zůstane v `localStorage`.

- **Scénář:** `with a portal store the profile lives there and localStorage stays untouched`, `a portal store that cannot be read falls back to localStorage`.

### R2 Jednorázový přenos

Když je `portalStore` prázdný a v `localStorage` profil je, zkopíruje se beze změny do portálového úložiště. Portálové úložiště s profilem se z `localStorage` nikdy nepřepíše. Když kopie selže, hra tentokrát běží nad `localStorage` (jeho změny se ukládají tam) a přenos se zopakuje při dalším startu.

- **Scénář:** `a local profile moves to an empty portal store once and stays unchanged in localStorage`, `a move cut short is repeated on the next start, and the game keeps localStorage meanwhile`, `with blocked localStorage an empty portal store starts fresh`.

### R3 Výchozí profil a první spuštění

Výchozí profil: hudba, efekty i vibrace zapnuté, `language` chybí, `results` prázdné, `unlockedLevel: 1`, `coins: 0`, `firstVisit` = `options.today`, `game` = `codec.initial()`. Nový profil se hned zapíše, aby `firstVisit` zůstal dnem úplně prvního startu. `fresh` je `true`, když profil nebyl nalezen, a také když úložiště nejde přečíst (o dřívějším profilu nic nevíme).

- **Scénář:** `a first start gives the default profile, marks it fresh and saves it with the first visit`.

### R4 Verze a migrace

`migrations[n - 1]` převede profil verze n na n + 1; `profileVersion` je vždy `migrations.length + 1`. Starší profil projde všemi dalšími kroky po pořadí. Verze, která chybí nebo není celé číslo od 1, je poškození a profil se opraví jako aktuální. Profil vyšší verze, než build zná, se nečte ani nepřepíše: hráč dostane výchozí profil v paměti, `persistent: false`, `fresh: false`.

- **Scénář:** `there is one migration step for every older profile version`, `an older profile goes through every later step in order, a current one through none` (`profile.test.ts`), `a profile of a newer version is neither read nor overwritten`.

### R5 Poškozená data a blokované úložiště

Neplatný JSON nebo jiný tvar než objekt dá výchozí profil bez `firstVisit` (není to první návštěva), `fresh: false`, a další změna ho přepíše. V platném objektu se neplatné části (nastavení, výsledky, `unlockedLevel`, mince, denní odměna, `firstVisit`) nahradí výchozími a platné zůstanou; `game` jde vždy přes `codec.parse`. Úložiště, které vyhodí při čtení, dá profil v paměti, který nic nezapisuje (`persistent: false`), aby nepřepsal profil, který tam možná je. Selhaný zápis (plné úložiště) nechá změnu v paměti a nastaví `persistent: false`; první další úspěšný zápis ho vrátí na `true`.

- **Scénář:** `corrupted JSON gives the default profile …`, `invalid parts are replaced by defaults while valid parts stay`, `the game part goes through the codec …`, `blocked storage gives a profile in memory that never writes`, `full storage keeps changes in memory …`, `a first start on full storage is not persistent`.

### R6 Výsledky a odemčení

`recordWin` drží nejvíc hvězd a nejlepší skóre podle `betterScore` (`lower`/`higher`) a zvedne `unlockedLevel` nejméně na `level + 1`, nejvýš na `levelCount`. Při čtení je `unlockedLevel` vyšší z uložené hodnoty a úrovně za nejvyšší vyhranou, oříznuté na `levelCount` aktuální hry. Když hra po vydání přidá úrovně, hráč, který vyhrál poslední dřívější úroveň, má další novou odemčenou, přestože uložená hodnota byla oříznutá na dřívější počet.

- **Scénář:** `a win keeps the most stars and the better score …`, `a stored unlocked level above the level count is lowered when read`, `after an update raises the level count, the level after the last won one is unlocked`.

### R7 Mince a denní odměna

`addCoins` přičte i odečte (zůstatek hlídá volající). `dailyOffer(today)`: poslední odměna včera → další den řady `dailyRewardCoins` (po 7. dni zase 1.); dnes nebo v budoucnu (posunuté hodiny) → `claimable: false` se dnem poslední odměny; jinak den 1. „Včera“ počítá kalendářně přes konec měsíce, roku i přestupný den. `claimDaily(today, multiplier)` připíše mince dne krát násobek a vrátí je, podruhé týž den vrátí 0. Okno se v den `firstVisit` neukazuje (shell, WP4).

- **Scénář:** `the daily row offers day 1, then the next day after yesterday, wraps after day 7 and restarts after a gap`, `the daily row counts yesterday across month and year ends`.

### R8 Zápis při každé změně

`updateSettings`, `recordWin`, `addCoins`, `claimDaily` a `setGameData` profil hned zapíšou; další start je přečte.

- **Scénář:** `every change is written at once and read back by the next start`.

### R9 Víc karet

Hra otevřená ve dvou kartách sdílí jedno úložiště. Každá změna se proto aplikuje na profil, jak je právě uložený, ne na kopii karty, a nepřepíše postup, nastavení, mince ani denní odměnu uložené jinou kartou. `profile` karty se obnoví jen změnou, ne průběžně. Výjimky: po selhaném zápisu (`persistent: false`) je základem kopie v paměti, protože v úložišti chybí její poslední změny; když jiná karta s novějším buildem uložila profil vyšší verze, karta přestane zapisovat (`persistent: false`, R4).

- **Scénář:** `a change in one tab keeps what another tab saved meanwhile`, `the daily reward cannot be claimed twice in two tabs`, `a tab stops writing once a newer build in another tab saved the profile`.

### R10 Přihlášení na CrazyGames

Šablona na přihlášení ani odhlášení během relace nereaguje, protože stránku načte znovu CrazyGames: „If you rely on the data module or automatic progress save, our system automatically reloads the game in case of a login.“ a „A log out doesn't trigger the auth listeners, since the entire page is refreshed when the player logs out.“ ([User module, Auth listener](https://docs.crazygames.com/sdk/user/), ověřeno 2026-12-08). Co je v `SDK.data` po novém načtení, řídí SDK ([Data module](https://docs.crazygames.com/sdk/data/)): po přihlášení načte data účtu, a když účet pro hru data nemá, přenese na něj data hosta; po odhlášení vrátí data hosta. Nový start pak čte `SDK.data` jako každý jiný (R1) a profil účtu se z `localStorage` nepřepíše (R2).

- **Scénář:** `a local profile moves to an empty portal store once and stays unchanged in localStorage` (portálové úložiště s profilem se z `localStorage` nepřepíše).
