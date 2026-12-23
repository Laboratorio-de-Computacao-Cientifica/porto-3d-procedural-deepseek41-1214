import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Funde malhas estáticas de um grupo por material, reduzindo drasticamente
 * o número de draw calls. Objetos marcados com `userData.noMerge = true`
 * (e seus descendentes) são preservados para animação.
 */
export function mergeStaticGroup(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const buckets = new Map<
    THREE.Material,
    { geometries: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();
  const toRemove: THREE.Mesh[] = [];

  const visit = (obj: THREE.Object3D, blocked: boolean): void => {
    const skip = blocked || obj.userData.noMerge === true;
    if (obj !== root && (obj as THREE.Mesh).isMesh && !skip) {
      const mesh = obj as THREE.Mesh;
      const material = mesh.material;
      if (!Array.isArray(material) && material && !(mesh as THREE.InstancedMesh).isInstancedMesh) {
        const geometry = mesh.geometry.clone();
        const matrix = new THREE.Matrix4().multiplyMatrices(inverseRoot, mesh.matrixWorld);
        geometry.applyMatrix4(matrix);
        if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
        const bucket = buckets.get(material) ?? {
          geometries: [],
          castShadow: false,
          receiveShadow: false,
        };
        bucket.geometries.push(geometry);
        bucket.castShadow = bucket.castShadow || mesh.castShadow;
        bucket.receiveShadow = bucket.receiveShadow || mesh.receiveShadow;
        buckets.set(material, bucket);
        toRemove.push(mesh);
      }
    }
    for (const child of obj.children) visit(child, skip);
  };

  visit(root, false);

  for (const mesh of toRemove) mesh.parent?.remove(mesh);

  let mergedCount = 0;
  for (const [material, bucket] of buckets) {
    if (bucket.geometries.length === 0) continue;

    const attrNames = new Set<string>(Object.keys(bucket.geometries[0]!.attributes));
    for (const g of bucket.geometries) {
      for (const name of [...attrNames]) {
        if (!g.getAttribute(name)) attrNames.delete(name);
      }
    }
    const allIndexed = bucket.geometries.every((g) => g.index !== null);
    const allNonIndexed = bucket.geometries.every((g) => g.index === null);
    const normalized: THREE.BufferGeometry[] = [];
    for (const g of bucket.geometries) {
      let geo = g;
      if (!allIndexed && !allNonIndexed) geo = geo.toNonIndexed();
      for (const name of Object.keys(geo.attributes)) {
        if (!attrNames.has(name)) geo.deleteAttribute(name);
      }
      normalized.push(geo);
    }

    const merged = mergeGeometries(normalized, false);
    if (!merged) {
      for (const g of normalized) {
        const m = new THREE.Mesh(g, material);
        m.castShadow = bucket.castShadow;
        m.receiveShadow = bucket.receiveShadow;
        root.add(m);
      }
      continue;
    }
    for (const g of normalized) g.dispose();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.name = `merged:${material.name || material.type}`;
    root.add(mesh);
    mergedCount++;
  }

  return mergedCount;
}
