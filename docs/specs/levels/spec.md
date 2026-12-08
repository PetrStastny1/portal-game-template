# Úrovně a ukázková hra

Obecné nástroje pro úrovně (`tools/levels/`) a ukázková hra (`src/demo/`), na které je šablona předvedená. Typy: `tools/levels/contract.ts` a `src/game/contract.ts`, popis volání: `docs/plan/API.md`, sekce „Nástroje úrovní“ a „Herní vrstva“.

## Požadavky

### R1 Řešič

`solve(puzzle, { maxStates })` (`tools/levels/solve.ts`) projde do šířky celý dosažitelný graf stavů libovolné hry podle `Puzzle<State, Move>`. Vyřešený stav úroveň končí, řešič z něj dál nejde. Vrátí nejkratší řešení a metriky (`solutionLength`, počet nejkratších řešení, počet stavů, podíl stavů bez cesty k cíli, průměrná nabídka tahů na nejkratším řešení), nebo `unsolvable`, nebo `limit`, když stavů je víc než `maxStates`. Úroveň nad limitem se nikdy nehádá.

- **Scénář:** Malý graf se dvěma nejkratšími řešeními a dvěma slepými stavy dá přesné metriky; graf bez cíle vrátí `unsolvable`; limit o stav menší než graf vrátí `limit`; vyřešený start má řešení délky 0. Ověřuje `tools/levels/solve.test.ts`.

### R2 Generátor

`generateLevels` (`tools/levels/generate.ts`) bere kandidáty od hry (`LevelGame.candidate` se seedovanou náhodou), zahodí opakování podle otisku, kandidáty vyřeší, zahodí neřešitelné, nad limitem, vyřešené už na startu a ty, které odmítne volitelné herní pravidlo `accept`, a ke zbylým změří obtížnost (`LevelGame.difficulty`, jinak výchozí váha metrik). Když po `maxCandidates` kandidátech nemá dost úrovní, skončí chybou. Stejný seed dá vždy stejné úrovně.

- **Scénář:** Kandidáti s opakováními, neřešitelnou a hotovou úrovní dají jen čtyři různé řešitelné úrovně; žádost o pět skončí chybou. Ověřuje `tools/levels/campaign.test.ts`.
- **Scénář:** Stejný seed dá stejnou kampaň, jiný jinou. Ověřuje `tools/levels/campaign.test.ts`.

### R3 Řazení s plynulou křivkou a plánem prvků

`orderCampaign` (`tools/levels/campaign.ts`) vybere z vygenerovaných úrovní požadovaný počet a seřadí je. Plán (`ElementPlan`): kampaň začíná `practiceLevels` úrovněmi bez prvků, každý další prvek vstoupí na následující pozici a po něm je `practiceLevels` úrovní bez novějšího prvku (při 20 cvičných úrovních první prvek na pozici 21, druhý na 42). Úroveň na pozici zavedení obsahuje nový prvek a má `introduces`; dřív se prvek nevyskytne. Pozice `n` míří na kvantil obtížnosti `(n − 1) / (počet − 1)`; mezi dvěma zavedeními jdou úrovně od lehčí k těžší a nejsou lehčí než úroveň, která prvek zavedla. Křivka tedy může klesnout jen na pozici zavedení.

- **Scénář:** 120 úrovní ukázkové hry: pozice 1–20 bez prvků, pozice 21 zavádí `gate`, žádný skok mezi sousedy větší než osmina rozsahu obtížnosti (pořadí z generátoru by tuto mez porušilo), obtížnost neklesá kromě pozice 21, všechny otisky jsou různé a kampaň projde ověřením. Ověřuje `tools/levels/campaign.test.ts`.
- **Scénář:** Plán se dvěma prvky zavede první na pozici 3 a druhý na pozici 6, i když nejlehčí úrovně používají nejnovější prvek; bez úrovně s prvkem pro pozici zavedení skončí chybou. Ověřuje `tools/levels/campaign.test.ts`.

### R4 Dodané úrovně a `levels:*`

