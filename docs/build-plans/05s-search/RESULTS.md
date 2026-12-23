# Take a Lantern SEO audit

23 December 2026 · [Plan](PLAN.md) · implementation `f15336d` on `202e696`

## Findings and fixes

| Priority | Finding before release | Change |
| --- | --- | --- |
| High | Both catalog grids were empty in the initial HTML. Google’s live mobile test returned HTTP 200 and allowed indexing, but robots.txt blocked all three API calls. Google rendered a retry warning. | Build all six cards from the same public catalog used by the browser. Leave the game and analytics APIs blocked. Let the client replace each grid when it has live data. Exclude retry messages from search snippets while keeping them accessible. |
| High | The host served the same home document at the assigned hostname, /index.html and unknown extensionless paths. No page declared its preferred URL. | Declare an absolute www canonical on each sitemap page and add a 404 document. Only the HTTP test below establishes how the host actually handles missing paths. |
| Medium | The home title repeated the tagline and did not describe the games. None of the three pages had a meta description. The client reset the title after loading. | Give each page a descriptive title and summary. Restore the packaged title when returning from play. Preserve in-game titles. |
| Medium | The Classic game shell was eligible for indexing independently of the menu. | Mark the shell and the error page noindex. Keep both out of the sitemap. |
| Discovery | No explicit site name markup or social preview metadata. The repository had a generic description, no playable URL and no topics. | Add WebSite JSON-LD to the home page and Open Graph metadata to all three pages. Update and verify the public GitHub description, playable URL and 13 topics in Chrome. |

## Evidence before deployment

- The sitemap and robots file returned 200. The sitemap contained only the home page, About and History. Search Console accepted it and reported three discovered pages. Its individual URL inspections did not yet show an indexed page. About and History were discovered. The home page live test said it could be indexed. The performance and indexing overview reports were still processing.
- The hosting origin served the home page at a nonexistent path with status 200. The managed network blocked direct access to www, so testing combined the assigned production hostname with Google's own inspection of www.
- Type checking and all 900 tests passed. Regression checks cover preferred URLs, the sitemap, local resources, anchors, snippets, approved card content, HTML escaping, the site name and noindex pages. The 26 distinct external links on About and History returned no HTTP errors in HEAD checks.
- With no game services available, Chrome showed six cards and two accessible retry controls on the built home page. All six covers loaded. No horizontal overflow at 1681 or 375 CSS pixels. At 375 pixels the About, History and error pages also fit. Local preview and game rules were unchanged.

## Homepage performance before release

| PageSpeed lab run | SEO | Performance | Largest contentful paint | Cumulative layout shift |
| --- | ---: | ---: | ---: | ---: |
| [Mobile](https://pagespeed.web.dev/analysis/https-www-takealantern-com/3wmo3kfjxboykd0djcv9df?form_factor=mobile) | 92 | 83 | 4.3 s | 0.103 |
| [Desktop](https://pagespeed.web.dev/analysis/https-www-takealantern-com/3wmo3kfjxboykd0djcv9df?form_factor=desktop) | 92 | 82 | 0.8 s | 0.350 |

Accessibility and best practices both scored 100 in both runs. The only failed SEO check was the missing description. The mobile report estimated 868 KiB of possible image savings. The build now prioritizes the background image, defers later covers and reserves room for play controls. The original artwork is unchanged. Test responsive variants against the originals for quality and load time before changing them.

## Release checks

Version 6 shipped from the independently reviewed version 5 checkout (0e089ee, 889 tests passed). All 32 HTTP checks against the hosting address matched the build byte for byte, including the three sitemap pages, six home listings, Privacy and verification file. Unknown paths with and without .html returned HTTP 404. The Analytics endpoint returned false for Global Privacy Control.

Search Console showed the home page indexed. Its live test displayed the new title and preferred www URL and said the page was indexable. Google accepted all three URLs into its priority crawl queue. About and History awaited indexing.

| Repeat lab run | SEO | Performance | Largest contentful paint | Cumulative layout shift |
| --- | ---: | ---: | ---: | ---: |
| [Mobile](https://pagespeed.web.dev/analysis/https-www-takealantern-com/oftf19qj9b4bak2xf2557o?form_factor=mobile) | 100 | 94 | 3.0 s | 0 |
| [Desktop](https://pagespeed.web.dev/analysis/https-www-takealantern-com/oftf19qj9b4bak2xf2557o?form_factor=desktop) | 100 | 99 | 0.8 s | 0 |

After 7–14 days review indexing and the selected canonical for each URL. No field performance data was available at audit time.

## Reporting limits

A successful live test establishes crawlability. Indexing, chosen titles, snippets and rankings remain Google's decisions. Do not interpret early empty reports as evidence of zero demand. Analytics is region limited, so the visit totals in Analytics and search clicks in Search Console measure different populations.
