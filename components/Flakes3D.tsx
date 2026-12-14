"use client";

import { useEffect, useRef } from "react";

/**
 * Butun sahifa orqasida sekin aylanib tushayotgan 3D qor parchalari.
 * Sahifa aylantirilganda (scroll) chuqurlik effekti beradi.
 */
export default function Flakes3D() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    Promise.all([
      import("three"),
      import("three/examples/jsm/utils/BufferGeometryUtils.js"),
      import("three/examples/jsm/environments/RoomEnvironment.js"),
    ])
      .catch(() => null)
      .then((mods) => {
        if (disposed || !mods) return;
        const [THREE, { mergeGeometries }, { RoomEnvironment }] = mods;
        const isMobile = window.matchMedia("(max-width: 640px)").matches;
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        let renderer: import("three").WebGLRenderer;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
        } catch {
          return;
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
        camera.position.z = 20;
        const pmrem = new THREE.PMREMGenerator(renderer);
        let env: import("three").Texture | null = null;
        try {
          env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        } catch {}
        scene.add(new THREE.HemisphereLight("#ffffff", "#9fb8e6", 1.4));
        const dl = new THREE.DirectionalLight("#ffffff", 2);
        dl.position.set(5, 8, 10);
        scene.add(dl);

        // Qor parchasi geometriyasi: 6 nur va har birida 2 ta shoxcha
        const parts: import("three").BufferGeometry[] = [];
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const arm = new THREE.BoxGeometry(1, 0.13, 0.13);
          arm.translate(0.5, 0, 0);
          arm.rotateZ(a);
          parts.push(arm);
          for (const side of [-1, 1]) {
            const br = new THREE.BoxGeometry(0.38, 0.1, 0.1);
            br.translate(0.19, 0, 0);
            br.rotateZ(side * 0.8);
            br.translate(0.55, 0, 0);
            br.rotateZ(a);
            parts.push(br);
          }
        }
        parts.push(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 6).rotateX(Math.PI / 2));
        const flakeGeo = mergeGeometries(parts.map((g) => g.toNonIndexed()));
        parts.forEach((g) => g.dispose());

        const mat = new THREE.MeshStandardMaterial({
          color: "#8fb0e6", roughness: 0.25, metalness: 0.35, envMap: env, envMapIntensity: 1.2,
        });
        const N = isMobile ? 14 : 30;
        const mesh = new THREE.InstancedMesh(flakeGeo, mat, N);
        scene.add(mesh);

        const SPAN = 60; // sahifa bo'ylab vertikal joylashuv
        const data = Array.from({ length: N }, (_, i) => ({
          x: (i % 2 ? 1 : -1) * (6 + Math.random() * 9),
          y: -Math.random() * SPAN,
          z: -Math.random() * 14,
          s: 0.5 + Math.random() * 1.1,
          rx: Math.random() * 6, ry: Math.random() * 6,
          vr: (Math.random() - 0.5) * 1.2,
          vy: 0.15 + Math.random() * 0.3,
        }));
        const dummy = new THREE.Object3D();

        const resize = () => {
          const w = window.innerWidth, h = window.innerHeight;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          // tor ekranda parchalarni chetga yaqinlashtiramiz
          const xs = Math.min(1, camera.aspect / 1.4);
          data.forEach((d, i) => (d.x = (i % 2 ? 1 : -1) * Math.abs(d.x) * (isMobile ? 0.45 : 1) * (xs < 1 ? Math.max(xs, 0.5) : 1)));
        };
        resize();
        window.addEventListener("resize", resize);

        const clock = new THREE.Clock();
        let raf = 0;
        const draw = () => {
          const dt = Math.min(clock.getDelta(), 0.05);
          const scroll = window.scrollY / window.innerHeight; // ekranlar soni
          camera.position.y = -scroll * 9;
          data.forEach((d, i) => {
            d.y -= d.vy * dt;
            d.rx += d.vr * dt; d.ry += d.vr * 0.7 * dt;
            // kamera ortidan qolib ketganlarni pastga qaytaramiz
            if (d.y < camera.position.y - 14) d.y += SPAN * 0.5;
            if (d.y > camera.position.y + 30) d.y -= SPAN * 0.5;
            dummy.position.set(d.x, d.y, d.z);
            dummy.rotation.set(d.rx, d.ry, 0);
            dummy.scale.setScalar(d.s);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
          renderer.render(scene, camera);
        };
        // boshida ekran atrofiga taqsimlaymiz
        data.forEach((d) => (d.y = 12 - Math.random() * 40));
        const tick = () => {
          raf = requestAnimationFrame(tick);
          if (document.hidden) return;
          draw();
        };
        if (reduceMotion) {
          draw();
          window.addEventListener("scroll", draw, { passive: true });
        } else tick();
        requestAnimationFrame(() => host.classList.add("ready"));

        cleanup = () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("resize", resize);
          window.removeEventListener("scroll", draw);
          flakeGeo.dispose(); mat.dispose(); env?.dispose(); pmrem.dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
      });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={hostRef} className="flakes3d" aria-hidden="true" />;
}
