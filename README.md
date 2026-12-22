# The History and Art of Self-Development and Psychology

A zero-dependency static reading room on self-development and psychology. History is the ideas and the people. Art is what actually works.

The site is vanilla HTML, CSS, and JavaScript. `scripts/build.js` reads the research wiki under `research/wiki/` and writes `_site/` for GitHub Pages.

## Live site

[https://acolyer13.github.io/history-and-art-of-self-development/](https://acolyer13.github.io/history-and-art-of-self-development/)

## Build locally

```bash
node scripts/build.js
node scripts/check-links.js
```

Serve `_site/` with any static file server:

```bash
python3 -m http.server --directory _site 4173
```

Then open `http://127.0.0.1:4173/`. Hash routes such as `#/history`, `#/art`, and `#/sources/atomic-habits` work under the GitHub Pages project path without rewrite rules.

## GitHub Pages

`.github/workflows/pages.yml` builds on every pull request and on pushes to `main`. Pull request runs compile and verify the site only. Deploy runs after merge to `main`.

A new repository may not have Pages enabled yet, and the default workflow token cannot create a Pages site. Deploy steps are allowed to fail for that reason without blocking the pull-request build. After Pages is enabled with GitHub Actions as the source, a push to `main` publishes the site.

If the Actions deploy cannot run, `publish-gh-pages.yml` can be dispatched by hand to push the built `_site/` to a `gh-pages` branch.

## What the archive holds

- History: self-cultivation, scientific psychology, psychotherapy, and popular self-help
- Art: habits, therapy, attention, self-belief, and claims that do not hold
- Three self-development books kept for this site: *Atomic Habits*, *The Courage to Create*, and *The Evolving Self*

Claims on the art side carry an evidence grade. Popular lore is labeled as lore.
