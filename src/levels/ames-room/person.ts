import { CapsuleGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry, BoxGeometry } from "three";

/** A simple standing figure, feet at the origin, `h` tall, facing +z. Rigid: never warped. */
export function makePerson(h: number, shirt: string): Group {
  const g = new Group();
  const skin = new MeshLambertMaterial({ color: "#e8b48f" });
  const cloth = new MeshLambertMaterial({ color: shirt });
  const trousers = new MeshLambertMaterial({ color: "#2b2f3a" });
  const legH = h * 0.46;
  const legGeo = new BoxGeometry(h * 0.075, legH, h * 0.08);
  for (const s of [-1, 1]) {
    const leg = new Mesh(legGeo, trousers);
    leg.position.set(s * h * 0.05, legH / 2, 0);
    g.add(leg);
  }
  const torsoH = h * 0.3;
  const torso = new Mesh(new CapsuleGeometry(h * 0.09, torsoH - h * 0.18, 4, 12), cloth);
  torso.position.y = legH + torsoH / 2;
  g.add(torso);
  const armGeo = new CapsuleGeometry(h * 0.03, h * 0.26, 4, 8);
  for (const s of [-1, 1]) {
    const arm = new Mesh(armGeo, cloth);
    arm.position.set(s * h * 0.12, legH + torsoH * 0.45, 0);
    arm.rotation.z = s * 0.08;
    g.add(arm);
  }
  const head = new Mesh(new SphereGeometry(h * 0.085, 20, 14), skin);
  head.position.y = legH + torsoH + h * 0.11;
  g.add(head);
  const hair = new Mesh(new SphereGeometry(h * 0.088, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.2), new MeshLambertMaterial({ color: "#3a2a22" }));
  hair.position.copy(head.position);
  hair.position.y += h * 0.005;
  g.add(hair);
  return g;
}

export function disposeGroup(g: Group): void {
  g.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    const mat = m.material as MeshLambertMaterial | MeshLambertMaterial[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
}
