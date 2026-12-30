# Contributing to the Amble plugins list

The Amble team maintains this list and reviews every entry before it is listed.

## Community plugins

Use the [submission form](https://github.com/AmbleCode/amble-plugins/issues/new?template=submit-plugin.yml).
No pull request is needed. Reviewers follow [REVIEW.md](REVIEW.md). To ask for a plugin instead, use
the [request form](https://github.com/AmbleCode/amble-plugins/issues/new?template=request-plugin.yml).

A community record cannot name Amble as author, use an `AmbleCode` repository or an `@amble` npm
scope, or set `publisher`. CI rejects it.

## Changing the registry

Run `node --test "scripts/*.test.mjs"` and `node scripts/validate.mjs` before you open a pull request.

## Amble's own plugins

- Edit `addons.json`, `sources.json` or `categories.json`, then run `node scripts/build.mjs` and
  commit the regenerated files. `node scripts/build.mjs --check` must pass.
- Edit a plugin's page overview in `overviews/amble/<id>.md` when its features, setup or data access
  change. Write for someone deciding whether to install: what it does, setup and settings, what it
  reads or stores, and its limits. When a release changes the icon or listing screenshots, update the
  `icon` path and `media` URLs in `sources.json`. Listing screenshots live in `assets/amble/<id>/`
  and are 1440x900 PNG captures of the real interface with synthetic demo data; avoid concept art or
  third-party brand marks.
- Run `node scripts/downloads.mjs` to refresh `downloads.json`, or let the Downloads workflow do it.
- A new entry needs a published, checksummed release on
  [AmbleCode/amble-releases](https://github.com/AmbleCode/amble-releases) and an MIT, Apache-2.0,
  BSD or ISC licence.
- Keep listing descriptions short and factual: what the plugin does, what it reads or sends, and its
  requirements. Keep overviews source-backed and avoid installation commands, badges and marketing.

By contributing you agree that your contribution is licensed under the MIT License of this
repository.

Questions: support@lyrestudio.net
