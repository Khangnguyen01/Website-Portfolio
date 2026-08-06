# npkdata.me

Khang Phuc Nguyen's portfolio site, served via GitHub Pages at [npkdata.me](https://npkdata.me).

## Structure

```
index.html, assets/    # built static site (what GitHub Pages actually serves)
source/                # Vite source for the site above
```

## Updating the live site

The repo root is served directly by GitHub Pages (legacy build, branch `main`, path `/`), so it holds the **built** output, not the raw Vite source. To make a change:

```bash
cd source
npm install
npm run dev     # local preview
npm run build   # outputs to source/dist/
```

Then copy `source/dist/*` into the repo root (replacing `index.html` and `assets/`), keeping `CNAME`, and commit both the root output and the `source/` edits together.
