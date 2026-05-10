import { Group, Mesh } from 'three';

function vectorIsFinite(v) {
  return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

function vectorHasNonZeroScale(v) {
  return Math.abs(v.x) > 1e-6 && Math.abs(v.y) > 1e-6 && Math.abs(v.z) > 1e-6;
}

export default class Ring {
  constructor({ geometry, material, materialFactory, radius, y, count, phase, ringIndex = 0 }) {
    this.group = new Group();
    this.group.position.y = y;
    this.group.rotation.y = phase;
    this.meshCount = 0;

    console.log('[Monolith][Ring] Creating ring', {
      ringIndex,
      radius,
      y,
      count,
      phase,
      groupPosition: this.group.position.toArray(),
      groupScale: this.group.scale.toArray(),
    });

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const meshMaterial = materialFactory ? materialFactory(i) : material;
      const mesh = new Mesh(geometry, meshMaterial);
      mesh.name = `Monolith_R${ringIndex}_M${i}`;
      mesh.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      mesh.lookAt(0, 0, 0);

      const positionValid = vectorIsFinite(mesh.position);
      const scaleValid = vectorIsFinite(mesh.scale) && vectorHasNonZeroScale(mesh.scale);
      if (!positionValid || !scaleValid) {
        console.error('[Monolith][Ring] Invalid mesh transform', {
          name: mesh.name,
          ringIndex,
          meshIndex: i,
          position: mesh.position.toArray(),
          scale: mesh.scale.toArray(),
          positionValid,
          scaleValid,
        });
      }

      this.group.add(mesh);
      this.meshCount++;
      console.log('[Monolith][Ring] Mesh added', {
        name: mesh.name,
        ringIndex,
        meshIndex: i,
        position: mesh.position.toArray(),
        scale: mesh.scale.toArray(),
        parentIsRingGroup: mesh.parent === this.group,
      });
    }

    console.log('[Monolith] Ring created', {
      ringIndex,
      radius,
      y,
      planeCount: count,
      phase,
      childrenCount: this.group.children.length,
    });
    console.log('[Monolith] Meshes added to ring', this.meshCount);
  }
}
