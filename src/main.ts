import "./style.css";
import { type ChainedCommands, Editor, Extension } from "@tiptap/core";
import BoldMark from "@tiptap/extension-bold";
import Heading from "@tiptap/extension-heading";
import ItalicMark from "@tiptap/extension-italic";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import {
  Fragment,
  type Mark,
  type Node as ProseMirrorNode,
  type Schema,
  Slice,
} from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Check,
  Code,
  Copy,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  RemoveFormatting,
  SquareCode,
  Trash2,
} from "lucide";
import { allBySelector, bySelector, requireDataset } from "./dom.ts";
import { drawIcons } from "./masthead.ts";
import { type ConvertRequest, ConvertResponseSchema } from "./protocol.ts";
import sample from "./sample.md?raw";
import { load, save } from "./storage.ts";
import {
  DRAFT_KEY,
  type DraftContent,
  type FormatName,
  FormatNameSchema,
  loadDraft,
  parseBooleanFlag,
  parseHeadingLevel,
} from "./validation.ts";

// LinkedIn's limit for a post. Styled letters are two UTF-16 code units each,
// and counting those rather than code points errs on the side of fitting.
const POST_LIMIT = 3000;

const post = bySelector("#post", HTMLElement);
const count = bySelector("#count", HTMLElement);
const copyButton = bySelector("#copy", HTMLButtonElement);
const copyStatus = bySelector(".copy .tip", HTMLElement);
const notes = bySelector("#notes", HTMLElement);
const errorBanner = bySelector("#error", HTMLElement);
const unstyledNote = bySelector("#unstyled", HTMLElement);
const unstyledWords = bySelector("#unstyled span", HTMLElement);
const monospaceCode = bySelector("#monospace-code", HTMLInputElement);
const preserveLinks = bySelector("#preserve-links", HTMLInputElement);

drawIcons({
  Bold,
  Check,
  Code,
  Copy,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  RemoveFormatting,
  SquareCode,
  Trash2,
});

// ── Editor ──────────────────────────────────────────────────────────────────

// The page has one h1, and the post's headings belong under the "Write" h2,
// so the editor draws heading levels 1 to 3 as h3 to h5. Only what is on
// screen changes: the clipboard and the Markdown still see levels 1 to 3.
const PostHeading = Heading.extend({
  addNodeView:
    () =>
    ({ node }) => {
      const level = parseHeadingLevel(node.attrs["level"]);
      const dom = document.createElement(`h${level + 2}`);
      return { dom, contentDOM: dom };
    },
});

// Bold and italic go to md2linkedin as HTML tags. Markdown's `*` and `**`
// only count when they flank words in particular ways, so overlapping or
// partial styles, such as italic ending where a bold colon begins, serialise
// to delimiters that parse as literal asterisks; tags have no such rules.
const HtmlBold = BoldMark.extend({
  renderMarkdown: (node, h) => `<strong>${h.renderChildren(node)}</strong>`,
});
const HtmlItalic = ItalicMark.extend({
  renderMarkdown: (node, h) => `<em>${h.renderChildren(node)}</em>`,
});

// Turns the selection, or the whole post when nothing is selected, into plain
// paragraphs, as pasted text often brings formatting along.
const clearFormatting = (chain: ChainedCommands) =>
  chain
    .command(
      ({ state, commands }) => state.selection.empty && commands.selectAll(),
    )
    .unsetAllMarks()
    .clearNodes();

const ClearFormatting = Extension.create({
  name: "clearFormatting",
  addKeyboardShortcuts() {
    return { "Mod-\\": () => clearFormatting(this.editor.chain()).run() };
  },
});

// Gmail, X, Facebook, and other sites draw emoji as images with the character
// in `alt`, and copy them that way. The editor keeps no images, so it would
// drop them; paste the characters instead.
const EMOJI = /^\p{RGI_Emoji}+$/v;

function unwrapEmojiImages(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const images = [...doc.images].filter((img) => EMOJI.test(img.alt));
  if (!images.length) return html;
  for (const img of images) img.replaceWith(img.alt);
  return doc.body.innerHTML;
}

// Text copied from LinkedIn, or from this page's own output, spells its styles
// in Unicode Mathematical Alphanumeric letters. md2linkedin restyles only
// plain letters, so such text would ignore the toolbar. Pasting turns those
// letters back into plain ones carrying the matching marks.
const MATH = /[\u{1D400}-\u{1D7FF}]/u;
// The block's 52-letter alphabets, in order, and the marks of those that
// mean something here (the rest, such as script, paste as plain letters).
const LETTERS = [
  "bold",
  "italic",
  "bold italic",
  "",
  "",
  "",
  "",
  "",
  "",
  "bold",
  "italic",
  "bold italic",
  "code",
];
// Its runs of ten digits: bold, double-struck, sans, sans bold, and monospace.
const DIGITS = ["bold", "", "", "bold", "code"];

