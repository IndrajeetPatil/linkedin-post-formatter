# LinkedIn Post Formatter <img src="docs/images/logo.png" align="right" width="240" alt="linkedin-post-formatter hex sticker" />

A static web page for formatting LinkedIn posts. Write with bold, italics,
headings, lists, and code in a rich-text editor, and copy a version that spells
that formatting in Unicode characters, which LinkedIn keeps when you paste.

The conversion is the [md2linkedin](https://github.com/IndrajeetPatil/md2linkedin)
Python package itself, running in the browser on
[Pyodide](https://pyodide.org/en/stable/). There is no server: the text never leaves the
reader's device.

**Use it at <https://www.indrapatil.com/linkedin-post-formatter/>.**

![Writing a post with headings, bold, italics, inline code, lists, a code block, and pasted emoji, then switching options and the dark theme and copying the LinkedIn text](docs/images/demo.gif)

## How it works

![Diagram showing how the Tiptap editor, Web Worker, Pyodide runtime, and WebAssembly wheels produce LinkedIn text](docs/images/how-it-works.webp)

- [Tiptap](https://tiptap.dev/) and its Markdown extension turn the formatted
  text into Markdown. Bold and italic are written as `<strong>` and `<em>`
  tags, since Markdown's `*` and `**` cannot express every overlap of the two.
  Text pasted with Unicode styles, such as a LinkedIn post, becomes plain
  letters with the matching formatting, Greek included, so the toolbar can
  change it.

- A Web Worker loads Pyodide from jsDelivr and installs three wheels served
  with the page: `md2linkedin`, and its native dependencies `comrak` (Rust)
  and `selectolax` (C). Pyodide does not ship the last two, so
  `scripts/build-wheels.sh` cross-compiles them to WebAssembly for the Pyodide
  release pinned in `package.json`.

- The worker calls `md2linkedin.convert()` on every edit and returns the
  text, along with the styled words `md2linkedin.find_unstyled()` finds with
  letters Unicode has no bold, italic, or monospace form of, such as
  Devanagari, Chinese, Japanese, or Korean. A note under the post names them
  and links to the scripts that can be styled.

- `privacy/index.html` is a second page, the privacy notice, linked from the
  masthead.

## Development

Needs Node.js 26 with [Vite+](https://viteplus.dev/) (`vp`),
[uv](https://docs.astral.sh/uv/), and [rustup](https://rustup.rs/).

```sh
vp install        # JavaScript dependencies
vp run wheels     # Cross-compile the Python wheels into src/wheels/ (a few minutes)
vp dev            # Development server
vp check          # Format, lint, and type-check
vp run test       # Unit tests with coverage
vp run qa         # Check formatting, linting, CSS, types, and unit tests
prek install      # Git hooks from prek.toml (run all: prek run --all-files)
vp run e2e        # End-to-end tests in Chromium, Firefox, and WebKit
vp run lighthouse # Build, then Lighthouse CI on the app (needs the wheels and Chrome)
```

`vp run stylelint` lints `src/style.css` with the
[Project Wallace Stylelint plugin](https://github.com/projectwallace/stylelint-plugin),
and `vp run check` and the `stylelint` Git hook run it. `stylelint.config.mjs`
enables every rule in the plugin's `recommended` preset as an error, with each
size, count, uniqueness, and complexity threshold set to the value the
stylesheet measures today. A failure means the stylesheet grew past its
budget: reduce the CSS rather than raising a threshold, and when a change
legitimately moves a number, lower or raise it to the new measurement in the
same commit.

`vp run lighthouse` serves the build under the `/linkedin-post-formatter/`
base path that GitHub Pages uses and audits the main page five times with
Lighthouse's mobile throttling. The dedicated `Lighthouse` workflow runs on
every pull request and on manual dispatch, and fails on the median of the
five runs:

| Gate                                                     | Threshold |
| -------------------------------------------------------- | --------- |
| Performance                                              | ≥ 85      |
| Accessibility, best practices, SEO, and agentic browsing | 100       |
| Largest Contentful Paint                                 | ≤ 4 s     |
| Cumulative Layout Shift                                  | ≤ 0.1     |
| Total Blocking Time                                      | ≤ 200 ms  |

The thresholds live in `.lighthouserc.json`. When a score falls short, fix the
page, not the threshold. Reports are written to `.lighthouseci/` and uploaded
as a CI artefact for 14 days, including after failures. Native Lighthouse CI
assertion output shows the actual values, limits, and individual samples; CI
colours passing values green and failing values red. No GitHub status token
is needed. Privacy pages are excluded.

Validation workflows cache dependencies, the exact Node/Vite+ toolchain,
and the Pyodide wheels. Lighthouse measurements always run afresh
(`run.cache: false` in `vite.config.ts`).

The versions of the Python packages live in `wheels/requirements.txt`.

`scripts/record-demo.mjs` re-records the demo above (it needs `ffmpeg`),
`vp run social-card` re-renders the link-preview image
(`public/social-card.png`), and `hextools/` regenerates the hex sticker.

## Deployment

`.github/workflows/pages.yml` builds the wheels and the site on every push to
`main` and deploys it to GitHub Pages.

## Licence

MIT
