// Interactive 3D India Cities & Multi-Hazard Risk Map (Three.js + 2.5D Canvas Fallback)
// Supports 16 major Indian cities, live floating city labels, and clicking ANY spot on India to pick custom coordinates

(function () {
  const INDIA_OUTLINE = [
    [74.1, 37.0], [75.8, 36.8], [77.8, 35.6], [79.2, 34.4], [78.6, 32.8],
    [79.1, 31.4], [80.8, 30.2], [81.0, 28.9], [83.4, 27.6], [85.8, 26.8],
    [88.1, 27.3], [88.9, 27.8], [89.0, 26.8], [91.6, 26.9], [92.8, 27.7],
    [95.4, 28.9], [97.3, 28.1], [96.2, 26.6], [95.0, 25.4], [94.3, 23.8],
    [93.2, 22.0], [92.4, 23.4], [91.4, 24.4], [90.0, 25.5], [89.1, 25.2],
    [88.4, 24.2], [88.8, 22.0], [87.4, 21.5], [86.8, 20.6], [85.2, 19.3],
    [83.3, 17.7], [82.2, 16.5], [80.3, 15.2], [80.2, 13.0], [79.8, 10.8],
    [78.9, 9.3],  [77.5, 8.08], [76.6, 8.9],  [75.8, 11.2], [74.8, 13.2],
    [73.8, 15.5], [72.8, 19.0], [72.7, 21.1], [71.8, 21.7], [70.4, 20.8],
    [69.0, 22.2], [70.2, 22.9], [68.4, 23.7], [69.5, 24.4], [71.0, 24.7],
    [70.3, 26.8], [69.6, 27.6], [71.2, 28.8], [73.2, 30.2], [74.6, 31.8],
    [73.9, 33.4], [73.5, 34.8], [74.1, 37.0]
  ];

  // Cities shown with permanent crisp 3D labels (rest show on hover/active or zoom)
  const PRIORITY_LABEL_IDS = new Set([
    "nagpur", "mumbai", "amritsar", "kerala", "guwahati",
    "delhi", "jaipur", "kolkata", "bengaluru", "chennai", "hyderabad"
  ]);

  function project(lon, lat) {
    return [(lon - 80.0) * 0.42, (lat - 22.5) * 0.42];
  }

  function unproject(px, py) {
    return [px / 0.42 + 80.0, py / 0.42 + 22.5];
  }

  function pointInPoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function sampleHazard(lon, lat, layer, ensoOni) {
    const ensoBoost = Math.max(-0.2, Math.min(0.3, ensoOni * 0.14));
    const dThar = Math.hypot(lon - 72.5, lat - 26.8);
    const dVidarbha = Math.hypot(lon - 79.1, lat - 21.1);
    const dPunjab = Math.hypot(lon - 75.0, lat - 31.2);
    const dDeccan = Math.hypot(lon - 76.2, lat - 18.2);
    const dGanga = Math.hypot(lon - 84.5, lat - 25.8);
    const dNE = Math.hypot(lon - 92.5, lat - 26.3);
    const dHimalaya = Math.max(0, (lat - 30.5) / 6.5);
    const dCoastE = Math.hypot(lon - 80.4, lat - 14.5);
    const dCoastW = Math.hypot(lon - 74.5, lat - 13.0);

    if (layer === "heat") {
      const v =
        0.92 * Math.exp(-(dThar * dThar) / 28) +
        0.86 * Math.exp(-(dVidarbha * dVidarbha) / 24) +
        0.82 * Math.exp(-(dPunjab * dPunjab) / 20) +
        0.65 * Math.exp(-(dDeccan * dDeccan) / 30) +
        0.45 * Math.exp(-(dGanga * dGanga) / 32) +
        ensoBoost;
      return Math.max(0.08, Math.min(1, v - dHimalaya * 0.5));
    }
    if (layer === "drought") {
      const v =
        0.95 * Math.exp(-(dThar * dThar) / 24) +
        0.82 * Math.exp(-(dVidarbha * dVidarbha) / 22) +
        0.74 * Math.exp(-(dDeccan * dDeccan) / 26) +
        ensoBoost * 1.1;
      return Math.max(0.05, Math.min(1, v - dNE * 0.02));
    }
    if (layer === "flood") {
      const v =
        0.94 * Math.exp(-(dNE * dNE) / 22) +
        0.85 * Math.exp(-(dGanga * dGanga) / 26) +
        0.78 * Math.exp(-(dCoastE * dCoastE) / 20) +
        0.80 * Math.exp(-(dCoastW * dCoastW) / 22) -
        ensoBoost * 0.4;
      return Math.max(0.06, Math.min(1, v));
    }
    if (layer === "moisture") {
      const dry =
        0.65 * Math.exp(-(dThar * dThar) / 28) +
        0.45 * Math.exp(-(dVidarbha * dVidarbha) / 20) +
        ensoBoost * 0.6;
      const wet =
        0.75 * Math.exp(-(dNE * dNE) / 24) +
        0.68 * Math.exp(-(dCoastW * dCoastW) / 24);
      return Math.max(0.1, Math.min(1, 0.55 + wet * 0.4 - dry * 0.55));
    }
    const composite =
      0.88 * Math.exp(-(dVidarbha * dVidarbha) / 26) +
      0.92 * Math.exp(-(dThar * dThar) / 24) +
      0.82 * Math.exp(-(dNE * dNE) / 22) +
      0.75 * Math.exp(-(dCoastE * dCoastE) / 22) +
      0.65 * Math.exp(-(dGanga * dGanga) / 25) +
      dHimalaya * 0.45 +
      ensoBoost * 0.5;
    return Math.max(0.12, Math.min(1, composite));
  }

  function sampleElevation(lon, lat) {
    const him = lat > 29.5 ? Math.min(1.4, (lat - 29.5) * 0.22) : 0;
    const ne = lon > 91 && lat > 24 ? 0.55 : 0;
    const wGhats = lon >= 73 && lon <= 76.5 && lat >= 9 && lat <= 20 ? 0.42 : 0;
    const deccan = lon >= 75 && lon <= 81 && lat >= 14 && lat <= 23 ? 0.26 : 0.1;
    return Math.max(0.08, him + ne + wGhats + deccan);
  }

  function hazardToColor(val, layer) {
    if (layer === "moisture") {
      if (val < 0.32) return [0.95, 0.24, 0.20];
      if (val < 0.52) return [0.98, 0.68, 0.12];
      if (val < 0.72) return [0.06, 0.72, 0.50];
      return [0.02, 0.71, 0.83];
    }
    if (layer === "flood") {
      if (val < 0.28) return [0.06, 0.72, 0.50];
      if (val < 0.52) return [0.98, 0.78, 0.12];
      if (val < 0.75) return [0.02, 0.71, 0.83];
      return [0.55, 0.36, 0.96];
    }
    if (val < 0.30) return [0.06, 0.72, 0.50];
    if (val < 0.52) return [0.98, 0.78, 0.12];
    if (val < 0.75) return [0.98, 0.44, 0.14];
    return [1.0, 0.26, 0.18];
  }

  class India3DMapController {
    constructor() {
      this.container = null;
      this.mode = "none";
      this.layer = "el_nino";
      this.activeRegion = "nagpur";
      this.customLocation = null;
      this.ensoOni = 1.8;
      this.onSelectRegion = null;
      this.onPickCustomCoords = null;
      this.animId = null;
      this.rotX = -0.82;
      this.rotZ = 0.05;
      this.zoom = 1.04;
      this.isDragging = false;
      this.lastPtr = { x: 0, y: 0 };
      this.markers = [];
      this.terrainCols = [];
      this.heatRings = [];
      this.labelEls = [];
      this.customPinGroup = null;
    }

    mount(containerEl, opts = {}) {
      this.destroy();
      this.container = containerEl;
      this.layer = opts.layer || "el_nino";
      this.activeRegion = opts.region || "nagpur";
      this.customLocation = opts.customLocation || null;
      this.ensoOni = opts.ensoOni ?? 1.8;
      this.onSelectRegion = opts.onSelectRegion || null;
      this.onPickCustomCoords = opts.onPickCustomCoords || null;

      if (!containerEl) return;

      if (window.THREE) {
        try {
          this.initThree();
          this.mode = "webgl";
          return;
        } catch (e) {}
      }
      this.initCanvasFallback();
      this.mode = "canvas";
    }

    initThree() {
      const w = this.container.clientWidth || 640;
      const h = this.container.clientHeight || 460;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
      camera.position.set(0, -10.2, 11.0);
      camera.lookAt(0, 0.2, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.container.innerHTML = "";
      this.container.style.position = "relative";
      this.container.appendChild(renderer.domElement);

      // Floating HTML City Labels layer
      const labelLayer = document.createElement("div");
      labelLayer.className = "pointer-events-none absolute inset-0 overflow-hidden z-[5]";
      this.container.appendChild(labelLayer);
      this.labelLayer = labelLayer;

      // Studio Lighting
      scene.add(new THREE.AmbientLight(0xffffff, 0.78));
      const dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
      dirLight.position.set(6, -6, 12);
      scene.add(dirLight);
      const rimLight = new THREE.DirectionalLight(0x8b5cf6, 0.55);
      rimLight.position.set(-8, 8, 5);
      scene.add(rimLight);

      const pivot = new THREE.Group();
      scene.add(pivot);

      const gridHelper = new THREE.GridHelper(18, 24, 0x2e2b4a, 0x161824);
      gridHelper.rotation.x = Math.PI / 2;
      gridHelper.position.z = -0.18;
      pivot.add(gridHelper);

      const shape = new THREE.Shape();
      INDIA_OUTLINE.forEach(([lon, lat], idx) => {
        const [px, py] = project(lon, lat);
        if (idx === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      });
      const baseGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      const baseMesh = new THREE.Mesh(
        baseGeo,
        new THREE.MeshStandardMaterial({ color: 0x151828, roughness: 0.6, metalness: 0.25 })
      );
      baseMesh.position.z = -0.14;
      pivot.add(baseMesh);

      const borderPts = INDIA_OUTLINE.map(([lon, lat]) => {
        const [px, py] = project(lon, lat);
        return new THREE.Vector3(px, py, 0.14);
      });
      pivot.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(borderPts),
          new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.72 })
        )
      );

      // 3D Terrain Columns
      this.terrainCols = [];
      const colGeo = new THREE.CylinderGeometry(0.14, 0.16, 1, 6);
      colGeo.rotateX(Math.PI / 2);

      for (let lon = 68.5; lon <= 97.2; lon += 0.62) {
        for (let lat = 8.2; lat <= 36.8; lat += 0.62) {
          if (!pointInPoly(lon, lat, INDIA_OUTLINE)) continue;
          const [px, py] = project(lon, lat);
          const elev = sampleElevation(lon, lat);
          const mesh = new THREE.Mesh(
            colGeo,
            new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.42, metalness: 0.2 })
          );
          mesh.userData = { lon, lat, elev };
          mesh.position.set(px, py, 0.12);
          pivot.add(mesh);
          this.terrainCols.push(mesh);
        }
      }

      // Major City Pins + Labels
      this.markers = [];
      this.heatRings = [];
      this.labelEls = [];

      Object.values(window.NV_REGIONS).forEach((reg) => {
        const [px, py] = project(reg.lon, reg.lat);
        const pinGroup = new THREE.Group();
        pinGroup.position.set(px, py, 0.72);

        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.20, 16, 16),
          new THREE.MeshStandardMaterial({
            color: reg.id === this.activeRegion ? 0xff4d2e : 0xffffff,
            emissive: reg.id === this.activeRegion ? 0xff4d2e : 0x6366f1,
            emissiveIntensity: 0.65,
          })
        );
        sphere.userData = { regionId: reg.id };
        pinGroup.add(sphere);

        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8),
          new THREE.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.65 })
        );
        stem.rotation.x = Math.PI / 2;
        stem.position.z = -0.32;
        pinGroup.add(stem);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.26, 0.36, 28),
          new THREE.MeshBasicMaterial({
            color: reg.heatRisk > 75 ? 0xff4d2e : 0x06b6d4,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.7,
          })
        );
        ring.position.z = -0.4;
        ring.userData = { phase: Math.random() * Math.PI * 2, regionId: reg.id };
        pinGroup.add(ring);
        this.heatRings.push(ring);

        pivot.add(pinGroup);

        // Floating city badge
        const lbl = document.createElement("button");
        lbl.type = "button";
        lbl.className =
          "pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-1.5 py-0.5 rounded-md text-[9px] font-mono tracking-tight border transition cursor-pointer whitespace-nowrap";
        lbl.textContent = reg.short.split(",")[0];
        lbl.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (this.onSelectRegion) this.onSelectRegion(reg.id);
        });
        labelLayer.appendChild(lbl);

        this.markers.push({ regionId: reg.id, sphere, pinGroup, labelEl: lbl });
      });

      // Custom Specific Location Pin
      this.customPinGroup = new THREE.Group();
      const cSphere = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 0.9 })
      );
      const cStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
      );
      cStem.rotation.x = Math.PI / 2;
      cStem.position.z = -0.35;
      this.customPinGroup.add(cSphere);
      this.customPinGroup.add(cStem);
      this.customPinGroup.visible = false;
      pivot.add(this.customPinGroup);

      const customLbl = document.createElement("div");
      customLbl.className =
        "hidden absolute -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded-full text-[9px] font-mono bg-cyan-500 text-black font-bold shadow-lg whitespace-nowrap";
      labelLayer.appendChild(customLbl);
      this.customLabelEl = customLbl;

      this.three = { scene, camera, renderer, pivot, baseMesh };
      this.applyLayerColors();

      // Pointer & Raycasting
      const dom = renderer.domElement;
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downPos = { x: 0, y: 0 };

      dom.addEventListener("pointerdown", (e) => {
        this.isDragging = true;
        this.lastPtr = { x: e.clientX, y: e.clientY };
        downPos = { x: e.clientX, y: e.clientY };
      });
      window.addEventListener("pointermove", (e) => {
        if (!this.isDragging) return;
        const dx = e.clientX - this.lastPtr.x;
        const dy = e.clientY - this.lastPtr.y;
        this.lastPtr = { x: e.clientX, y: e.clientY };
        this.rotZ += dx * 0.007;
        this.rotX = Math.max(-1.35, Math.min(-0.2, this.rotX + dy * 0.006));
      });
      window.addEventListener("pointerup", (e) => {
        if (!this.isDragging) return;
        this.isDragging = false;
        const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        if (moved < 6) {
          const rect = dom.getBoundingClientRect();
          pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);

          // 1. Check city pins first
          const pinHits = raycaster.intersectObjects(this.markers.map((m) => m.sphere));
          if (pinHits.length > 0 && this.onSelectRegion) {
            this.onSelectRegion(pinHits[0].object.userData.regionId);
            return;
          }

          // 2. Check terrain columns or India slab to pick ANY specific coordinates
          const terrainHits = raycaster.intersectObjects([...this.terrainCols, baseMesh]);
          if (terrainHits.length > 0 && this.onPickCustomCoords) {
            const localPt = pivot.worldToLocal(terrainHits[0].point.clone());
            const [lon, lat] = unproject(localPt.x, localPt.y);
            if (lat >= 6 && lat <= 38 && lon >= 67 && lon <= 98) {
              this.onPickCustomCoords(Number(lat.toFixed(4)), Number(lon.toFixed(4)));
            }
          }
        }
      });
      dom.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          this.zoom = Math.max(0.7, Math.min(1.9, this.zoom - e.deltaY * 0.0008));
        },
        { passive: false }
      );

      this.onResize = () => {
        if (!this.container || !this.three) return;
        const nw = this.container.clientWidth || 640;
        const nh = this.container.clientHeight || 460;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      };
      window.addEventListener("resize", this.onResize);

      let t = 0;
      const tmpV = new THREE.Vector3();
      const tick = () => {
        this.animId = requestAnimationFrame(tick);
        t += 0.03;
        if (!this.isDragging) {
          this.rotZ += 0.0008;
        }
        pivot.rotation.x = this.rotX + 0.82;
        pivot.rotation.z = this.rotZ;
        pivot.scale.setScalar(this.zoom);
        pivot.updateMatrixWorld();

        this.heatRings.forEach((ring) => {
          const isActive = ring.userData.regionId === this.activeRegion;
          const s = 1 + ((Math.sin(t * 2 + ring.userData.phase) + 1) * 0.5) * (isActive ? 1.45 : 0.75);
          ring.scale.set(s, s, 1);
          ring.material.opacity = isActive ? 0.9 - (s - 1) * 0.45 : 0.45 - (s - 1) * 0.35;
        });

        // Project 3D city markers to 2D floating badges
        const cw = this.container.clientWidth || 640;
        const ch = this.container.clientHeight || 460;
        this.markers.forEach((m) => {
          const isSel = m.regionId === this.activeRegion;
          const show = isSel || PRIORITY_LABEL_IDS.has(m.regionId);
          if (!show) {
            m.labelEl.style.display = "none";
            return;
          }
          m.pinGroup.getWorldPosition(tmpV);
          tmpV.project(camera);
          const x = (tmpV.x * 0.5 + 0.5) * cw;
          const y = (-tmpV.y * 0.5 + 0.5) * ch - 10;
          if (tmpV.z > 1 || x < 10 || x > cw - 10 || y < 12 || y > ch - 10) {
            m.labelEl.style.display = "none";
          } else {
            m.labelEl.style.display = "block";
            m.labelEl.style.left = `${x.toFixed(1)}px`;
            m.labelEl.style.top = `${y.toFixed(1)}px`;
          }
        });

        // Custom pin label
        if (this.customPinGroup.visible && this.customLocation) {
          this.customPinGroup.getWorldPosition(tmpV);
          tmpV.project(camera);
          const cx = (tmpV.x * 0.5 + 0.5) * cw;
          const cy = (-tmpV.y * 0.5 + 0.5) * ch - 12;
          this.customLabelEl.classList.remove("hidden");
          this.customLabelEl.textContent = this.customLocation.short;
          this.customLabelEl.style.left = `${cx.toFixed(1)}px`;
          this.customLabelEl.style.top = `${cy.toFixed(1)}px`;
        } else if (this.customLabelEl) {
          this.customLabelEl.classList.add("hidden");
        }

        renderer.render(scene, camera);
      };
      tick();
    }

    applyLayerColors() {
      if (this.mode === "canvas") {
        this.drawCanvas();
        return;
      }
      if (!this.terrainCols.length) return;
      this.terrainCols.forEach((mesh) => {
        const { lon, lat, elev } = mesh.userData;
        const hazard = sampleHazard(lon, lat, this.layer, this.ensoOni);
        const [r, g, b] = hazardToColor(hazard, this.layer);
        mesh.material.color.setRGB(r, g, b);
        const h = Math.max(0.14, elev * 0.7 + hazard * 0.75);
        mesh.scale.set(1, 1, h);
        mesh.position.z = 0.12 + h * 0.5;
      });

      this.markers.forEach((m) => {
        const isSel = m.regionId === this.activeRegion;
        m.sphere.material.color.setHex(isSel ? 0xffffff : 0x1e1b4b);
        m.sphere.material.emissive.setHex(isSel ? 0xff4d2e : 0x8b5cf6);
        m.sphere.scale.setScalar(isSel ? 1.45 : 0.9);
        if (isSel) {
          m.labelEl.className =
            "pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded-full text-[10px] font-mono bg-gradient-to-r from-orange-500 to-rose-500 text-white font-bold border border-white/40 shadow-lg whitespace-nowrap z-20";
        } else {
          m.labelEl.className =
            "pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-1.5 py-0.5 rounded-md text-[9px] font-mono bg-black/75 text-zinc-200 border border-white/20 hover:border-cyan-400 transition cursor-pointer whitespace-nowrap";
        }
      });

      if (this.customPinGroup) {
        if (this.activeRegion === "custom" && this.customLocation) {
          const [cx, cy] = project(this.customLocation.lon, this.customLocation.lat);
          this.customPinGroup.position.set(cx, cy, 0.85);
          this.customPinGroup.visible = true;
        } else {
          this.customPinGroup.visible = false;
        }
      }
    }

    initCanvasFallback() {
      const canvas = document.createElement("canvas");
      canvas.className = "w-full h-full block cursor-pointer";
      this.container.innerHTML = "";
      this.container.appendChild(canvas);
      this.canvas = canvas;
      this.drawCanvas();

      canvas.addEventListener("click", (e) => {
        const rect = canvas.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        let best = null;
        let bestDist = 26;
        Object.values(window.NV_REGIONS).forEach((reg) => {
          const pt = this.canvasProject(reg.lon, reg.lat, rect.width, rect.height);
          const d = Math.hypot(cx - pt[0], cy - pt[1]);
          if (d < bestDist) {
            bestDist = d;
            best = reg.id;
          }
        });
        if (best && this.onSelectRegion) {
          this.onSelectRegion(best);
        } else if (this.onPickCustomCoords) {
          const [lon, lat] = this.canvasUnproject(cx, cy, rect.width, rect.height);
          if (pointInPoly(lon, lat, INDIA_OUTLINE)) {
            this.onPickCustomCoords(Number(lat.toFixed(4)), Number(lon.toFixed(4)));
          }
        }
      });
    }

    canvasProject(lon, lat, w, h) {
      const nx = (lon - 67) / 31;
      const ny = 1 - (lat - 7) / 31;
      const x = w * 0.14 + nx * w * 0.72 + (ny - 0.5) * 18;
      const y = h * 0.08 + ny * h * 0.84;
      return [x, y];
    }

    canvasUnproject(x, y, w, h) {
      const ny = (y - h * 0.08) / (h * 0.84);
      const nx = (x - w * 0.14 - (ny - 0.5) * 18) / (w * 0.72);
      const lon = nx * 31 + 67;
      const lat = (1 - ny) * 31 + 7;
      return [lon, lat];
    }

    drawCanvas() {
      if (!this.canvas || !this.container) return;
      const w = this.container.clientWidth || 600;
      const h = this.container.clientHeight || 440;
      this.canvas.width = w * 2;
      this.canvas.height = h * 2;
      const ctx = this.canvas.getContext("2d");
      ctx.scale(2, 2);
      ctx.clearRect(0, 0, w, h);

      ctx.beginPath();
      INDIA_OUTLINE.forEach(([lon, lat], i) => {
        const [x, y] = this.canvasProject(lon, lat, w, h);
        if (i === 0) ctx.moveTo(x + 8, y + 12);
        else ctx.lineTo(x + 8, y + 12);
      });
      ctx.closePath();
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fill();

      ctx.beginPath();
      INDIA_OUTLINE.forEach(([lon, lat], i) => {
        const [x, y] = this.canvasProject(lon, lat, w, h);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = "#151828";
      ctx.fill();
      ctx.strokeStyle = "rgba(167,139,250,0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      for (let lon = 68.5; lon <= 97; lon += 0.85) {
        for (let lat = 8.4; lat <= 36.5; lat += 0.85) {
          if (!pointInPoly(lon, lat, INDIA_OUTLINE)) continue;
          const [x, y] = this.canvasProject(lon, lat, w, h);
          const hazard = sampleHazard(lon, lat, this.layer, this.ensoOni);
          const [r, g, b] = hazardToColor(hazard, this.layer);
          ctx.fillStyle = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
          ctx.beginPath();
          ctx.arc(x, y - hazard * 5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      Object.values(window.NV_REGIONS).forEach((reg) => {
        const [x, y] = this.canvasProject(reg.lon, reg.lat, w, h);
        const isSel = reg.id === this.activeRegion;
        ctx.beginPath();
        ctx.arc(x, y, isSel ? 7 : 4.2, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? "#FF4D2E" : "#FFFFFF";
        ctx.fill();
        ctx.strokeStyle = "#0A0B10";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (isSel || PRIORITY_LABEL_IDS.has(reg.id)) {
          ctx.font = "600 9.5px 'JetBrains Mono', monospace";
          ctx.fillStyle = isSel ? "#FFFFFF" : "rgba(255,255,255,0.82)";
          ctx.fillText(reg.short.split(",")[0], x + 8, y + 3);
        }
      });

      if (this.activeRegion === "custom" && this.customLocation) {
        const [cx, cy] = this.canvasProject(this.customLocation.lon, this.customLocation.lat, w, h);
        ctx.beginPath();
        ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = "#06B6D4";
        ctx.fill();
        ctx.font = "700 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#06B6D4";
        ctx.fillText(this.customLocation.short, cx + 10, cy + 3);
      }
    }

    setState({ layer, region, customLocation, ensoOni }) {
      if (layer) this.layer = layer;
      if (region) this.activeRegion = region;
      if (customLocation !== undefined) this.customLocation = customLocation;
      if (ensoOni !== undefined) this.ensoOni = ensoOni;
      this.applyLayerColors();
    }

    resetCamera() {
      this.rotX = -0.82;
      this.rotZ = 0.05;
      this.zoom = 1.04;
    }

    zoomBy(delta) {
      this.zoom = Math.max(0.7, Math.min(1.9, this.zoom + delta));
    }

    destroy() {
      if (this.animId) cancelAnimationFrame(this.animId);
      if (this.onResize) window.removeEventListener("resize", this.onResize);
      if (this.three?.renderer) {
        this.three.renderer.dispose();
      }
      this.three = null;
      this.terrainCols = [];
      this.markers = [];
      this.heatRings = [];
      this.labelEls = [];
    }
  }

  window.NV_MAP3D = new India3DMapController();
})();
