# Úložiště a profil – postup

- [x] Kontrakt `src/save/contract.ts` (WP1)
- [x] Čtení profilu: verze, migrace po krocích, oprava neplatných částí, profil novější verze (WP2)
- [x] Výběr úložiště a jednorázový přenos z `localStorage` do `SDK.data` s opakováním (WP2)
- [x] `createSave`: zápis při každé změně, `persistent`, `fresh`, výsledky a odemčení, mince, denní odměna (WP2)
- [x] Unit testy přes `createSave` nad náhradou `localStorage` a portálového úložiště (WP2)
- [ ] Zapojení v `src/main.ts` (`portalStore` z `Platform.store`, `betterScore`, `levelCount`, `today` včetně `__gameTestToday`), herní služba `storage`, okno denní odměny (WP4)
- [x] Odemčení po přidání úrovní, změny nad aktuálně uloženým profilem (víc karet), přihlášení na CrazyGames ověřené v dokumentaci (opravy po kontrole celku)