Hra zaregistruje svou kampaň (`CampaignSettings`: hra, soubor, počet, seed, plán, velikost výběru, limity) v `tools/levels/campaigns.ts`. `npm run levels:generate` vygeneruje, seřadí a zapíše `levels.json` každé kampaně (`DeliveredLevel` podle API.md). `npm run levels:verify` (součást `npm test`) ověří každý soubor podle API.md: počet podle `GameDefinition.levelCount`, čísla od 1 po jedné, uložené řešení vede jen po povolených tazích do cíle a je nejkratší, metriky, prvky a otisk odpovídají, otisky jsou jedinečné, `introduces` je právě u první úrovně s prvkem. Celou kampaň znovu negeneruje. Že je soubor přesně to, co z nastavení zapíše `levels:generate`, ověřuje samostatně `npm run levels:check` (vygeneruje kampaň do paměti, porovná ji se souborem a při rozdílu skončí chybou); spouští se po změně pravidel, generátoru nebo nastavení kampaně, mimo `npm test`.

Registr a nástroje `levels:*` hru neimportují: z `src/<hra>/` berou jen pravidla, nastavení kampaně a data úrovní (`src/<hra>/levels/index.ts` nad `levels.json`, ze kterého čte i `GameDefinition.levelCount`), nikdy `src/<hra>/index.ts` ani vykreslení. Nástroje i `npm test` běží v čistém Node, kde se Three.js, modely a `?url` assety nenačtou. Hlídá to test v `tools/levels/verify.test.ts`.

- **Scénář:** Dodané úrovně ukázkové hry projdou ověřením. Ověřuje `tools/levels/verify.test.ts`.
- **Scénář:** Dodaný `levels.json` odpovídá výstupu generátoru; změněný soubor `levels:check` nahlásí a skončí chybou. Ověřuje `npm run levels:check`.
- **Scénář:** Špatný počet, číslování, duplicita, neplatné nebo nenejkratší řešení, změněné metriky, prvky, otisk, chybějící `introduces` a neřešitelná úroveň se nahlásí. Ověřuje `tools/levels/verify.test.ts`.

### R5 Ukázková hra

Klouzačka na čtvercové desce: kotouč jede, dokud ho nezastaví okraj, zeď, zavřené dveře, cíl nebo tlačítko. Zastavení na tlačítku přepne všechny dveře. Úroveň je vyhraná, když kotouč zastaví v cíli; když se kotouč nemůže pohnout nikam, pokus je prohraný. Prvky: zdi (základ) a `gate` (tlačítko a dveře, zavádí ho plán). Úroveň s `gate` musí dveře potřebovat: se zazděnými dveřmi je neřešitelná nebo delší. Hra dodává 1 úroveň (zavedení `gate`).

Hra kreslí jen do vlastního `<canvas>` ostře podle `pixelRatio`, popis plochy je text `gameArea`. Ovládání: šipky nebo WASD, klik nebo dotyk vedle kotouče (směr podle převažující osy). Tah zadaný během klouzání počká na jeho konec (platí poslední zadaný, klik míří od cílové buňky). Během přehrávání řešení vstup nic nedělá; v pauze a mimo běžící pokus ho hra nebere a klávesy zůstávají stránce (menu šablony). Pohyb je animovaný, při `prefersReducedMotion()` okamžitý. Výhra: 3 hvězdy za nejkratší řešení, 2 do 1,5násobku tahů, jinak 1, skóre je počet tahů (`betterScore: 'lower'`). `playSolution` vrátí úroveň na začátek a přehraje uložené řešení; pauza ho zastaví, `restart`, `startLevel` a `destroy` ho ukončí odmítnutím. `destroy` odstraní plátno, posluchače a smyčku snímků.

- **Scénář:** Pravidla klouzání, tlačítka, dveří a cíle; otisk se nemění otočením ani zrcadlením; kandidáti mají právě požadované prvky. Ověřuje `src/demo/rules.test.ts`.
- **Scénář:** Úroveň 1 jde dohrát klikáním, šipkami i dotykem, kotouč po každém tahu stojí tam, kde říkají pravidla, a v cíli zezelená; `playSolution` úroveň vyhraje. Chromium i WebKit. Ověřuje `e2e/demo.spec.ts`.
- **Scénář:** Plátno 300 × 200 při `pixelRatio` 2 má 600 × 400 pixelů; v pauze klávesy nic nedělají a smyčka snímků stojí; tah zadaný během klouzání proběhne po něm; výhra nahlásí `won` se 3 hvězdami a skóre podle délky řešení; `restart` začne nový pokus; po `destroy` je host prázdný, žádný snímek nečeká a klávesy nic nedělají. Ověřuje `e2e/demo.spec.ts`.
