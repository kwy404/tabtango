# Contributing

Thanks for helping. tabtango is static files and plain modules, so the loop is short.

```bash
npm install
npm run serve        # the site under http://127.0.0.1:8080/tabtango/
npm test             # unit tests
npm run e2e          # browser test (needs a desktop browser; set BROWSER to its path)
npm run lint
npm run rules        # house rules: no emoji, no en or em dashes, no other product names
```

- Shared logic lives in `src/` with tests in `test/`. Run `npm run core` after changing it; CI checks the copies with `npm run core:check`.
- The landing page is generated: edit `scripts/site/copy.mjs` or `scripts/site/build-site.mjs`, then `npm run site`.
- The extension zip is generated: after editing `extension/`, run `npm run pack:extension` and `npm run site` (the page shows the zip's size and SHA-256).
- Art is generated from code in `scripts/art/`: `npm run art`, then `npm run art:png` for the PNG files.
- Keep both languages complete: every string in `docs/app/js/i18n.js` and `scripts/site/copy.mjs` exists in English and Portuguese, and a test checks it.
- Be honest in copy. If a browser limits something, say so.

Please open an issue before a large change, and keep pull requests focused.
