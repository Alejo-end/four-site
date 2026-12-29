import { defineConfig, type Plugin } from "vite";

// The case's chunk (three.js) is imported by the main script, so on a slow
// link it would only start once that script has run. A modulepreload at the
// end of the head starts it with the model, on a wide screen. The text face is preloaded too.
function preloadCase(): Plugin {
  let base = "/";
  return {
    name: "preload-case",
    apply: "build",
    configResolved(c) {
      base = c.base;
    },
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const files = Object.values(ctx.bundle ?? {});
        const chunk = files.find((c) => c.type === "chunk" && c.name === "four-device");
        // the text face of the first screen (src/design/fonts.css), so the
        // hero words paint once, in Hanken Grotesk
        const font = files.find((c) => c.type === "asset" && /HankenGrotesk.*\.woff2$/.test(c.fileName));
        let links = "";
        if (font) links += `  <link rel="preload" as="font" type="font/woff2" crossorigin href="${base}${font.fileName}">\n`;
        // a wide screen only: a phone starts the case after the first paint (src/main.ts)
        if (chunk) links += `  <link rel="modulepreload" crossorigin media="(min-width: 960px)" href="${base}${chunk.fileName}">\n`;
        return html.replace("</head>", `${links}  </head>`);
      },
    },
  };
}

// BASE is the path the site is served from: "/" locally, "/four-site/" on
// GitHub Pages (set by the deploy workflow).
export default defineConfig({
  base: process.env.BASE ?? "/",
  // a stamp per build, added to the clip URLs (src/four-screen.ts)
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
  plugins: [preloadCase()],
  build: { target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 900 }, // three.js is most of it
  worker: { format: "es" },
});
