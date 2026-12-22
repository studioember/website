# Studio Ember website

Studio Ember's static marketing site, built with Eleventy v4 alpha, Tailwind CSS v4, Nunjucks, and vanilla JavaScript. The homepage guides visitors through two questions and a recommendation. `/about/` introduces Nathan Grey. Four former service URLs redirect to the homepage through static HTML for GitHub Pages.

## Development

- `yarn install --frozen-lockfile` installs dependencies.
- `yarn dev` starts Eleventy and Tailwind watchers.
- `yarn build` produces `output/site/` and formats output HTML.
- `yarn test` runs the route, contact, SEO, and analytics checks after a build.

Eleventy clears `output/site/` before each build. Old `pages/` and `posts/` sources remain excluded by `.eleventyignore`; they are not published.

## Content and contact

- `_data/guide.json` defines the six topics. Each choice contains a label, recommendation heading and example in that order. The same file powers the no-JavaScript version.
- `index.njk` renders the guide. `about/index.njk` contains the founder biography. Both use the shared calendar component.
- `_data/site.json` contains site identity and the email address. `_data/routes.json` controls the sitemap and breadcrumbs.
- `_data/landing.json` contains the booking URL. If the event changes, check the Cal.com event description, durations, and Project Overview field identifier (`project`).
- `assets/css/theme/theme.css` defines the palette and responsive layout.

Cal.com loads when the visitor opens scheduling. The two selected labels prefill Project Overview for guided bookings. The direct booking button skips both questions. The fallback link opens Cal.com even if its embed script fails. Only validated public campaign slugs and fixed answer labels are passed along. Personal details are entered in Cal.com.

## Verification

Run `yarn build && yarn test` and `node --check assets/js/booking.js`. Check both pages at phone and desktop widths. Navigate by keyboard, change answers after opening the calendar and check that Project Overview updates. Block the embed to verify the fallback. Use an isolated test event for any completed booking.

GA4 runs only on the production domains. The site retains About topic exposure, email intent, direct booking clicks and confirmed embedded bookings. Questionnaire answers stay out of custom analytics events. The earlier service-page reports in `docs/measurement.md` apply to the retired site.

## Deployment

The GitHub Pages workflow deploys on pushes to `main` or manual dispatch after its build and validation checks. It uploads only `output/site/`. The Pages publishing source must be GitHub Actions, with `studioember.com` retained as the custom domain.
