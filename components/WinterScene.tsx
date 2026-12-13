"use client";

import { useEffect, useRef } from "react";

/**
 * 3D qishki manzara (Three.js): qorli tog'lar, oy, yulduzlar va yog'ayotgan qor.
 * Sichqoncha / telefon egilishiga qarab kamera biroz siljiydi.
 * Three.js faqat brauzerda, sahifa yuklangandan keyin yuklanadi — sayt sekinlashmaydi.
 */
export default function WinterScene({ className = "" }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    import("three")
      .catch((err) => {
        console.warn("[3D] three kutubxonasi yuklanmadi. Loyiha papkasida `npm install` ni qayta ishga tushiring.", err);
        return null;
      })
      .then((THREE) => {
      if (disposed || !THREE) return;

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const isMobile = window.matchMedia("(max-width: 640px)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      } catch (err) {
        console.warn("[3D] WebGL ishlamayapti — brauzer sozlamalarida \"Hardware acceleration\" ni yoqing. Hozircha oddiy fon ko'rsatiladi.", err);
        return; // WebGL yo'q — oddiy fon qoladi
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(renderer.domElement);

      const BG = new THREE.Color("#1d4e9e");
      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(BG, 14, 46);

      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
      const camBase = new THREE.Vector3(0, 3.2, 13);
      camera.position.copy(camBase);

      // Yorug'lik: osmondan sovuq ko'k, oydan oq
      scene.add(new THREE.HemisphereLight("#cfe0ff", "#1b3f80", 1.6));
      const moonLight = new THREE.DirectionalLight("#ffffff", 2.2);
      moonLight.position.set(8, 10, -6);
      scene.add(moonLight);

      // --- Tog'lar (past poligonli relyef) ---
      const W = 70, D = 40, SX = isMobile ? 70 : 110, SZ = isMobile ? 40 : 60;
      const terrainGeo = new THREE.PlaneGeometry(W, D, SX, SZ);
      terrainGeo.rotateX(-Math.PI / 2);
      const pos = terrainGeo.attributes.position as import("three").BufferAttribute;
      const colors: number[] = [];
      const snow = new THREE.Color("#f4f7ff");
      const ice = new THREE.Color("#a9c3ee");
      const deep = new THREE.Color("#3d6cc0");
      const tmp = new THREE.Color();
      const noise = (x: number, z: number) =>
        Math.sin(x * 0.35 + z * 0.15) * 1.4 +
        Math.sin(x * 0.9 - z * 0.6) * 0.6 +
        Math.cos(x * 0.18 + z * 0.4) * 1.1 +
        Math.sin(x * 1.9 + z * 1.3) * 0.18;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const back = THREE.MathUtils.smoothstep(-z, -6, 18); // orqaga qarab tog'lar ko'tariladi
        const peaks = Math.max(0, noise(x, z) + 1.2) * (0.6 + back * 3.2);
        const valley = Math.max(0, 1 - Math.abs(x) / 9) * (1 - back) * 1.2; // o'rtada ochiq joy
        const y = peaks - valley - 1.6 + back * 1.5;
        pos.setY(i, y);
        const t = THREE.MathUtils.clamp((y + 1.2) / 5, 0, 1);
        tmp.copy(deep).lerp(ice, Math.min(1, t * 2));
        if (t > 0.45 || back < 0.15) tmp.lerp(snow, back < 0.15 ? 0.85 : (t - 0.45) * 2.2);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
      terrainGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      terrainGeo.computeVertexNormals();
      const terrain = new THREE.Mesh(
        terrainGeo,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0 })
      );
      terrain.position.set(0, -1, -8);
      scene.add(terrain);

      // --- Archa daraxtlari (kichik konuslar) ---
      const treeGeo = new THREE.ConeGeometry(0.35, 1.2, 6);
      const treeMat = new THREE.MeshStandardMaterial({ color: "#123a63", flatShading: true, roughness: 1 });
      const capGeo = new THREE.ConeGeometry(0.22, 0.45, 6);
      const capMat = new THREE.MeshStandardMaterial({ color: "#f4f7ff", flatShading: true });
      const ray = new THREE.Raycaster();
      const down = new THREE.Vector3(0, -1, 0);
      terrain.updateMatrixWorld();
      const treeCount = isMobile ? 26 : 50;
      for (let i = 0; i < treeCount; i++) {
        const x = (Math.random() - 0.5) * 34;
        const z = -2 - Math.random() * 14;
        ray.set(new THREE.Vector3(x, 30, z), down);
        const hit = ray.intersectObject(terrain)[0];
        if (!hit) continue;
        const s = 0.7 + Math.random() * 0.8;
        const tree = new THREE.Mesh(treeGeo, treeMat);
        tree.position.copy(hit.point).add(new THREE.Vector3(0, 0.55 * s, 0));
        tree.scale.setScalar(s);
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 0.42;
        tree.add(cap);
        scene.add(tree);
      }

      // --- Oy va uning nuri ---
      const glowCanvas = document.createElement("canvas");
      glowCanvas.width = glowCanvas.height = 128;
      const g = glowCanvas.getContext("2d")!;
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.25, "rgba(220,232,255,0.55)");
      grad.addColorStop(1, "rgba(220,232,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      const glowTex = new THREE.CanvasTexture(glowCanvas);
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 32, 32),
        new THREE.MeshBasicMaterial({ color: "#f4f7ff", fog: false })
      );
      const moonGroup = new THREE.Group();
      moonGroup.position.set(isMobile ? 4 : 9, 9, -22);
      moonGroup.add(moon);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false, opacity: 0.8 })
      );
      glow.scale.set(9, 9, 1);
      moonGroup.add(glow);
      scene.add(moonGroup);

      // --- Yulduzlar ---
      const starGeo = new THREE.BufferGeometry();
      const starPos: number[] = [];
      for (let i = 0; i < 260; i++) starPos.push((Math.random() - 0.5) * 90, 6 + Math.random() * 22, -28 - Math.random() * 6);
      starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
      const stars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: "#ffffff", size: 0.12, transparent: true, opacity: 0.8, fog: false })
      );
      scene.add(stars);

      // --- Qor ---
      const dotCanvas = document.createElement("canvas");
      dotCanvas.width = dotCanvas.height = 32;
      const d = dotCanvas.getContext("2d")!;
      const dg = d.createRadialGradient(16, 16, 0, 16, 16, 16);
      dg.addColorStop(0, "rgba(255,255,255,1)");
      dg.addColorStop(0.5, "rgba(255,255,255,0.8)");
      dg.addColorStop(1, "rgba(255,255,255,0)");
      d.fillStyle = dg;
      d.fillRect(0, 0, 32, 32);
      const FLAKES = isMobile ? 700 : 1600;
      const snowPos = new Float32Array(FLAKES * 3);
      const speed = new Float32Array(FLAKES);
      const phase = new Float32Array(FLAKES);
      for (let i = 0; i < FLAKES; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 40;
        snowPos[i * 3 + 1] = Math.random() * 16 - 2;
        snowPos[i * 3 + 2] = Math.random() * 24 - 16;
        speed[i] = 0.6 + Math.random() * 1.2;
        phase[i] = Math.random() * Math.PI * 2;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
      const snowPts = new THREE.Points(
        snowGeo,
        new THREE.PointsMaterial({
          size: isMobile ? 0.14 : 0.12,
          map: new THREE.CanvasTexture(dotCanvas),
          transparent: true,
          depthWrite: false,
          opacity: 0.95,
        })
      );
      scene.add(snowPts);

      // --- O'lcham ---
      const resize = () => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Tor ekranda kamerani orqaga suramiz — tog'lar sig'sin
        camera.position.z = camBase.z + (w / h < 1 ? 5 : 0);
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(host);
      resize();

      // --- Sichqoncha parallaksi ---
      const target = { x: 0, y: 0 };
      const onMove = (e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      // --- Animatsiya (ekrandan chiqsa to'xtaydi) ---
      let visible = true;
      const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
      io.observe(host);

      const clock = new THREE.Clock();
      let raf = 0;
      const lookAt = new THREE.Vector3(0, 2.2, -4);
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;

        for (let i = 0; i < FLAKES; i++) {
          const k = i * 3;
          snowPos[k + 1] -= speed[i] * dt;
          snowPos[k] += Math.sin(t * 0.8 + phase[i]) * 0.25 * dt;
          if (snowPos[k + 1] < -2) {
            snowPos[k + 1] = 14;
            snowPos[k] = (Math.random() - 0.5) * 40;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;

        camera.position.x += (target.x * 1.6 - camera.position.x) * 0.04;
        camera.position.y += (camBase.y - target.y * 0.6 - camera.position.y) * 0.04;
        camera.lookAt(lookAt);
        glow.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.08;

        renderer.render(scene, camera);
      };

      if (reduceMotion) {
        camera.lookAt(lookAt);
        renderer.render(scene, camera);
      } else {
        tick();
      }
      requestAnimationFrame(() => host.classList.add("scene-ready"));

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", onMove);
        scene.traverse((o) => {
          const m = o as import("three").Mesh;
          m.geometry?.dispose();
          const mat = m.material as import("three").Material | undefined;
          mat?.dispose();
        });
        glowTex.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div className={`winter-wrap ${className}`} aria-hidden="true">
      {/* 3D yuklanguncha yoki ishlamasa ko'rinadigan oddiy qishki fon */}
      <svg className="winter-fallback" viewBox="0 0 1240 680" preserveAspectRatio="xMidYMax slice">
        <circle cx="1000" cy="190" r="70" fill="#f4f7ff" />
        <circle cx="1000" cy="190" r="120" fill="#f4f7ff" opacity=".12" />
        <path d="M0 520 L180 360 L300 450 L470 280 L640 430 L780 330 L940 460 L1100 340 L1240 430 V680 H0Z" fill="#7d9fd8" />
        <path d="M0 590 Q200 500 420 570 T860 550 T1240 560 V680 H0Z" fill="#c9daf6" />
        <path d="M0 640 Q260 590 560 630 T1240 620 V680 H0Z" fill="#f4f7ff" />
      </svg>
      <div ref={hostRef} className="winter-scene" />
    </div>
  );
}
