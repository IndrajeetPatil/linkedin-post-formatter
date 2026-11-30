// Runs the md2linkedin Python package in Pyodide, off the main thread so the
// editor stays responsive while CPython downloads and compiles.
import { loadPyodide, version } from "pyodide";
import type { ConvertRequest, ConvertResponse } from "./protocol.ts";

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

self.addEventListener(
  "message",
  async ({ data }: MessageEvent<ConvertRequest>) => {
    let response: ConvertResponse;
    try {
      const { convert, find_unstyled } = await md2linkedin;
      const text: string = convert.callKwargs(data.markdown, {
        preserve_links: data.preserveLinks,
        monospace_code: data.monospaceCode,
      });
      const words = find_unstyled.callKwargs(data.markdown, {
        monospace_code: data.monospaceCode,
      });
      const unstyled: string[] = words.toJs();
      words.destroy();
      response = { id: data.id, text, unstyled };
    } catch (error) {
      response = { id: data.id, error: String(error) };
    }
    self.postMessage(response);
  },
);
