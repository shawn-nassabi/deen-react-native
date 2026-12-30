/**
 * Minimal type declarations for `showdown` (the package ships no types).
 * Covers only the API this app uses: `new showdown.Converter(options).makeHtml(md)`.
 */
declare module "showdown" {
  export interface ConverterOptions {
    tables?: boolean;
    simpleLineBreaks?: boolean;
    strikethrough?: boolean;
    tasklists?: boolean;
    openLinksInNewWindow?: boolean;
    [option: string]: unknown;
  }

  export class Converter {
    constructor(options?: ConverterOptions);
    makeHtml(text: string): string;
    setOption(key: string, value: unknown): void;
    setFlavor(name: string): void;
  }

  const showdown: { Converter: typeof Converter };
  export default showdown;
}
