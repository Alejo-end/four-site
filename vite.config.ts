import { defineConfig, type Plugin } from "vite";

// The case's chunk (three.js) is imported by the main script, so on a slow
// link it would only start once that script has run. A modulepreload at the
// end of the head starts it with the model.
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
        const chunk = Object.values(ctx.bundle ?? {}).find((c) => c.type === "chunk" && c.name === "four-device");
        if (!chunk) return html;
        return html.replace("</head>", `  <link rel="modulepreload" crossorigin href="${base}${chunk.fileName}">\n  </head>`);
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
