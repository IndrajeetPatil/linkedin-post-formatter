# hextools

This folder contains the script that renders the hex sticker logo.

## Generating the logo

The sticker artwork is `data.svg`, an original vector drawing in the app's
palette: a plain draft card behind the formatted post it becomes, with a
heading between teal rules, a slanted italic line, and a bulleted list.
`sticker.py` is a self-contained
[uv script](https://docs.astral.sh/uv/guides/scripts/): its dependencies are
declared inline, and it downloads the Rubik (title) and Aller (URL) fonts on
first run. Regenerate the logo from the repository root with:

```bash
./hextools/sticker.py
```

The logo is written to `docs/images/logo.png`.
