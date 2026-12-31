// Publish the entrance pictures under content addresses: node scripts/pack-posters.mjs <folder>
// The folder holds south-front.png and cabinet.png. Both are generated images, made to
// match the documented house and the live scene; the entrance labels them interpretive.
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
const from = process.argv[2];
if (!from) throw Error("Name the folder that holds south-front.png and cabinet.png.");
const provenance = (guide) =>
  "Generated with ChatGPT image generation, December 31, 2026, guided by " +
  guide +
  " Interpretive, not a photograph.";
const south = provenance(
  "the Library of Congress photograph LC-DIG-highsm-68574 and a view of the live scene.",
);
const cabinet = provenance("the live scene's family cabinet and the library plate.");
// Phones show an upright piece of the south front with the door in it.
const upright = { left: 830, top: 0, width: 720, height: 941 };
const receipt = {};
for (const [key, file, crop, note] of [
  ["1440", "south-front", null, south],
  ["390", "south-front", upright, south],
  ["cabinet", "cabinet", null, cabinet],
]) {
  let image = sharp(from + "/" + file + ".png");
  if (crop) image = image.extract(crop);
  const bytes = await image.webp({ quality: 86 }).toBuffer();
  const { width, height } = await sharp(bytes).metadata();
  const sha256 = createHash("sha256").update(bytes).digest("hex"),
    url = `/media/${sha256}/entrance.webp`;
  await mkdir(`public/media/${sha256}`, { recursive: true });
  await writeFile("public" + url, bytes);
  receipt[key] = { url, sha256, bytes: bytes.length, width, height, provenance: note };
}
await writeFile("content/library/entrance-delivery.json", JSON.stringify(receipt, null, 2) + "\n");
console.log(receipt);
