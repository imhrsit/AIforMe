import type { ThemeRegistration } from "shiki";

/**
 * Code highlighting inside the palette: ink and graphite only, with weight
 * and italics doing the work colour usually does. Colours are CSS variables,
 * so code follows the paper and night editions with no second theme.
 */
export const datasheetTheme: ThemeRegistration = {
  name: "datasheet",
  type: "light",
  fg: "var(--fg)",
  bg: "transparent",
  colors: {
    "editor.foreground": "var(--fg)",
    "editor.background": "transparent",
  },
  tokenColors: [
    { settings: { foreground: "var(--fg)" } },
    {
      scope: ["comment", "punctuation.definition.comment", "string.comment"],
      settings: { foreground: "var(--muted)", fontStyle: "italic" },
    },
    {
      scope: [
        "keyword",
        "keyword.control",
        "keyword.operator.new",
        "keyword.operator.expression",
        "storage",
        "storage.type",
        "storage.modifier",
        "variable.language",
        "constant.language",
      ],
      settings: { foreground: "var(--fg)", fontStyle: "bold" },
    },
    {
      scope: ["punctuation", "meta.brace", "keyword.operator", "meta.tag.sgml"],
      settings: { foreground: "var(--muted)" },
    },
    {
      scope: ["string", "string.quoted", "string.template", "constant.other.symbol"],
      settings: { foreground: "var(--fg)", fontStyle: "italic" },
    },
    {
      scope: ["markup.deleted", "markup.inserted", "markup.changed"],
      settings: { foreground: "var(--fg)", fontStyle: "bold" },
    },
  ],
};

/** Languages loaded for model outputs. Anything else falls back to plain text. */
export const SHIKI_LANGS = [
  "typescript",
  "tsx",
  "javascript",
  "jsx",
  "json",
  "python",
  "bash",
  "shellscript",
  "sql",
  "html",
  "css",
  "go",
  "rust",
  "java",
  "kotlin",
  "swift",
  "c",
  "cpp",
  "csharp",
  "php",
  "ruby",
  "yaml",
  "toml",
  "diff",
  "markdown",
] as const;
