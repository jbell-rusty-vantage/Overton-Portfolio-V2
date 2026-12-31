/* Photographed surfaces, sky and leaves for the detailed tier. Sources and licence:
   assets/travellers-rest/scans/README.md. If any of them fails to arrive the whole set is
   left out, and the painted surfaces stand in as they do on the compact tier. */
import * as THREE from "three";
import type { ResourceOwner } from "./resources";

const SURFACES = ["lawn", "gravel", "brick", "bark", "boards", "plaster", "walnut"] as const;
export type Surface = { map: THREE.Texture; normal: THREE.Texture };
export type Scans = Record<(typeof SURFACES)[number], Surface> & {
  sky: THREE.Texture;
  skyLight: THREE.Texture;
  hedge: THREE.Texture;
  leaves: HTMLImageElement;
};
const folder = "/travellers-rest/scans/";

export async function loadScans(owner: ResourceOwner): Promise<Scans | null> {
  const loader = new THREE.TextureLoader();
  const texture = async (name: string, colour: boolean, repeat = true) => {
    const t = await loader.loadAsync(folder + name + ".webp");
    owner.own(t);
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  try {
    const [surfaces, sky, skyLight, hedge, leaves] = await Promise.all([
      Promise.all(SURFACES.map(async (name) => {
        const [map, normal] = await Promise.all([texture(name, true), texture(name + "-normal", false)]);
        return [name, { map, normal }] as const;
      })),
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
export function scaled(s: Surface, metres: number, unit = 1, turn = 0): Surface {
  const copy = (t: THREE.Texture) => {
    const c = t.clone();
    c.repeat.setScalar(unit / metres);
    c.rotation = turn;
    return c;
  };
  return { map: copy(s.map), normal: copy(s.normal) };
}
