# Staffroom

An installable web app (PWA) that brings a teacher's planning, resources, presenting and admin into one place.
It works offline and runs in Chrome or Edge. See [CLAUDE.md](CLAUDE.md) for the full brief.

Live site: https://blueras.github.io/staffroom/

## Development (done in Claude Code on the web)

```bash
npm ci
npm run dev      # local dev server
npm run lint
npm test
npm run build    # production build in dist/
```

GitHub Actions runs lint, tests and a build on every pull request (`ci.yml`) and deploys `main`
to GitHub Pages (`deploy.yml`).
