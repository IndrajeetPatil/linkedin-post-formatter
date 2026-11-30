// Messages between the page and the converter worker.

export interface ConvertRequest {
  id: number;
  markdown: string;
  preserveLinks: boolean;
  monospaceCode: boolean;
}

export type ConvertResponse =
  // `unstyled` lists the styled words with letters Unicode cannot style.
  | { id: number; text: string; unstyled: string[] }
  | { id: number; error: string };
