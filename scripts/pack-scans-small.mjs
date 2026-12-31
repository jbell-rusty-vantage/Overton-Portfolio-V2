// The compact tier's surfaces: node scripts/pack-scans-small.mjs
// Shrinks the delivered files in public/travellers-rest/scans; needs no originals.
import sharp from "sharp";
import { mkdir, stat } from "node:fs/promises";
sharp.concurrency(2);
const from = "public/travellers-rest/scans/", out = from + "small/";
await mkdir(out, { recursive: true });
const sizes = { lawn: 512, gravel: 512, brick: 256, bark: 512, boards: 512, plaster: 256, walnut: 256, hedge: 512, leaves: 1024, sky: 3072, "sky-light": 256 };
let total = 0;
for (const [name, width] of Object.entries(sizes)) {
  await sharp(from + name + ".webp").resize(width).webp({ quality: name === "sky" ? 72 : 74, alphaQuality: 80 }).toFile(out + name + ".webp");
  const { size } = await stat(out + name + ".webp");
  total += size;
  console.log(name.padEnd(10), (size / 1024).toFixed(0) + " KB");
}
console.log("total", (total / 1e6).toFixed(2) + " MB");
