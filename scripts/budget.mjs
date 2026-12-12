import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const manifest = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf8"));
const visited = new Set();
function bytes(id) {
  if (visited.has(id)) return 0;
  visited.add(id);
  const chunk = manifest[id];
  return gzipSync(readFileSync("dist/" + chunk.file)).length +
    (chunk.imports ?? []).reduce((sum, key) => sum + bytes(key), 0);
}

const initial = bytes("index.html") + Object.keys(manifest)
  .filter(id => id.includes("workbox-window/"))
  .reduce((sum, id) => sum + bytes(id), 0);
console.log("Landing entry + shared + PWA registration JavaScript:", (initial / 1024).toFixed(1), "KiB gzip");
if (initial > 120 * 1024) throw Error("Landing JavaScript exceeds 120 KiB gzip.");
