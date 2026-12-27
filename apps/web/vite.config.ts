import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Writes sw.js with the list of built files. */
function serviceWorker(): Plugin {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url));
  return {
    name: "service-worker",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const hash = createHash("sha256");
      const pages = ["/"];
      for (const file of readdirSync(new URL("./public", import.meta.url)).sort()) {
        hash.update(read(`./public/${file}`));
        pages.push(`/${file}`);
      }
      for (const file of Object.keys(bundle).sort()) {
        const output = bundle[file]!;
        hash.update(output.type === "chunk" ? output.code : output.source);
        if (file !== "index.html") pages.push(`/${file}`);
      }
      const template = read("./serviceWorker.js");
      hash.update(template);
      const source = template
        .toString()
        .replace("__VERSION__", hash.digest("hex").slice(0, 12))
        .replace("/* __FILES__ */", pages.map((page) => JSON.stringify(page)).join(", "));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: "http://localhost:3001", ws: true } },
  },
});