// Its 58-character Greek alphabets: bold, italic, bold italic, sans bold, and
// sans bold italic. md2linkedin writes italic Greek in the serif italic one.
const GREEK = ["bold", "italic", "bold italic", "bold", "bold italic"];

// The marks a character's style stands for, separated by spaces, or null for
// a character outside the block.
function mathStyle(codePoint: number): string | null {
  if (codePoint < 0x1d400 || codePoint > 0x1d7ff) return null;
  if (codePoint < 0x1d6a4)
    return LETTERS[Math.floor((codePoint - 0x1d400) / 52)] ?? "";
  if (codePoint < 0x1d7ca)
    return GREEK[Math.floor((codePoint - 0x1d6a8) / 58)] ?? "";
  return DIGITS[Math.floor((codePoint - 0x1d7ce) / 10)] ?? "";
}

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

function unstyleText(
  rawText: string,
  baseMarks: readonly Mark[],
  parent: ProseMirrorNode,
  schema: Schema,
) {
  // Graphemes keep an accent with the styled letter before it.
  const chars = Array.from(
    graphemes.segment(rawText),
    ({ segment }) => segment,
  );
  // Each character's styles, or null for one with no styled form, such as a
  // space or punctuation, which joins the styles on both sides when they match.
  const own = chars.map((char) => {
    const codePoint = char.codePointAt(0);
    return codePoint === undefined ? null : mathStyle(codePoint);
  });
  const after: (string | null)[] = [];
  for (let i = own.length - 1, next = null; i >= 0; i--) {
    after[i] = next;
    next = own[i] ?? next;
  }
  let before: string | null = null;
  const styles = own.map((style, i) => {
    if (style === null)
      return before !== null && before === after[i] ? before : "";
    before = style;
    return style;
  });
  const nodes: ProseMirrorNode[] = [];
  let start = 0;
  for (let i = 1; i <= chars.length; i++) {
    if (i < chars.length && styles[i] === styles[start]) continue;
    const text = chars
      .slice(start, i)
      .map((char) => (MATH.test(char) ? char.normalize("NFKC") : char))
      .join("")
      .normalize("NFC");
    let marks = baseMarks;
    const style = styles[start] ?? "";
    for (const name of style.split(" ").filter(Boolean)) {
      const type = schema.marks[name];
      if (type && parent.type.allowsMarkType(type))
        marks = type.create().addToSet(marks);
    }
    nodes.push(schema.text(text, marks));
    start = i;
  }
  return nodes;
}

function unstyleFragment(
  fragment: Fragment,
  parent: ProseMirrorNode,
  schema: Schema,
): Fragment {
  const nodes: ProseMirrorNode[] = [];
  fragment.forEach((node) => {
    const text = node.text;
    if (node.isText && text !== undefined && MATH.test(text)) {
      nodes.push(...unstyleText(text, node.marks, parent, schema));
    } else {
      nodes.push(node.copy(unstyleFragment(node.content, node, schema)));
    }
  });
  return Fragment.from(nodes);
}

function unstylePasted(
  slice: Slice,
  view: { state: { schema: Schema; doc: ProseMirrorNode } },
) {
  const { schema, doc } = view.state;
  return new Slice(
    unstyleFragment(slice.content, doc, schema),
    slice.openStart,
    slice.openEnd,
  );
}

function createEditor(draft: DraftContent): Editor {
  const options = {
    element: bySelector("#editor", HTMLElement),
    extensions: [
      // Only the formatting md2linkedin can express in Unicode is on offer.
      StarterKit.configure({
        blockquote: false,
        bold: false,
        italic: false,
        heading: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false },
      }),
      HtmlBold,
      HtmlItalic,
      PostHeading.configure({ levels: [1, 2, 3] }),
      ClearFormatting,
      Markdown,
      Placeholder.configure({ placeholder: "Write your post…" }),
    ],
    editorProps: {
      attributes: {
        "aria-label": "Post",
        "aria-multiline": "true",
        role: "textbox",
      },
      transformPastedHTML: unwrapEmojiImages,
      transformPasted: unstylePasted,
    },
  };
  try {
    return new Editor({ ...options, ...draft });
  } catch {
    return new Editor({ ...options, content: sample, contentType: "markdown" });
  }
}

