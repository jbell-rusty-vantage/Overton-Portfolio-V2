// Prepare the scanned surfaces for the browser: node scripts/pack-scans.mjs <originals folder>
// Add the word `plants` to redraw only the leaves and the hedge. Sources, licence and what
// to check before running: assets/travellers-rest/scans/README.md
import { mkdir, stat } from "node:fs/promises";
import { chromium } from "@playwright/test";
import os from "node:os";
import sharp from "sharp";
const from = process.argv[2],
  onlyPlants = process.argv[3] === "plants";
sharp.concurrency(2);
if (!from) throw Error("Name the folder that holds the Poly Haven originals.");
const out = "public/travellers-rest/scans/";
await mkdir(out, { recursive: true });
const surfaces = {
  lawn: [
    "leafy_grass",
    (s) =>
      s
        .recomb([
          [0.5, 0.18, 0.02],
          [0.2, 0.72, 0.04],
          [0.06, 0.12, 0.42],
        ])
        .modulate({ saturation: 0.86 }),
  ],
  gravel: ["gravel_floor_02", (s) => s.linear([1.0, 0.93, 0.83], [0, 0, 0])],
  brick: ["red_brick", (s) => s],
  bark: ["bark_brown_02", (s) => s.modulate({ saturation: 0.3, brightness: 1.75 })],
  boards: ["wood_floor_worn", (s) => s.modulate({ saturation: 0.52, brightness: 1.12 })],
  plaster: ["painted_plaster_wall", (s) => s.modulate({ saturation: 0.3, brightness: 1.3 }).linear(0.5, 112)],
  walnut: ["black_walnut_veneer_01", (s) => s.linear(1.35, -52)],
};
if (!onlyPlants) {
  for (const [name, [id, grade]] of Object.entries(surfaces))
    await Promise.all([
      grade(sharp(from + "/" + id + "_diff_2k.jpg").resize(1024))
        .webp({ quality: 80 })
        .toFile(out + name + ".webp"),
      sharp(from + "/" + id + "_nor_gl_2k.jpg")
        .resize(1024)
        .webp({ quality: 82 })
        .toFile(out + name + "-normal.webp"),
    ]);
  const photo = from + "/autumn_park.jpg",
    { width, height } = await sharp(photo).metadata();
  // The photograph's own thicket is grown along its horizon, over a sports field's fences,
  // a house and a mast. Pixel positions belong to the 8192-pixel original.
  const patch = async (
    [x, y, w, h],
    [left, top, wide, tall],
    { flip = false, light = 1, hue = 0, edge = [60, 40] } = {},
  ) => {
    let grown = sharp(photo)
      .extract({ left: x, top: y, width: w, height: h })
      .resize(wide, tall, { fit: "fill" })
      .modulate({ brightness: light, hue });
    if (flip) grown = grown.flop();
    const rgb = await grown.removeAlpha().raw().toBuffer(),
      rgba = Buffer.alloc(wide * tall * 4);
    const ramp = (d, over) => Math.min(1, Math.max(0, d / over));
    for (let j = 0; j < tall; j++)
      for (let i = 0; i < wide; i++) {
        const at = j * wide + i;
        // An uneven upper edge, so that no straight line shows where the growth ends.
        const rough = 16 * Math.sin(i / 23) + 11 * Math.sin(i / 9.1 + 2) + 6 * Math.sin(i / 3.7);
        rgb.copy(rgba, at * 4, at * 3, at * 3 + 3);
        rgba[at * 4 + 3] =
          255 *
          ramp(left === 0 ? wide : i, edge[0]) *
          ramp(left + wide === width ? wide : wide - 1 - i, edge[0]) *
          ramp(j - (edge[1] ? 30 + rough : 0), edge[1] || 60) *
          ramp(tall - 1 - j, 14);
      }
    return { input: rgba, raw: { width: wide, height: tall, channels: 4 }, left, top };
  };
  const thicket = [2960, 1850, 1000, 240];
  const growth = await Promise.all([
    patch([5480, 1380, 480, 710], [6480, 1380, 480, 710], { edge: [70, 0] }),
    patch(thicket, [6050, 1890, 640, 200], { flip: true, light: 0.7, hue: 18 }),
    patch(thicket, [2150, 1845, 1000, 236]),
    patch(thicket, [1330, 1850, 960, 226], { flip: true, light: 0.86, hue: 22 }),
    patch(thicket, [560, 1862, 900, 214], { light: 0.8, hue: 30 }),
    patch(thicket, [0, 1868, 720, 206], { flip: true, light: 0.88, hue: 14 }),
    patch(thicket, [7560, 1868, 632, 206], { light: 0.88, hue: 14 }),
  ]);
  const sky = await sharp(photo).composite(growth).jpeg({ quality: 95 }).toBuffer();
  await sharp(sky)
    .extract({ left: 0, top: 0, width, height: Math.round(height * 0.56) })
    .resize(6144)
    .modulate({ saturation: 0.86 })
    .webp({ quality: 78 })
    .toFile(out + "sky.webp");
  await sharp(sky)
    .resize(512)
    .webp({ quality: 85 })
    .toFile(out + "sky-light.webp");
}

