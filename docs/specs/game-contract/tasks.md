# Herní vrstva – postup

- [x] Kontrakt `src/game/contract.ts` (WP1)
- [x] Výběr hry `src/game/index.ts` a zástupná hra `src/game/placeholder.ts` (WP1)
- [x] Kostra `src/main.ts`: rám, host, `resize` přes ResizeObserver, start úrovně 1 (WP1)
- [x] Smoke e2e v Chromiu a WebKitu: bez chyb v konzoli, plátno v rámu, rozměr podle hostu (WP1)
- [x] Vývojový háček `window.__gameTestControl` nad zástupnou hrou a jeho e2e (WP1)
- [ ] Zapojení skutečných služeb, pauzy (`requestPause`), měření doby úrovně, chybového okna, výsledku, gameplay signálů a `__gameTestControl` v shellu (WP4)
- [ ] Ukázková hra v canvasu místo zástupné hry, `playSolution` (WP5); zástupnou hru pak smazat
- [ ] Natáčení videa přes `playSolution` (WP6)
