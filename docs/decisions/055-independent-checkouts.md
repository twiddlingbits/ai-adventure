# 055 · Independent checkouts

An engine developer should be able to build an example without obtaining any published story. Maintainers also want to run the full suite against edits in their catalog checkout.

This revises the regression setup in [054](054-author-distribution.md). Keep the engine, catalog and website in independent repositories. Local development uses the sibling `universal-adventure-catalog` folder when present. Set `AI_ADVENTURE_CATALOG` to use another checkout. A missing default checkout leaves just the local games. A broken checkout or missing explicitly configured path is an error.

Use `npm test` in the standalone checkout and `npm run test:all` with the catalog. Record both revisions for reproducible full runs. The engine never fetches games or writes into a developer's catalog. Website releases continue to lock an approved catalog revision and a tested toolkit version. The author package includes neither repository.