// Leaves cut out of the photographs, set on twigs and drawn into the plant atlas's cells.
const cutout = async (id, keep = () => true) => {
  const { data, info } = await sharp(from + "/" + id + "_diff_1k.png")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const alpha = await sharp(from + "/" + id + "_alpha_1k.png")
    .extractChannel(0)
    .raw()
    .toBuffer();
  const w = info.width,
    h = info.height,
    rgba = Buffer.alloc(w * h * 4),
    seen = new Uint8Array(w * h),
    parts = [];
  for (let i = 0; i < w * h; i++) {
    data.copy(rgba, i * 4, i * info.channels, i * info.channels + 3);
    rgba[i * 4 + 3] = alpha[i];
  }
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || alpha[i] < 128) continue;
    let x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0,
      n = 0;
    const queue = [i],
      mine = [i];
    seen[i] = 1;
    while (queue.length) {
      const p = queue.pop(),
        x = p % w,
        y = (p / w) | 0;
      n++;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (const [q, ok] of [
        [p - 1, x > 0],
        [p + 1, x < w - 1],
        [p - w, y > 0],
        [p + w, y < h - 1],
      ])
        if (ok && !seen[q] && alpha[q] >= 128) {
          seen[q] = 1;
          queue.push(q);
          mine.push(q);
        }
    }
    const part = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n };
    // A neighbour that reaches into this one's box must not come along with it.
    if (keep(part)) parts.push(part);
    else for (const p of mine) rgba[p * 4 + 3] = 0;
  }
  const url =
    "data:image/png;base64," +
    (
      await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
        .png()
        .toBuffer()
    ).toString("base64");
  return { url, parts };
};
const upright = (p) => p.h > p.w * 1.3 && p.h > 120 && p.h < 520 && p.n > 5000 && p.w < 240;
// The small whole tufts stand along the foot of the grass photograph.
const [tree, shrub, grass] = await Promise.all([
  cutout("island_tree_01_leaves"),
  cutout("shrub_04"),
  cutout("grass_medium_01", (p) => p.y > 730 && p.w > 90 && p.n > 2500 && p.w > p.h),
]);
const input = {
  tree: { url: tree.url, parts: tree.parts.filter(upright) },
  shrub: { url: shrub.url, parts: shrub.parts.filter((p) => upright(p) && p.x < 700) },
  grass: { url: grass.url, parts: grass.parts.map((p) => ({ ...p, h: Math.round(p.h * 0.84) })) },
};
console.log(
  "leaves",
  input.tree.parts.length,
  "shrub",
  input.shrub.parts.length,
  "tufts",
  input.grass.parts.length,
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
// This job once drew so much at a time that Windows ran out of memory. It must never
// take the computer down with it: below two gigabytes free, it gives up.
const guard = setInterval(() => {
  if (os.freemem() > 2e9) return;
  console.error("Stopped: less than 2 GB of memory is free. Close something and run this again.");
  void browser.close().finally(() => process.exit(1));
}, 250);
const [atlas, hedge] = await page.evaluate(async (input) => {
  const S = 512,
    c = document.createElement("canvas");
  c.width = c.height = S * 4;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  let seed = 1799;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (const k of Object.values(input)) {
    k.img = new Image();
    k.img.src = k.url;
    await k.img.decode();
  }
  // The painted leaves average a middling grey, and the species colours assume it.
  const level = (x, y, to = 168) => {
    const image = ctx.getImageData(x * S, y * S, S, S),
      d = image.data;
    let sum = 0,
      n = 0;
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3] > 200) {
        sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        n++;
      }
    const k = to / (sum / n);
    for (let i = 0; i < d.length; i += 4)
      for (let j = 0; j < 3; j++) {
        const v = d[i + j] * k;
        d[i + j] = v > 200 ? 200 + (v - 200) * 0.4 : v;
      }
    ctx.putImageData(image, x * S, y * S);
  };
  const cell = (x, y, draw) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x * S + 2, y * S + 2, S - 4, S - 4);
    ctx.clip();
    ctx.translate(x * S, y * S);
    draw();
    ctx.restore();
    ctx.filter = "none";
  };
  // Each leaf is tinted once for each step of light and kept small; drawing it again is
  // then a plain copy. Filtering every one of thousands exhausts the machine.
  const tinted = new Map();
  const sprite = (src, p, tint, light) => {
    const step = Math.max(1, Math.round(light * 6)),
      key = [src.url.length, p.x, p.y, tint, step].join();
    let leaf = tinted.get(key);
    if (!leaf) {
      const h = Math.min(p.h, 200),
        w = Math.max(1, Math.round((h * p.w) / p.h));
      leaf = document.createElement("canvas");
      leaf.width = w;
      leaf.height = h;
      const l = leaf.getContext("2d", { willReadFrequently: true });
      l.filter = tint + " brightness(" + (step / 6).toFixed(3) + ")";
      l.drawImage(src.img, p.x, p.y, p.w, p.h, 0, 0, w, h);
      tinted.set(key, leaf);
    }
    return leaf;
  };
  // Leaves keep the photograph's veins and light but lose its hue: the species and the
  // season colour them in the scene.
  const leaf = (src, x, y, angle, len, light) => {
    const p = src.parts[Math.floor(rand() * src.parts.length)],
      w = ((len * p.w) / p.h) * (0.75 + rand() * 0.35);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.filter = "none";
    ctx.drawImage(sprite(src, p, "saturate(.22)", light), -w / 2, -len, w, len);
    ctx.restore();
  };
  const spray = (src, twigs, perTwig, len, light, reach = 0.45) => {
    for (let layer = 0; layer < 3; layer++)
      for (let i = 0; i < twigs; i++) {
        const a = (i / twigs) * Math.PI * 2 + rand() * 1.2,
          bend = (rand() - 0.5) * 1.1,
          r = S * reach * (0.72 + rand() * 0.28);
        let x = S / 2 + (rand() - 0.5) * S * 0.16,
          y = S / 2 + (rand() - 0.5) * S * 0.16,
          dir = a;
        const depth = 0.55 + layer * 0.24;
        for (let k = 0; k < perTwig; k++) {
          const nx = x + (Math.cos(dir) * r) / perTwig,
            ny = y + (Math.sin(dir) * r) / perTwig;
          ctx.filter = "none";
          ctx.strokeStyle = "rgb(" + [112, 100, 86].map((v) => (v * depth) | 0) + ")";
          ctx.lineWidth = 2.6 * (1 - k / perTwig) + 1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(nx, ny);
          ctx.stroke();
          x = nx;
          y = ny;
          dir += bend / perTwig;
          for (const side of [-1, 1])
            if (rand() < 0.86)
              leaf(
                src,
                x,
                y,
                dir + Math.PI / 2 + side * (0.5 + rand() * 0.7),
                S * len * (0.75 + rand() * 0.5),
                light * depth * (0.82 + rand() * 0.36),
              );
        }
        leaf(src, x, y, dir + Math.PI / 2, S * len, light * depth);
      }
  };
  cell(0, 0, () => spray(input.tree, 9, 8, 0.092, 1.9));
  cell(1, 0, () => spray(input.shrub, 8, 7, 0.1, 1.35));
  cell(2, 0, () => spray(input.tree, 7, 4, 0.19, 1.75, 0.38));
  cell(0, 1, () => spray(input.shrub, 11, 10, 0.055, 1.35));
  cell(1, 1, () => spray(input.tree, 9, 8, 0.08, 2.0));
  const tufts = (count, tall, filter) => {
    for (let i = 0; i < count; i++) {
      const p = input.grass.parts[Math.floor(rand() * input.grass.parts.length)],
        back = i / count;
      const h = S * tall * (1.05 - back * 0.45) * (0.8 + rand() * 0.2),
        w = Math.min(S * 0.86, ((h * p.w) / p.h) * 0.62),
        x = S * (0.5 + (rand() - 0.5) * 0.34);
      ctx.filter = filter(back);
      ctx.save();
      ctx.translate(x, S);
      if (rand() < 0.5) ctx.scale(-1, 1);
      ctx.drawImage(input.grass.img, p.x, p.y, p.w, p.h, -w / 2, -h, w, h);
      ctx.restore();
    }
  };
  // Tall grass: a photographed tuft at the root, single tapering blades above it.
  const blades = (count, tall, tone, seedy) => {
    for (let i = 0; i < count; i++) {
      const front = i / count,
        x0 = S * (0.5 + (rand() - 0.5) * 0.4),
        h = S * tall * (0.45 + rand() * 0.55),
        lean = (rand() - 0.5) * S * 0.75 * (h / S);
      const wide = S * (0.0032 + rand() * 0.0042),
        x1 = x0 + lean * 0.18,
        y1 = S - h * 0.62,
        x2 = x0 + lean,
        y2 = S - h + Math.abs(lean) * 0.22;
      const c = tone(),
        k = 0.5 + front * 0.6,
        g = ctx.createLinearGradient(0, S, 0, S - h);
      g.addColorStop(0, "rgb(" + c.map((v) => (v * k * 0.55) | 0) + ")");
      g.addColorStop(0.5, "rgb(" + c.map((v) => (v * k) | 0) + ")");
      g.addColorStop(1, "rgb(" + c.map((v) => Math.min(255, v * k * 1.25) | 0) + ")");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0 - wide, S);
      ctx.quadraticCurveTo(x1 - wide, y1, x2, y2);
      ctx.quadraticCurveTo(x1 + wide, y1, x0 + wide, S);
      ctx.fill();
      if (seedy && rand() < 0.22)
        for (let n = 0; n < 16; n++) {
          ctx.fillStyle = "rgba(" + [206, 184, 136].map((v) => (v * (0.7 + rand() * 0.4)) | 0) + ",.9)";
          ctx.beginPath();
          ctx.ellipse(
            x2 + (rand() - 0.5) * S * 0.016 - lean * 0.006 * n,
            y2 + n * S * 0.0065,
            1.5,
            4,
            lean / S + (rand() - 0.5),
            0,
            7,
          );
          ctx.fill();
        }
    }
  };
  cell(2, 1, () => {
    tufts(3, 0.42, () => "brightness(1.15) saturate(.9)");
    blades(230, 0.94, () => [96 + rand() * 40, 118 + rand() * 34, 58 + rand() * 24], false);
  });
  cell(3, 1, () => {
    tufts(3, 0.36, () => "sepia(.35) brightness(1.3)");
    blades(
      210,
      0.97,
      () =>
        rand() < 0.55
          ? [176 + rand() * 40, 158 + rand() * 32, 104 + rand() * 30]
          : [120 + rand() * 40, 130 + rand() * 30, 70 + rand() * 24],
      true,
    );
  });
  // Garden plants: photographed foliage in its own green, with flower heads carried over it.
  const green = (src, x, y, a, len, light, tint) => {
    const p = src.parts[Math.floor(rand() * src.parts.length)],
      w = ((len * p.w) / p.h) * 0.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.filter = "none";
    ctx.drawImage(sprite(src, p, tint, light), -w / 2, -len, w, len);
    ctx.restore();
  };
  const plant = ({
    heads,
    colours,
    heart,
    petals,
    size,
    flat = 0.62,
    foliage = 460,
    tint = "hue-rotate(12deg) saturate(1.1)",
  }) => {
    for (let i = 0; i < foliage; i++) {
      const up = Math.pow(rand(), 0.8),
        x = S * (0.5 + (rand() - 0.5) * (0.34 + up * 0.5)),
        y = S * (0.98 - up * 0.6);
      green(
        input.tree,
        x,
        y,
        (x / S - 0.5) * 2.2 + (rand() - 0.5) * 1.5,
        S * (0.05 + rand() * 0.035),
        0.55 + up * 0.5 + rand() * 0.35,
        tint,
      );
    }
    const at = Array.from({ length: heads }, () => ({
      x: S * (0.12 + rand() * 0.76),
      y: S * (0.08 + rand() * 0.46),
      r: S * size * (0.75 + rand() * 0.45),
    })).sort((a, b) => a.y - b.y);
    for (const { x, y } of at) {
      ctx.filter = "none";
      ctx.strokeStyle = "rgb(62,84,40)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x, S * 0.7, S / 2 + (x - S / 2) * 0.5, S * 0.9);
      ctx.stroke();
    }
    for (const { x, y, r } of at) {
      const c = colours[Math.floor(rand() * colours.length)],
        tilt = flat + rand() * 0.25,
        turn = rand() * 7;
      ctx.filter = "none";
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((x / S - 0.5) * 0.8);
      ctx.scale(1, tilt);
      for (const [ring, shade] of [
        [1, 0.7],
        [0.82, 0.88],
        [0.58, 1.06],
      ])
        for (let k = 0; k < petals; k++) {
          const a = turn + ring * 3 + (k / petals) * Math.PI * 2 + (rand() - 0.5) * 0.16,
            l = r * ring * (0.86 + rand() * 0.22),
            v = shade * (0.88 + rand() * 0.2);
          const g = ctx.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l);
          g.addColorStop(0, "rgb(" + c.map((q) => (q * v * 0.62) | 0) + ")");
          g.addColorStop(1, "rgb(" + c.map((q) => Math.min(255, q * v * 1.08) | 0) + ")");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(
            Math.cos(a) * l * 0.55,
            Math.sin(a) * l * 0.55,
            l * 0.48,
            Math.max(1.1, (l * 2.1) / petals),
            a,
            0,
            7,
          );
          ctx.fill();
          if (ring < 1 && !heart) continue;
          if (ring < 0.6 && heart) break;
        }
      if (heart)
        for (let k = 0; k < 26; k++) {
          const a = rand() * 7,
            d = Math.sqrt(rand()) * r * 0.27;
          ctx.fillStyle = "rgb(" + heart.map((q) => (q * (0.6 + rand() * 0.55)) | 0) + ")";
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.05 + 0.5, 0, 7);
          ctx.fill();
        }
      ctx.restore();
    }
  };
  cell(0, 2, () =>
    plant({
      heads: 30,
      colours: [
        [214, 142, 44],
        [188, 92, 34],
        [226, 178, 74],
        [158, 66, 34],
      ],
      heart: null,
      petals: 19,
      size: 0.045,
    }),
  );
  cell(1, 2, () =>
    plant({
      heads: 40,
      colours: [
        [128, 110, 186],
        [150, 132, 200],
        [108, 92, 168],
      ],
      heart: [220, 176, 60],
      petals: 21,
      size: 0.034,
    }),
  );
  cell(2, 2, () =>
    plant({
      heads: 20,
      colours: [
        [240, 234, 226],
        [236, 218, 224],
        [246, 242, 232],
      ],
      heart: [206, 178, 70],
      petals: 7,
      size: 0.042,
    }),
  );
  cell(3, 2, () =>
    plant({
      heads: 0,
      colours: [[0, 0, 0]],
      heart: null,
      petals: 1,
      size: 0.01,
      foliage: 300,
      tint: "hue-rotate(28deg) saturate(.7)",
    }),
  );
  // Sedum: flat heads made of a great many tiny stars.
  cell(3, 2, () => {
    for (let h = 0; h < 11; h++) {
      const x = S * (0.14 + rand() * 0.72),
        y = S * (0.14 + rand() * 0.4),
        r = S * (0.075 + rand() * 0.03);
      ctx.filter = "none";
      ctx.strokeStyle = "rgb(110,124,84)";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(S / 2 + (x - S / 2) * 0.5, S * 0.9);
      ctx.stroke();
      for (let n = 0; n < 240; n++) {
        const a = rand() * 7,
          d = Math.sqrt(rand()),
          k = 0.6 + rand() * 0.5 - Math.sin(a) * d * 0.2;
        ctx.fillStyle = "rgb(" + [176, 92, 108].map((q) => Math.min(255, q * k) | 0) + ")";
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d * r, y + Math.sin(a) * d * r * 0.42, 1.2 + rand() * 1.2, 0, 7);
        ctx.fill();
      }
    }
  });
  cell(0, 3, () => {
    for (let i = 0; i < 30; i++) {
      const a = (rand() - 0.5) * 2.5;
      green(
        input.tree,
        S / 2 + Math.sin(a) * S * 0.08,
        S * 0.97,
        a,
        S * (0.36 + rand() * 0.24),
        0.75 + i / 60,
        "hue-rotate(20deg) saturate(.9)",
      );
    }
  });
  cell(1, 3, () => {
    for (let i = 0; i < 26; i++)
      green(
        rand() < 0.5 ? input.tree : input.shrub,
        S * (0.12 + rand() * 0.76),
        S * (0.14 + rand() * 0.76),
        rand() * 7,
        S * (0.07 + rand() * 0.035),
        0.9 + rand() * 0.5,
        [
          "sepia(.85) saturate(1.8) hue-rotate(-8deg)",
          "sepia(.85) saturate(2.4) hue-rotate(-18deg)",
          "sepia(.85) saturate(2.9) hue-rotate(-28deg)",
          "sepia(.8) saturate(1.4)",
        ][Math.floor(rand() * 4)],
      );
  });
  cell(2, 3, () => {
    for (let i = 0; i < 330; i++) {
      const a = rand() * 7,
        d = Math.sqrt(rand()) * S * 0.44;
      green(
        input.tree,
        S / 2 + Math.cos(a) * d,
        S / 2 + Math.sin(a) * d,
        rand() * 7,
        S * (0.045 + rand() * 0.03),
        0.5 + rand() * 0.6,
        "hue-rotate(15deg)",
      );
    }
  });
  // A tuft narrows to its root instead of being sawn off square at the ground.
  for (const [x, y, to] of [
    [2, 1, 118],
    [3, 1, 150],
  ]) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.filter = "blur(7px)";
    for (const side of [0, 1]) {
      const at = (u) => x * S + (side ? 1 - u : u) * S,
        base = (y + 1) * S;
      ctx.beginPath();
      ctx.moveTo(at(-0.02), base + 9);
      ctx.lineTo(at(-0.02), base - S * 0.42);
      ctx.quadraticCurveTo(at(0.1), base - S * 0.1, at(0.4), base + 9);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    level(x, y, to);
  }
  // A clipped hedge face: small leaves laid in thousands over darkness, seamless.
  const H = 1024,
    wall = document.createElement("canvas");
  wall.width = wall.height = H;
  const w = wall.getContext("2d", { willReadFrequently: true });
  w.fillStyle = "#0c1109";
  w.fillRect(0, 0, H, H);
  const total = 5200;
  for (let i = 0; i < total; i++) {
    const src = input.tree,
      p = src.parts[Math.floor(rand() * src.parts.length)],
      depth = i / total,
      len = 34 + rand() * 24,
      wide = ((len * p.w) / p.h) * 1.05,
      x = rand() * H,
      y = rand() * H,
      a = rand() * 7,
      light = (0.28 + depth * 0.95) * (0.8 + rand() * 0.4);
    for (const dx of [-H, 0, H])
      for (const dy of [-H, 0, H]) {
        if (x + dx < -70 || x + dx > H + 70 || y + dy < -70 || y + dy > H + 70) continue;
        w.save();
        w.translate(x + dx, y + dy);
        w.rotate(a);
        w.drawImage(sprite(src, p, "hue-rotate(14deg) saturate(.95)", light), -wide / 2, -len / 2, wide, len);
        w.restore();
      }
  }
  return [c.toDataURL("image/png"), wall.toDataURL("image/png")];
}, input);
clearInterval(guard);
await browser.close();
await sharp(Buffer.from(hedge.split(",")[1], "base64"))
  .removeAlpha()
  .webp({ quality: 74 })
  .toFile(out + "hedge.webp");
await sharp(Buffer.from(atlas.split(",")[1], "base64"))
  .webp({ quality: 82, alphaQuality: 90 })
  .toFile(out + "leaves.webp");
let total = 0;
for (const n of [
  ...Object.keys(surfaces).flatMap((k) => [k, k + "-normal"]),
  "sky",
  "sky-light",
  "leaves",
  "hedge",
]) {
  const b = (await stat(out + n + ".webp")).size;
  total += b;
  console.log(n.padEnd(16), (b / 1024).toFixed(0) + " KB");
}
console.log("total", (total / 1e6).toFixed(2) + " MB");
