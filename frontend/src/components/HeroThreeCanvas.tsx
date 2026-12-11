"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export function HeroThreeCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const fov = 42;
    const camZ = 14;
    const camera = new THREE.PerspectiveCamera(
      fov,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60
    );
    camera.position.set(0, 0, camZ);

    // 3-stop metallic red lighting: #4D0008 depth, #E6001E main shine, #FFD6DA sharp bevel glint
    const ambient = new THREE.AmbientLight(0x4d0008, 0.75);
    scene.add(ambient);

    const keyLightA = new THREE.DirectionalLight(0xe6001e, 1.55);
    keyLightA.position.set(4, 6, 9);
    scene.add(keyLightA);

    const glintLight = new THREE.DirectionalLight(0xffd6da, 0.95);
    glintLight.position.set(-5, 6, 6);
    scene.add(glintLight);

    // 3D depth pitch only (no XY plane rotation: rotation.z = 0)
    const gridGroup = new THREE.Group();
    gridGroup.rotation.x = -0.22;
    gridGroup.rotation.y = 0.06;
    gridGroup.rotation.z = 0;
    scene.add(gridGroup);

    // Seamless 1 cm tiles (no gaps/borders at rest)
    const vHeight = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * camZ;
    const aspect = Math.max(0.5, container.clientWidth / Math.max(1, container.clientHeight));
    const vWidth = vHeight * aspect;

    const tilePitch = 0.42;
    const cols = Math.min(54, Math.max(16, Math.ceil((vWidth * 1.3) / tilePitch) + 4));
    const rows = Math.min(36, Math.max(12, Math.ceil((vHeight * 1.3) / tilePitch) + 4));
    const count = cols * rows;

    // Glossy clearcoat metallic red finish for sharp #FFD6DA reflection lines
    const tileGeo = new THREE.BoxGeometry(0.418, 0.418, 0.14);
    const tileMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 1.0,
    });
    const tileMesh = new THREE.InstancedMesh(tileGeo, tileMat, count);
    gridGroup.add(tileMesh);

    const tileX = new Float32Array(count);
    const tileY = new Float32Array(count);
    const energy = new Float32Array(count);
    const dummy = new THREE.Object3D();

    // 3-stop shiny red palette
    const baseColor = new THREE.Color(0x080808);
    const darkBaseRed = new THREE.Color(0x4d0008);
    const vibrantRed = new THREE.Color(0xe6001e);
    const brightGlint = new THREE.Color(0xffd6da);
    const tempColor = new THREE.Color();

    const startX = -((cols - 1) * tilePitch) / 2;
    const startY = -((rows - 1) * tilePitch) / 2;

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * tilePitch;
        const y = startY + r * tilePitch;
        tileX[idx] = x;
        tileY[idx] = y;

        dummy.position.set(x, y, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tileMesh.setMatrixAt(idx, dummy.matrix);
        tileMesh.setColorAt(idx, baseColor);
        idx++;
      }
    }
    tileMesh.instanceMatrix.needsUpdate = true;
    if (tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate = true;

    // Slightly smaller Kite / Pyramid cursor influence footprint
    const wingHalfW = 1.15;
    const upperApexH = 0.9;
    const lowerTailH = 1.9;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2(99, 99);
    const groupQuat = new THREE.Quaternion().setFromEuler(gridGroup.rotation);
    const invGroupQuat = groupQuat.clone().invert();
    const planeNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(groupQuat);
    const gridPlane = new THREE.Plane(planeNormal, 0);
    const worldHit = new THREE.Vector3(99, 99, 0);
    const localHit = new THREE.Vector3(99, 99, 0);
    const smoothCursor = new THREE.Vector2(99, 99);
    let cursorActive = false;
    let moveBoost = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(gridPlane, worldHit)) {
        localHit.copy(worldHit).applyQuaternion(invGroupQuat);
        if (!cursorActive) {
          smoothCursor.set(localHit.x, localHit.y);
        } else {
          const stepDist = Math.hypot(
            localHit.x - smoothCursor.x,
            localHit.y - smoothCursor.y
          );
          if (stepDist > 0.004) {
            moveBoost = Math.min(1, moveBoost + Math.min(0.85, stepDist * 1.4));
          }
        }
        cursorActive = true;
      }
    };

    const onPointerLeave = () => {
      cursorActive = false;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });

    const onResize = () => {
      if (!container || !renderer) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;

    const renderFrame = () => {
      if (!prefersReducedMotion) {
        moveBoost *= 0.92;
        if (moveBoost < 0.005) moveBoost = 0;

        if (cursorActive) {
          smoothCursor.x += (localHit.x - smoothCursor.x) * 0.28;
          smoothCursor.y += (localHit.y - smoothCursor.y) * 0.28;
        }

        const minX = smoothCursor.x - wingHalfW;
        const maxX = smoothCursor.x + wingHalfW;
        const minY = smoothCursor.y - lowerTailH;
        const maxY = smoothCursor.y + upperApexH;

        let anyActive = false;
        for (let i = 0; i < count; i++) {
          const tx = tileX[i];
          const ty = tileY[i];
          const current = energy[i];
          const inKiteBox =
            cursorActive && moveBoost > 0.01 && tx >= minX && tx <= maxX && ty >= minY && ty <= maxY;

          if (!inKiteBox && current === 0) continue;

          let targetEnergy = 0;
          if (inKiteBox) {
            const dx = tx - smoothCursor.x;
            const dy = ty - smoothCursor.y;
            const vSpan = dy >= 0 ? upperApexH : lowerTailH;
            const kiteDist = Math.abs(dx) / wingHalfW + Math.abs(dy) / vSpan;
            if (kiteDist < 1.0) {
              // Tiles only lift/glow while cursor is actively moving; settle flat when still
              const plateau = Math.pow(1.0 - kiteDist, 0.55);
              targetEnergy = plateau * moveBoost;
            }
          }

          const speed = targetEnergy > current ? 0.28 : 0.1;
          const next = current + (targetEnergy - current) * speed;
          energy[i] = next < 0.002 ? 0 : next;

          if (energy[i] > 0 || current > 0) {
            anyActive = true;
            const e = energy[i];

            if (e === 0) {
              dummy.position.set(tx, ty, 0);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              tileMesh.setMatrixAt(i, dummy.matrix);
              tileMesh.setColorAt(i, baseColor);
            } else {
              const liftZ = e * 0.56;
              const tiltX = (ty - smoothCursor.y) * e * 0.12;
              const tiltY = -(tx - smoothCursor.x) * e * 0.12;

              dummy.position.set(tx, ty, liftZ);
              dummy.rotation.set(tiltX, tiltY, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              tileMesh.setMatrixAt(i, dummy.matrix);

              // 3-stop shiny metallic red: #4D0008 depth -> #E6001E main shine -> #FFD6DA glint
              if (e < 0.3) {
                tempColor.copy(baseColor).lerp(darkBaseRed, e / 0.3);
              } else if (e < 0.85) {
                tempColor.copy(darkBaseRed).lerp(vibrantRed, (e - 0.3) / 0.55);
              } else {
                tempColor.copy(vibrantRed).lerp(brightGlint, ((e - 0.85) / 0.15) * 0.35);
              }
              tileMesh.setColorAt(i, tempColor);
            }
          }
        }

        if (anyActive) {
          tileMesh.instanceMatrix.needsUpdate = true;
          if (tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate = true;
        }
      }

      renderer?.render(scene, camera);
      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", onResize);
      tileGeo.dispose();
      tileMat.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="hero-three-layer fixed inset-0 z-0 pointer-events-none"
    />
  );
}
