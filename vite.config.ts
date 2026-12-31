import { defineConfig, type Plugin } from "vite";
import { adlSvg } from "./src/adl-mark";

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
        // three.js is shared with the monogram (src/adl-egg.ts), so it sits in a chunk of its own that the case imports
        const shared = chunk?.type === "chunk" ? chunk.imports : [];
        // the text face of the first screen (src/design/fonts.css), so the
        // hero words paint once, in Hanken Grotesk
        const font = files.find((c) => c.type === "asset" && /HankenGrotesk.*\.woff2$/.test(c.fileName));
        let links = "";
        if (font) links += `  <link rel="preload" as="font" type="font/woff2" crossorigin href="${base}${font.fileName}">\n`;
        // a wide screen only: a phone starts the case after the first paint (src/main.ts)
        for (const f of chunk ? [chunk.fileName, ...shared] : [])
          links += `  <link rel="modulepreload" crossorigin media="(min-width: 960px)" href="${base}${f}">\n`;
        return html.replace("</head>", `${links}  </head>`);
      },
    },
  };
}

// The monogram at the top left of the page, fitted to the pixel grid (src/adl-mark.ts)
function adlMark(): Plugin {
  return {
    name: "adl-mark",
    transformIndexHtml: (html) => html.replace("<!--adl-mark-->", adlSvg()),
  };
}

// BASE is the path the site is served from: "/" locally, "/four-site/" on
// GitHub Pages (set by the deploy workflow).
export default defineConfig({
  base: process.env.BASE ?? "/",
  // a stamp per build, added to the clip URLs (src/four-screen.ts)
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
  plugins: [adlMark(), preloadCase()],
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900, // three.js is most of it
    // three.js and the studio light in one chunk named for them; three.js is shared with the monogram (src/adl-egg.ts)
    rollupOptions: { output: { manualChunks: (id) => (/node_modules\/three\/build\/|src\/studio\.ts$/.test(id) ? "three" : undefined) } },
  },
  worker: { format: "es" },
});
