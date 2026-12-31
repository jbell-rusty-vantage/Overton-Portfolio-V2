/* Photographed surfaces, sky and leaves. The compact tier takes a small set without
   relief, unless the phone or its connection is weak. Sources and licence:
   assets/travellers-rest/scans/README.md. If any of them fails to arrive the whole set is
   left out, and the painted surfaces stand in. */
import * as THREE from "three";
import type { Tier } from "./kit";
import type { ResourceOwner } from "./resources";

const SURFACES = ["lawn", "gravel", "brick", "bark", "boards", "plaster", "walnut"] as const;
export type Surface = { map: THREE.Texture; normal: THREE.Texture | null };
export type Scans = Record<(typeof SURFACES)[number], Surface> & {
  sky: THREE.Texture;
  skyLight: THREE.Texture;
  hedge: THREE.Texture;
  leaves: HTMLImageElement;
};
/** Whether a phone should be asked to carry photographs: enough memory, a texture limit
    that is not from another decade, and a visitor who is not saving data. Browsers that
    do not say are taken to be able. `?surfaces=painted` shows the fallback. */
export function canCarryScans(renderer: THREE.WebGLRenderer) {
  if (new URLSearchParams(location.search).get("surfaces") === "painted") return false;
  const { deviceMemory, connection } = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  if (deviceMemory !== undefined && deviceMemory < 4) return false;
  if (connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? "")) return false;
  return renderer.capabilities.maxTextureSize >= 4096;
}

export async function loadScans(owner: ResourceOwner, tier: Tier): Promise<Scans | null> {
  const small = tier === "low";
  const folder = "/travellers-rest/scans/" + (small ? "small/" : "");
  const loader = new THREE.TextureLoader();
  const texture = async (name: string, colour: boolean, repeat = true) => {
    const t = await loader.loadAsync(folder + name + ".webp");
    owner.own(t);
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = small ? 4 : 8;
    return t;
  };
  try {
    const [surfaces, sky, skyLight, hedge, leaves] = await Promise.all([
      Promise.all(
        SURFACES.map(async (name) => {
          const [map, normal] = await Promise.all([texture(name, true), small ? null : texture(name + "-normal", false)]);
          return [name, { map, normal }] as const;
        }),
      ),
      texture("sky", true, false),
      texture("sky-light", true, false),
      texture("hedge", true),
      new THREE.ImageLoader().loadAsync(folder + "leaves.webp"),
    ]);
    sky.wrapS = THREE.RepeatWrapping;
    skyLight.mapping = THREE.EquirectangularReflectionMapping;
    return { ...(Object.fromEntries(surfaces) as Record<(typeof SURFACES)[number], Surface>), sky, skyLight, hedge, leaves };
  } catch (error) {
    console.warn("Photographed surfaces unavailable; using the painted ones", error);
    return null;
  }
}
/** The same photograph at another scale: `metres` it covers over `unit` metres per UV. */
export function scaled(s: Surface, metres: number, unit = 1): Surface {
  const copy = (t: THREE.Texture) => {
    const c = t.clone();
    c.repeat.setScalar(unit / metres);
    return c;
  };
  return { map: copy(s.map), normal: s.normal && copy(s.normal) };
}
