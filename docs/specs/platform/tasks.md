# Platforma – postup

- [x] Kontrakt `src/platform/contract.ts` (WP1)
- [x] Lokální adaptér `local.ts` (WP2)
- [x] Společná část portálů `portal.ts`: podržení gameplay do konce načítání, slučování, zastavení během reklamy, jedna žádost naráz, časový limit (WP2)
- [x] Adaptér CrazyGames SDK v3: lifecycle, reklamy s Basic/Full Launch, ztlumení, postup, `SDK.data` (WP2)
- [x] Adaptér Poki SDK v2: lifecycle, `commercialBreak`, `rewardedBreak`, `measure` (WP2)
- [x] Načtení SDK s rozpočtem 1,8 s a pádem na lokální adaptér `startup.ts`, výběr v `index.ts`, vývojový háček (WP2)
- [x] Unit testy proti náhradám SDK (WP2)
- [ ] Zapojení v `src/main.ts` a shellu, e2e portálových pravidel přes `__gameTestPlatform` (WP4)
- [ ] `release:check` odmítne build s `__gameTestPlatform` (WP6)
- [x] `Platform.language` z portálu (CrazyGames `systemInfo.locale`, Poki `getLanguage()`)
