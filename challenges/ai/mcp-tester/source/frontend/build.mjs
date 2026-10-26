import { build } from "esbuild";
import { copyFile, mkdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";

const HERE = import.meta.dirname;
const STATIC = path.resolve(HERE, "../static");
const ICON_DIR = path.join(HERE, "node_modules/lucide-static/icons");
const LOGO = ["src/mcp-logo.svg", "mcp-logo.svg"];

const ICONS = [
  "arrow-right",
  "braces",
  "check",
  "chevron-down",
  "circle-check",
  "copy",
  "eye",
  "eye-off",
  "inbox",
  "list",
  "loader-circle",
  "play",
  "plug",
  "plus",
  "server",
  "terminal",
  "timer",
  "trash-2",
  "triangle-alert",
  "waypoints",
  "x",
];

const FONTS = [
  ["@fontsource/roboto/files/roboto-latin-400-normal.woff2", "roboto-latin-400.woff2"],
  ["@fontsource/roboto/files/roboto-latin-500-normal.woff2", "roboto-latin-500.woff2"],
  ["@fontsource/roboto/files/roboto-latin-700-normal.woff2", "roboto-latin-700.woff2"],
  [
    "@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2",
    "jetbrains-mono-latin-400.woff2",
  ],
];

async function readIcon(name) {
  const raw = await readFile(path.join(ICON_DIR, `${name}.svg`), "utf8");
  return raw
    .replace(/^[\s\S]*?<svg\b[^>]*>/, "")
    .replace(/<\/svg>[\s\S]*$/, "")
    .replace(/\s*\n\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s*\/>/g, "/>")
    .trim();
}

const lucidePlugin = {
  name: "lucide-icons",
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /^virtual:icons$/ }, () => ({
      path: "icons",
      namespace: "lucide",
    }));
    pluginBuild.onLoad({ filter: /.*/, namespace: "lucide" }, async () => {
      const pairs = await Promise.all(ICONS.map(async (n) => [n, await readIcon(n)]));
      const body = pairs
        .map(([n, d]) => `  ${JSON.stringify(n)}: ${JSON.stringify(d)},`)
        .join("\n");
      return {
        contents: `// 由 build.mjs 从 lucide-static 生成 · ISC License\nexport const ICON = {\n${body}\n};\n`,
        loader: "js",
        resolveDir: HERE,
      };
    });
  },
};

const kib = (n) => `${(n / 1024).toFixed(1)} KiB`;

await rm(STATIC, { recursive: true, force: true });
for (const dir of ["js", "css", "fonts", "icons"]) {
  await mkdir(path.join(STATIC, dir), { recursive: true });
}

await build({
  entryPoints: [path.join(HERE, "src/main.js")],
  outfile: path.join(STATIC, "js/app.js"),
  bundle: true,
  format: "esm",
  target: ["es2022"],
  minify: true,
  charset: "utf8",
  legalComments: "eof",
  plugins: [lucidePlugin],
  logLevel: "warning",
});

await copyFile(path.join(HERE, "src/app.css"), path.join(STATIC, "css/app.css"));

for (const [from, to] of FONTS) {
  await copyFile(path.join(HERE, "node_modules", from), path.join(STATIC, "fonts", to));
}

await copyFile(
  path.join(HERE, LOGO[0]),
  path.join(STATIC, "icons", LOGO[1]),
);

const js = await stat(path.join(STATIC, "js/app.js"));
const css = await stat(path.join(STATIC, "css/app.css"));
console.log(`built  static/js/app.js   ${kib(js.size)}`);
console.log(`built  static/css/app.css ${kib(css.size)}`);
console.log(`built  static/fonts/*     ${FONTS.length} files`);
