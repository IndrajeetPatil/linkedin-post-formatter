// Runs the md2linkedin Python package in Pyodide, off the main thread so the
// editor stays responsive while CPython downloads and compiles.
import { loadPyodide, version } from "pyodide";
import { z } from "zod/mini";
import {
  ConvertRequestSchema,
  type ConvertResponse,
  UnstyledWordsSchema,
} from "./protocol.ts";

// The wheels scripts/build-wheels.sh cross-compiled for this Pyodide release.
const wheels = Object.values(
  import.meta.glob<string>("./wheels/*.whl", {
    query: "?url",
    import: "default",
    eager: true,
  }),
);

const md2linkedin = (async () => {
  const pyodide = await loadPyodide({
    indexURL: `https://cdn.jsdelivr.net/pyodide/v${version}/full/`,
  });
  await pyodide.loadPackage(
    wheels.map((url) => new URL(url, location.href).href),
  );
  return pyodide.pyimport("md2linkedin");
})();

self.addEventListener("message", async ({ data }: MessageEvent<unknown>) => {
  const parsed = ConvertRequestSchema.safeParse(data);
  if (!parsed.success) return;
  const request = parsed.data;
  let response: ConvertResponse;
  try {
    const { convert, find_unstyled } = await md2linkedin;
    const text = z.string().parse(
      convert.callKwargs(request.markdown, {
        preserve_links: request.preserveLinks,
        monospace_code: request.monospaceCode,
      }),
    );
    const words = find_unstyled.callKwargs(request.markdown, {
      monospace_code: request.monospaceCode,
    });
    let unstyled: readonly string[];
    try {
      unstyled = UnstyledWordsSchema.parse(words.toJs());
    } finally {
      words.destroy();
    }
    response = { id: request.id, text, unstyled };
  } catch (error) {
    response = { id: request.id, error: String(error) };
  }
  self.postMessage(response);
});
