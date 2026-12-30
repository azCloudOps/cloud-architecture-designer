# Contributing

Thank you for helping keep the designer accurate. The most valuable contributions are **corrections with a primary source** and **new use cases**.

## Report something

- [Correct a service](https://github.com/azCloudOps/cloud-architecture-designer/issues/new?template=correction.yml): include a link to the provider's documentation, release notes or retirement notice.
- [Suggest a use case](https://github.com/azCloudOps/cloud-architecture-designer/issues/new?template=use-case.yml)
- [Feedback or idea](https://github.com/azCloudOps/cloud-architecture-designer/issues/new?template=feedback.yml)

## Change the data or code

1. Fork the repository and create a branch.
2. Edit `data/catalog.json` (services, use cases, retirements) or `src/designer.js` (rules and exports).
3. Run `npm run check`. Tests check that every capability has a service on every platform, that no retired service is recommended, and that generated text contains no em dashes.
4. Add a line under Unreleased in `CHANGELOG.md` and open a pull request with your source links.

### Data rules

- Use the provider's current product name. Mark it `"verify": true` if it changed in the last year or is in preview.
- When a service is retired or closed to new customers, add it to `retirements` with the date, the replacement and a primary source, and make sure no capability recommends it.
- Plain English, short sentences, no em dashes.

## Releasing (maintainer)

1. Work through the quarterly review issue.
2. Update `dataVersion` and `lastReviewed` in `data/catalog.json`.
3. Bump `version` in `package.json` and `TOOL_VERSION` in `src/designer.js` together (the build fails if they differ).
4. Move the Unreleased notes in `CHANGELOG.md` under the new version and date.
5. Merge to `main` (GitHub Pages deploys automatically), then tag: `git tag v1.0.1 && git push origin v1.0.1`. The release workflow publishes the GitHub release with the standalone HTML file.
