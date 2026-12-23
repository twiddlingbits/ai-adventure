# Public site analytics

Only the hosted build adds the local loader to the menu, Classic, About and History. The loader requires the production origin and an affirmative same-origin eligibility result. No prompt, analytics on local previews, or external location service. A browser privacy signal, unknown location, missing data or lookup failure skips the tag. This is a conservative US-only estimate for basic audience measurement. IP geography cannot establish individual legal eligibility. VPNs and proxies can affect it.

## Deployment boundary

The [tzCloud Node.js runtime](https://turnzero.ai/cloud/backend-packages/nodejs-runtime/#what-the-router-sets-on-each-request) sets the first X-Forwarded-For entry to the client address as known to its router. Do not enable this endpoint behind a proxy that accepts a client-supplied first entry. The function never logs or returns the address. It returns a non-cacheable boolean. A deployment check should use a known US connection with and without Do Not Track, verify that unknown or non-US requests are skipped and check that the router replaces caller-supplied addresses.

Keep GA4 enhanced measurement off. The site supplies fixed page locations and titles and an empty referrer. Do not enable form, search, history or advertising collection. Check the Analytics stream, privacy notice and home page after release. No player content belongs in telemetry.

## Refresh the data before 2027-03-23 UTC

The compressed file is a US-only extract of [sapics user-country](https://github.com/sapics/ip-location-db) under [PDDL 1.0](https://opendatacommons.org/licenses/pddl/1-0/). The ten-byte UTC date precedes each family's byte-counted list of sorted, inclusive address pairs in network order. The endpoint disables measurement when the snapshot reaches 90 days. Refresh before then and redeploy.

1. Download user-country-ipv4-num.csv and user-country-ipv6-num.csv from the project's [latest release](https://github.com/sapics/ip-location-db/releases/tag/latest) to the repository root, adding .local to both filenames. Verify both files against the matching [SHA-256 checksums](https://github.com/sapics/ip-location-db/releases/tag/checksum).
2. Update the snapshot date and hashes in scripts/shared/prepare-analytics.mjs, the test fixture date and this expiry date. Run node scripts/shared/prepare-analytics.mjs. Only the compressed reference data is needed at runtime.
3. Run npm run check and npm test, then have the release owner review and deploy. Recheck the eligibility endpoint.
