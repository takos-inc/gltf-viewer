import * as THREE from "three";

export interface BuiltinSceneResult {
  name: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export function createSampleScene(kind: "orbital" | "pbr-grid" | "polyhedron"): BuiltinSceneResult {
  const root = new THREE.Group();

  if (kind === "pbr-grid") {
    root.name = "PBR_Material_Array";
    const geo = new THREE.SphereGeometry(0.38, 32, 24);
    for (let m = 0; m < 4; m++) {
      for (let r = 0; r < 4; r++) {
        const metalness = m / 3;
        const roughness = 0.08 + (r / 3) * 0.85;
        const mat = new THREE.MeshStandardMaterial({
          name: `PBR_M${Math.round(metalness * 100)}_R${Math.round(roughness * 100)}`,
          color: new THREE.Color().setHSL(0.55 + m * 0.08, 0.72, 0.56),
          metalness,
          roughness,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = `Sphere_M${m}_R${r}`;
        mesh.position.set((r - 1.5) * 1.05, (m - 1.5) * 1.05 + 1.8, 0);
        root.add(mesh);
      }
    }
    return { name: "PBR Material Array (Sample)", scene: root, animations: [] };
  }

  if (kind === "polyhedron") {
    root.name = "Architectural_Polyhedron";
    const coreMat = new THREE.MeshStandardMaterial({
      name: "Titanium_Faceted",
      color: 0x38bdf8,
      metalness: 0.78,
      roughness: 0.24,
      flatShading: true,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      name: "Emerald_Frame",
      color: 0x34d399,
      metalness: 0.65,
      roughness: 0.3,
    });

    const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), coreMat);
    ico.name = "Faceted_Core";
    ico.position.y = 1.45;
    root.add(ico);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.09, 16, 48), frameMat);
    ring.name = "Equatorial_Ring";
    ring.position.y = 1.45;
    ring.rotation.x = Math.PI / 3;
    root.add(ring);

    const times = [0, 2, 4];
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
    const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0));
    const q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI * 2, 0));
    const track = new THREE.QuaternionKeyframeTrack(
      "Faceted_Core.quaternion",
      times,
      [...q0.toArray(), ...q1.toArray(), ...q2.toArray()],
    );
    const clip = new THREE.AnimationClip("Slow_Spin", 4, [track]);
    return { name: "Architectural Polyhedron (Sample)", scene: root, animations: [clip] };
  }

  // Default: Orbital Core with PBR materials + real keyframe animations
  root.name = "Orbital_Core_Assembly";

  const pedestalMat = new THREE.MeshStandardMaterial({
    name: "Anodized_Slate",
    color: 0x1e293b,
    metalness: 0.6,
    roughness: 0.35,
  });
  const knotMat = new THREE.MeshStandardMaterial({
    name: "Cobalt_Alloy",
    color: 0x38bdf8,
    metalness: 0.85,
    roughness: 0.18,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    name: "Violet_Chrome",
    color: 0xa78bfa,
    metalness: 0.9,
    roughness: 0.15,
  });
  const orbMat = new THREE.MeshStandardMaterial({
    name: "Emerald_Beacon",
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.35,
    metalness: 0.3,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.24, 48), pedestalMat);
  base.name = "Base_Pedestal";
  base.position.y = 0.12;
  root.add(base);

  const corePivot = new THREE.Group();
  corePivot.name = "Core_Pivot";
  corePivot.position.y = 1.65;
  root.add(corePivot);

  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.68, 0.22, 128, 24), knotMat);
  knot.name = "TorusKnot_Core";
  corePivot.add(knot);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.055, 20, 72), ringMat);
  outerRing.name = "Gyro_Ring_Outer";
  outerRing.rotation.x = Math.PI / 2.4;
  corePivot.add(outerRing);

  const satellite = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 18), orbMat);
  satellite.name = "Orbital_Satellite";
  satellite.position.set(1.38, 0, 0);
  outerRing.add(satellite);

  const times = [0, 2, 4, 6];
  const r0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
  const r1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, (Math.PI * 2) / 3, 0.2));
  const r2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, (Math.PI * 4) / 3, -0.2));
  const r3 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI * 2, 0));

  const coreTrack = new THREE.QuaternionKeyframeTrack(
    "TorusKnot_Core.quaternion",
    times,
    [...r0.toArray(), ...r1.toArray(), ...r2.toArray(), ...r3.toArray()],
  );
  const bobTrack = new THREE.VectorKeyframeTrack(
    "Core_Pivot.position",
    [0, 1.5, 3, 4.5, 6],
    [0, 1.65, 0, 0, 1.85, 0, 0, 1.65, 0, 0, 1.52, 0, 0, 1.65, 0],
  );
  const ringTimes = [0, 3, 6];
  const g0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2.4, 0, 0));
  const g1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2.4, 0, Math.PI));
  const g2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2.4, 0, Math.PI * 2));
  const ringTrack = new THREE.QuaternionKeyframeTrack(
    "Gyro_Ring_Outer.quaternion",
    ringTimes,
    [...g0.toArray(), ...g1.toArray(), ...g2.toArray()],
  );

  const clip = new THREE.AnimationClip("Orbital_Idle", 6, [coreTrack, bobTrack, ringTrack]);
  return { name: "Orbital Core (Sample)", scene: root, animations: [clip] };
}