const editor = createEditor(loadDraft(sample));

type Format = {
  run: (chain: ChainedCommands) => ChainedCommands;
  active: [string, object?];
};

const formats: Record<FormatName, Format> = {
  bold: { run: (c) => c.toggleBold(), active: ["bold"] },
  italic: { run: (c) => c.toggleItalic(), active: ["italic"] },
  code: { run: (c) => c.toggleCode(), active: ["code"] },
  h1: {
    run: (c) => c.toggleHeading({ level: 1 }),
    active: ["heading", { level: 1 }],
  },
  h2: {
    run: (c) => c.toggleHeading({ level: 2 }),
    active: ["heading", { level: 2 }],
  },
  bullets: { run: (c) => c.toggleBulletList(), active: ["bulletList"] },
  numbers: { run: (c) => c.toggleOrderedList(), active: ["orderedList"] },
  codeBlock: { run: (c) => c.toggleCodeBlock(), active: ["codeBlock"] },
};

const toolbar = bySelector(".toolbar", HTMLElement);
const buttons = allBySelector("button", HTMLButtonElement, toolbar);
const isMac = /Mac|iP(hone|ad)/.test(navigator.userAgent);

const clearButton = bySelector("#clear", HTMLButtonElement);
const clearFormattingButton = bySelector(
  "#clear-formatting",
  HTMLButtonElement,
);

for (const button of [...buttons, clearFormattingButton]) {
  const keys = requireDataset(button, "keys").split("-");
  const shortcut = isMac
    ? keys.map((k) => ({ Mod: "⌘", Alt: "⌥", Shift: "⇧" })[k] ?? k).join("")
    : keys.map((k) => ({ Mod: "Ctrl" })[k] ?? k).join("+");
  button.dataset["tip"] = `${button.ariaLabel} ${shortcut}`;
  button.setAttribute(
    "aria-keyshortcuts",
    keys.map((k) => ({ Mod: isMac ? "Meta" : "Control" })[k] ?? k).join("+"),
  );
  // Clicks keep focus and the selection in the editor; keyboard users still
  // reach the buttons with Tab, and the editor keeps its selection meanwhile.
  button.addEventListener("mousedown", (event) => event.preventDefault());
}

const toolbarButtons = buttons.map((button) => ({
  button,
  format: formats[FormatNameSchema.parse(button.dataset["format"])],
}));

for (const { button, format } of toolbarButtons) {
  button.addEventListener("click", () => {
    format.run(editor.chain().focus()).run();
  });
}

clearFormattingButton.addEventListener("click", () => {
  if (clearFormattingButton.ariaDisabled === "true") return;
  clearFormatting(editor.chain().focus()).run();
});

clearButton.addEventListener("click", () => {
  if (clearButton.ariaDisabled === "true") return;
  editor.chain().focus().setContent("").run();
});

function syncToolbar() {
  clearButton.ariaDisabled = String(editor.isEmpty);
  clearFormattingButton.ariaDisabled = String(editor.isEmpty);
  for (const { button, format } of toolbarButtons) {
    button.ariaPressed = String(editor.isActive(...format.active));
  }
}

// One tab stop for the toolbar where the browser lacks native focusgroup.
if (!("focusGroup" in HTMLElement.prototype)) {
  buttons.forEach((b, i) => (b.tabIndex = i ? -1 : 0));
  toolbar.addEventListener("focusin", ({ target }) => {
    for (const b of buttons) b.tabIndex = b === target ? 0 : -1;
  });
  toolbar.addEventListener("keydown", (event) => {
    const active = document.activeElement;
    if (!(active instanceof HTMLButtonElement)) return;
    const i = buttons.indexOf(active);
    const n = buttons.length;
    const next = {
      ArrowRight: (i + 1) % n,
      ArrowLeft: (i - 1 + n) % n,
      Home: 0,
      End: n - 1,
    }[event.key];
    if (i < 0 || next === undefined) return;
    event.preventDefault();
    buttons[next]?.focus();
  });
}

// ── Conversion ──────────────────────────────────────────────────────────────

// Names at most three of the words with letters Unicode cannot style, such as
// Devanagari or Chinese, which stay plain however they are formatted.
const listFormat = new Intl.ListFormat("en-US");

