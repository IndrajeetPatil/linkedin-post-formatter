# Documentation illustrations

## How the app works

The diagram in the README was generated with the image generation tool. Its
labels and flows were checked against the README.

```text
Use case: infographic-diagram. Asset type: documentation diagram for the
LinkedIn Post Formatter. Landscape 3:2, flat canvas warm paper #faf8f4, ink
#201d18, muted ink #5d574c, fine hairlines #e3ded2, sparse teal #14584d only
for the conversion-path arrows in the first band, not broad fills. Large
Fraunces-like serif title and band headings, Hanken-like sans labels, generous
whitespace, flat outline icons in ink #201d18, thin orthogonal arrows. Match a
restrained editorial style of warm-paper technical figures: crisp, calm,
readable, no cards, no enclosing panels. No shadows, gradients, texture, 3D,
emoji, decorative footer, ordinal numbers, or invented values. Title exactly
'How formatting reaches LinkedIn'. Make three horizontal bands separated by
hairlines #e3ded2. First band heading 'Write and convert', summary
'Formatting becomes Unicode text in the browser.' Flow, left to right, with
teal #14584d arrows: 'Tiptap editor' → 'Markdown' → 'Web Worker' →
'md2linkedin.convert()' → 'LinkedIn text'. Use simple accurate outline icons
for editor, document, worker process, code conversion, and text output.
Second band heading 'Python runtime', summary 'The worker loads Pyodide from
jsDelivr.' Flow with muted ink #5d574c arrows: 'jsDelivr' → 'Pyodide
runtime' → 'Web Worker'. Third band heading 'WebAssembly wheels', summary
'Three wheels are bundled with the page.' Flow with muted ink #5d574c
arrows: 'md2linkedin' · 'comrak (Rust)' · 'selectolax (C)' → 'WebAssembly
wheels' → 'Web Worker'. Include small muted note 'Cross-compiled for the
pinned Pyodide release' under the wheel flow. Connect the Web Worker in each
dependency band to the central Web Worker node in the first band with clear
muted ink #5d574c orthogonal connector arrows. Keep flows distinct, labels
spelled exactly as provided, avoid adding unsupported facts. The output must
be a clean infographic with generous breathing room and no ambiguous arrows.
```
