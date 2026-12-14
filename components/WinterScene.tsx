"use client";

import { useEffect, useRef } from "react";

/**
 * 3D qishki manzara (Three.js): qorli tog'lar, oy, yulduzlar va yog'ayotgan qor.
 * Sichqoncha / telefon egilishiga qarab kamera biroz siljiydi.
 * Three.js faqat brauzerda, sahifa yuklangandan keyin yuklanadi — sayt sekinlashmaydi.
 */
export default function WinterScene({ className = "", showcase = false }: { className?: string; showcase?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    Promise.all([
      import("three"),
      import("three/examples/jsm/geometries/RoundedBoxGeometry.js"),
      import("three/examples/jsm/environments/RoomEnvironment.js"),
    ])
      .catch((err) => {
        console.warn("[3D] three kutubxonasi yuklanmadi. Loyiha papkasida `npm install` ni qayta ishga tushiring.", err);
        return null;
      })
      .then((mods) => {
      if (disposed || !mods) return;
      const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }] = mods;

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
      moonGroup.position.set(isMobile ? 5 : 14, isMobile ? 14 : 12.5, -22);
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

      // --- 3D chemodan va uning atrofida uchayotgan samolyot ---
      const pmrem = new THREE.PMREMGenerator(renderer);
      let envMap: import("three").Texture | null = null;
      try {
        envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      } catch (err) {
        console.warn("[3D] yaltiroq aks ettirish o'chirildi", err);
      }
      const showGroup = new THREE.Group();
      const spin = new THREE.Group();
      const trailN = 60;
      const trailPos = new Float32Array(trailN * 3);
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
      let plane: import("three").Group | null = null;
      if (showcase) try {
        scene.add(camera);
        camera.add(showGroup);
        showGroup.add(spin);
        const warm = new THREE.PointLight("#ffd27a", 30, 14);
        warm.position.set(-3, 3, 4);
        showGroup.add(warm);

        const mat = (color: string, rough: number, metal = 0.1) =>
          new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMap, envMapIntensity: 1.1 });
        const yellow = mat("#ffc857", 0.28, 0.12);
        const yellowDark = mat("#f0a52a", 0.32, 0.12);
        const navy = mat("#0b1c3d", 0.45, 0.25);
        const chrome = mat("#e6edf8", 0.12, 1);

        const suitcase = new THREE.Group();
        suitcase.add(new THREE.Mesh(new RoundedBoxGeometry(2.4, 3.2, 1.2, 6, 0.3), yellow));
        // o'rtadagi zamok chizig'i
        suitcase.add(new THREE.Mesh(new RoundedBoxGeometry(2.46, 3.26, 0.1, 3, 0.05), navy));
        // qovurg'alar
        for (const x of [-0.72, 0, 0.72]) {
          const rib = new THREE.Mesh(new RoundedBoxGeometry(0.2, 2.86, 1.3, 3, 0.09), yellowDark);
          rib.position.x = x;
          suitcase.add(rib);
        }
        // tortiladigan dasta
        for (const x of [-0.55, 0.55]) {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 12), chrome);
          rod.position.set(x, 2.1, -0.3);
          suitcase.add(rod);
        }
        const bar = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.24, 0.24, 3, 0.1), navy);
        bar.position.set(0, 2.66, -0.3);
        suitcase.add(bar);
        // g'ildiraklar
        const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.16, 18);
        wheelGeo.rotateZ(Math.PI / 2);
        for (const x of [-0.92, 0.92]) for (const z of [-0.38, 0.38]) {
          const w = new THREE.Mesh(wheelGeo, navy);
          w.position.set(x, -1.75, z);
          suitcase.add(w);
        }
        // stikerlar
        const sticker = (draw: (c: CanvasRenderingContext2D) => void, w: number, h: number) => {
          const cv = document.createElement("canvas");
          cv.width = 256; cv.height = Math.round(256 * (h / w));
          draw(cv.getContext("2d")!);
          const tex = new THREE.CanvasTexture(cv);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          return new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, envMap, envMapIntensity: 0.5 })
          );
        };
        const font = "Unbounded, Arial Black, sans-serif";
        const s1 = sticker((c) => {
          c.fillStyle = "#0b1c3d";
          c.beginPath();
          c.moveTo(30, 4); c.arcTo(252, 4, 252, 124, 26); c.arcTo(252, 124, 4, 124, 26);
          c.arcTo(4, 124, 4, 4, 26); c.arcTo(4, 4, 252, 4, 26); c.closePath(); c.fill();
          c.fillStyle = "#ffc857"; c.textAlign = "center";
          c.font = `800 46px ${font}`; c.fillText("SAYNA", 128, 62);
          c.fillStyle = "#fff"; c.font = `700 30px ${font}`; c.fillText("TOUR", 128, 104);
        }, 1.3, 0.65);
        s1.position.set(-0.36, 0.7, 0.67); s1.rotation.z = 0.12;
        const s2 = sticker((c) => {
          c.fillStyle = "#fff"; c.beginPath(); c.arc(128, 128, 122, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "#1d4e9e"; c.lineWidth = 12; c.lineCap = "round";
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const ex = 128 + Math.cos(a) * 82, ey = 128 + Math.sin(a) * 82;
            c.beginPath(); c.moveTo(128, 128); c.lineTo(ex, ey); c.stroke();
            for (const side of [-1, 1]) {
              const mx = 128 + Math.cos(a) * 50, my = 128 + Math.sin(a) * 50;
              c.beginPath(); c.moveTo(mx, my);
              c.lineTo(mx + Math.cos(a + side * 0.8) * 28, my + Math.sin(a + side * 0.8) * 28); c.stroke();
            }
          }
        }, 0.8, 0.8);
        s2.position.set(0.55, -0.55, 0.68); s2.rotation.z = -0.2;
        const s3 = sticker((c) => {
          c.fillStyle = "#d63a2f"; c.beginPath(); c.arc(128, 128, 122, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "#fff"; c.lineWidth = 8; c.setLineDash([14, 10]);
          c.beginPath(); c.arc(128, 128, 100, 0, Math.PI * 2); c.stroke();
          c.fillStyle = "#fff"; c.textAlign = "center";
          c.font = `800 52px ${font}`; c.fillText("QISH", 128, 146);
        }, 0.62, 0.62);
        s3.position.set(-0.6, -0.9, 0.68); s3.rotation.z = 0.25;
        suitcase.add(s1, s2, s3);
        spin.add(suitcase);

        // Samolyot (+z tomonga qaragan)
        plane = new THREE.Group();
        const white = mat("#ffffff", 0.3, 0.05);
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.5, 6, 14), white);
        body.rotation.x = Math.PI / 2;
        plane.add(body);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.1, 14, 1, true), mat("#1d4e9e", 0.35));
        band.rotation.x = Math.PI / 2; band.position.z = 0.1; band.scale.set(1, 1, 0.35); band.position.y = 0.06;
        plane.add(band);
        const wing = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.06, 0.5, 2, 0.03), white);
        wing.position.set(0, -0.05, 0.05);
        plane.add(wing);
        const tailW = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.05, 0.3, 2, 0.02), white);
        tailW.position.set(0, 0.05, -0.85);
        plane.add(tailW);
        const fin = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.5, 0.4, 2, 0.02), mat("#ffc857", 0.3));
        fin.position.set(0, 0.32, -0.82);
        plane.add(fin);
        for (const x of [-0.6, 0.6]) {
          const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.42, 12), navy);
          eng.rotation.x = Math.PI / 2; eng.position.set(x, -0.18, 0.18);
          plane.add(eng);
        }
        plane.scale.setScalar(0.75);
        showGroup.add(plane);

        const trail = new THREE.Points(
          trailGeo,
          new THREE.PointsMaterial({ size: 0.09, color: "#ffffff", transparent: true, opacity: 0.75, depthWrite: false, fog: false })
        );
        showGroup.add(trail);
      } catch (err) {
        console.warn("[3D] chemodan yaratilmadi", err);
        plane = null;
      }

      // --- O'lcham ---
      const resize = () => {
        const w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Tor ekranda kamerani orqaga suramiz — tog'lar sig'sin
        camera.position.z = camBase.z + (w / h < 1 ? 5 : 0);
        camera.updateProjectionMatrix();
        if (showcase) {
          const depth = 10;
          const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * depth;
          const halfW = halfH * camera.aspect;
          if (camera.aspect > 1.1) {
            showGroup.position.set(halfW * 0.5, -0.2, -depth);
            showGroup.scale.setScalar(Math.min(1.15, halfH / 4));
          } else {
            showGroup.position.set(0.25, -halfH + 2.1, -depth);
            showGroup.scale.setScalar(0.62);
          }
        }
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

      let scrollK = 0;
      const onScroll = () => {
        scrollK = THREE.MathUtils.clamp(window.scrollY / Math.max(1, host.clientHeight), 0, 1.5);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();

      const orbit = (a: number, out: import("three").Vector3) =>
        out.set(Math.cos(a) * 2.7, 0.5 + Math.sin(a * 2) * 0.45, Math.sin(a) * 1.9);
      const pA = new THREE.Vector3(), pB = new THREE.Vector3();
      let trailHead = 0;

      const animateShowcase = (t: number) => {
        if (!showcase || !plane) return;
        spin.rotation.y = t * 0.45 + target.x * 0.6 + scrollK * 3;
        spin.rotation.x = -0.12 + target.y * 0.15;
        spin.rotation.z = Math.sin(t * 0.8) * 0.06;
        spin.position.y = Math.sin(t * 1.2) * 0.25;
        const a = t * 0.7;
        orbit(a, pA);
        orbit(a + 0.05, pB);
        plane.position.copy(pA);
        plane.lookAt(pB.clone().applyMatrix4(showGroup.matrixWorld));
        plane.rotateZ(-0.45);
        // iz
        trailHead = (trailHead + 1) % trailN;
        trailPos[trailHead * 3] = pA.x; trailPos[trailHead * 3 + 1] = pA.y; trailPos[trailHead * 3 + 2] = pA.z;
        trailGeo.attributes.position.needsUpdate = true;
      };
      if (showcase) for (let i = 0; i < trailN; i++) {
        orbit(-i * 0.04, pA);
        trailPos.set([pA.x, pA.y, pA.z], i * 3);
      }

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
        camera.position.z += (camBase.z + (camera.aspect < 1 ? 5 : 0) - scrollK * 3 - camera.position.z) * 0.08;
        camera.lookAt(lookAt);
        camera.updateMatrixWorld();
        animateShowcase(t);
        glow.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.08;

        renderer.render(scene, camera);
      };

      if (reduceMotion) {
        camera.lookAt(lookAt);
        camera.updateMatrixWorld();
        animateShowcase(1.2);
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
        window.removeEventListener("scroll", onScroll);
        envMap?.dispose();
        pmrem.dispose();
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