function describeUnstyled(words: readonly string[]) {
  const quoted = words.slice(0, 3).map((word) => `“${word}”`);
  const more = words.length - quoted.length;
  if (more) quoted.push(`${more} more ${more === 1 ? "word" : "words"}`);
  return `Some letters in ${listFormat.format(quoted)} stay plain: Unicode has no bold, italic, or monospace form of them.`;
}

function showNotes() {
  notes.hidden = errorBanner.hidden && unstyledNote.hidden;
}

const worker = new Worker(new URL("./worker.ts", import.meta.url), {
  type: "module",
});
let latest = 0;
// The settled text of the latest request, or null while it is converting.
let ready: string | null = null;
// The text of the latest request, settled when its reply arrives. A copy made
// while a conversion is pending waits for it, so it never copies stale text.
let result = Promise.withResolvers<string>();

function convert() {
  ready = null;
  const next = Promise.withResolvers<string>();
  // A copy already waiting on the previous request waits for this one instead.
  result.resolve(next.promise);
  // Failures surface through the copy button and the error banner.
  next.promise.catch(() => {});
  result = next;
  const request: ConvertRequest = {
    id: ++latest,
    markdown: editor.getMarkdown(),
    preserveLinks: preserveLinks.checked,
    monospaceCode: monospaceCode.checked,
  };
  worker.postMessage(request);
}

worker.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
  const parsed = ConvertResponseSchema.safeParse(data);
  if (!parsed.success) return;
  const reply = parsed.data;
  // Replies arrive in order; skip any that a newer edit has superseded.
  if (reply.id !== latest) return;
  errorBanner.hidden = !("error" in reply);
  if ("error" in reply) {
    errorBanner.textContent = `The converter failed: ${reply.error}`;
    unstyledNote.hidden = true;
    showNotes();
    result.reject(new Error(reply.error));
    return;
  }
  const { text, unstyled } = reply;
  unstyledNote.hidden = !unstyled.length;
  const description = describeUnstyled(unstyled);
  // The note is a live region; rewriting the same words would repeat it.
  if (unstyled.length && unstyledWords.textContent !== description) {
    unstyledWords.textContent = description;
  }
  showNotes();
  ready = text;
  result.resolve(text);
  post.textContent = text;
  post.classList.toggle("empty", !text);
  copyButton.ariaDisabled = String(!text);
  // The trailing newline the converter ends with is not part of the post.
  const length = text.trimEnd().length;
  const over = length > POST_LIMIT;
  count.classList.toggle("over", over);
  count.textContent = `${length.toLocaleString("en-GB")} / ${POST_LIMIT.toLocaleString("en-GB")}${over ? ", too long for a post" : ""}`;
});

editor.on("transaction", syncToolbar);
editor.on("update", () => {
  save(DRAFT_KEY, JSON.stringify(editor.getJSON()));
  convert();
});
for (const option of [monospaceCode, preserveLinks]) {
  const key = `linkedin-post-formatter:${option.id}`;
  const saved = parseBooleanFlag(load(key));
  if (saved !== null) option.checked = saved;
  option.addEventListener("change", () => {
    save(key, String(option.checked));
    convert();
  });
}
syncToolbar();
convert();

// ── Copy ────────────────────────────────────────────────────────────────────

let resetCopy: ReturnType<typeof setTimeout> | undefined;

async function writeLatest() {
  // Text that is ready is written straight away, inside the click's gesture,
  // which every browser accepts. A clipboard item backed by a promise is kept
  // for a click made while a conversion is pending, since Safari only accepts
  // a later write as the user's gesture in that form.
  if (ready === null && "ClipboardItem" in globalThis) {
    const blob = result.promise.then(
      (value) => new Blob([value], { type: "text/plain" }),
    );
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "text/plain": blob }),
      ]);
      return;
    } catch {
      // Falls through to writing the text once it is ready.
    }
  }
  const text = ready ?? (await result.promise);
  await navigator.clipboard.writeText(text);
}

copyButton.addEventListener("click", async () => {
  if (copyButton.ariaDisabled === "true") return;
  let ok = true;
  try {
    await writeLatest();
  } catch {
    ok = false;
  }
  clearTimeout(resetCopy);
  copyButton.toggleAttribute("data-copied", ok);
  copyButton.toggleAttribute("data-failed", !ok);
  copyStatus.textContent = "";
  requestAnimationFrame(
    () => (copyStatus.textContent = ok ? "Copied" : "Copy failed"),
  );
  resetCopy = setTimeout(() => {
    copyButton.removeAttribute("data-copied");
    copyButton.removeAttribute("data-failed");
    copyStatus.textContent = "";
  }, 2000);
});
