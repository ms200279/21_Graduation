import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("asset-sha256.json", root), "utf8"));
let failed = 0;
for (const [path, expected] of Object.entries(manifest)) {
  try {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(fileURLToPath(new URL(path, root)))) {
      hash.update(chunk);
    }
    if (hash.digest("hex") !== expected) throw Error("checksum mismatch");
  } catch (error) {
    failed++;
    console.error(path, error.message);
  }
}
console.log(Object.keys(manifest).length + " media files checked; " + failed + " failed.");
if (failed) process.exitCode = 1;
