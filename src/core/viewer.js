/* 3D 展示：按步骤进度把展开图折成立体。1 个单位 = 100 毫米。 */
(function () {
'use strict';
const T3 = THREE, K = 0.01, smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, win = (t, a, b) => smooth((t - a) / (b - a));
const mat = m => new T3.Matrix4().set(...m, 0, 0, 0, 1), arr = M => { const e = M.elements; return [0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => e[c * 4 + r])); };
const FLAT = new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1));

class Stage {
  constructor(canvas) {
    this.canvas = canvas; const r = this.renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = T3.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFSoftShadowMap;
    this.scene = new T3.Scene(); this.camera = new T3.PerspectiveCamera(30, 1, 0.1, 40);
    this.scene.add(new T3.HemisphereLight('#ffffff', '#efe0cf', 2.1));
    const sun = new T3.DirectionalLight('#fff6e8', 1.7); sun.position.set(-2, 5, 3); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.01;
    Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 1, far: 11 }); this.scene.add(sun);
    const floor = new T3.Mesh(new T3.PlaneGeometry(20, 20), new T3.ShadowMaterial({ opacity: 0.13 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.004; floor.receiveShadow = true; this.scene.add(floor);
    this.controls = new T3.OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, minDistance: 1, maxDistance: 14, maxPolarAngle: 1.62 });
    this.controls.addEventListener('start', () => { this.held = true; }); this.controls.addEventListener('change', () => this.ask());
    this.back = new T3.MeshStandardMaterial({ color: '#e6d8c3', roughness: 1, side: T3.BackSide });
    this.glow = new T3.MeshBasicMaterial({ color: '#7c3aed', depthTest: false, transparent: true });
    this.model = new T3.Group(); this.scene.add(this.model); this.hot = 0; this.bars = [];
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
  }
  resize() {
    const b = this.canvas.parentElement.getBoundingClientRect(); if (!b.width) return;
    this.renderer.setSize(b.width, b.height, false); this.camera.aspect = b.width / b.height; this.camera.updateProjectionMatrix(); this.look(true);
  }
  ask() { if (this.wait) return; this.wait = requestAnimationFrame(() => { this.wait = 0; this.glide(); this.controls.update(); this.renderer.render(this.scene, this.camera); }); }
  setKit(kit) {
    this.kit = kit; const all = kit.parts.flatMap(p => p.faces.flatMap(f => f.p)), lo = [0, 1, 2].map(k => Math.min(...all.map(v => v[k]))), hi = [0, 1, 2].map(k => Math.max(...all.map(v => v[k])));
    /* 成品的大小、中心，和每个零件的最低点 */
    this.size = Math.max(0.8, Math.hypot(...hi.map((v, k) => v - lo[k])) * K); this.tall = hi[1] * K; this.mid = [(lo[0] + hi[0]) / 2 * K, (lo[2] + hi[2]) / 2 * K]; this.cols = Math.ceil(Math.sqrt(kit.sheets * 1.4)); this.rows = Math.ceil(kit.sheets / this.cols); kit.parts.forEach(p => { p.low = Math.min(...p.faces.flatMap(f => f.p.map(v => v[1]))) * K; }); this.bars = []; this.hot = 0; this.model.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.model.clear();
    const { w, h } = Net.PAGE; this.nodes = []; (this.skins || []).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); this.skins = Array.from({ length: kit.sheets }, () => new T3.MeshStandardMaterial({ roughness: 0.9, side: T3.FrontSide }));
    kit.parts.forEach(p => [...p.faces, ...p.tabs].forEach(s => {
      const g = new T3.BufferGeometry(), v = Net.triangles(s.q).flat().map(i => s.q[i]);
      g.setAttribute('position', new T3.Float32BufferAttribute(v.flatMap(q => [...q, 0]), 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(v.flatMap(q => [q[0] / w, q[1] / h]), 2)); g.computeVertexNormals();
      const node = new T3.Group(); node.matrixAutoUpdate = false;
      [this.skins[p.page], this.back].forEach(m => { const o = new T3.Mesh(g, m); o.castShadow = o.receiveShadow = true; node.add(o); });
      this.model.add(node); this.nodes.push({ s, p, node });
    }));
    this.paper = new T3.MeshStandardMaterial({ color: '#ffffff', transparent: true, roughness: 1 }); this.sheet = new T3.Group();
    for (let i = 0; i < kit.sheets; i++) { const m = new T3.Mesh(new T3.PlaneGeometry(w * K, h * K), this.paper), [x, z] = this.spot(i); m.rotation.x = -Math.PI / 2; m.position.set(x, -0.003, z); this.sheet.add(m); }
    this.model.add(this.sheet);
    this.set(0, 0); this.look(true);
  }
  /* 第 i 张 A4 摆在桌上的位置 */
  spot(i) { const { w, h } = Net.PAGE, c = i % this.cols, r = Math.floor(i / this.cols), n = Math.min(this.cols, this.kit.sheets - r * this.cols); return [(c - (n - 1) / 2) * (w + 12) * K, (r - (this.rows - 1) / 2) * (h + 12) * K]; }
  /* 贴图：和图纸同一份 SVG */
  paint(svgs) { this.job = (this.job || 0) + 1; return Promise.all(svgs.map((s, i) => this.paintOne(s, this.skins[i]))); }
  paintOne(svg, skin) {
    const img = new Image(), no = this.job;
    return new Promise((ok, fail) => {
      img.onload = () => {
        if (no !== this.job) return ok();
        const c = document.createElement('canvas'); c.width = 1680; c.height = 2376;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8;
        if (skin.map) skin.map.dispose(); skin.map = t; skin.needsUpdate = true; this.ask(); ok();
      };
      img.onerror = fail; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  /* 第 step 步、进度 t 时的折叠量。第 2 步只是预折一下再打开 */
  amount(s, step, t) {
    if (step === 1) return 0.3 * Math.sin(Math.PI * Math.min(1, t / 0.5));
    return step > s.step ? 1 : step < s.step ? 0 : s.A ? win(t, 0, 0.25) : s.win ? win(t, ...s.win) : win(t, 0.25, 0.95);
  }
  set(step, t) {
    this.step = step; this.time = t; const { w, h } = Net.PAGE; let low = Infinity;
    const cut = step ? 1 : win(t, 0.35, 0.95), flip = step > 1 ? 1 : step ? win(t, 0.55, 1) : 0;
    this.paper.opacity = step ? 0 : 1 - win(t, 0.05, 0.4); this.sheet.visible = this.paper.opacity > 0.01;
    this.kit.parts.forEach((p, i) => {
      const main = !i, show = main || (step === 0 ? cut < 0.98 : step >= p.show), c = p.center;
      /* 从平放在纸上的位置，移到立体成品的位置 */
      const [sx, sz] = this.spot(p.page), a = new T3.Vector3(sx + (c[0] - w / 2) * K, 0, sz + (h / 2 - c[1]) * K); a.multiplyScalar(main ? 1 - cut : 1 + cut);
      const home = mat(p.home), q1 = new T3.Quaternion().setFromRotationMatrix(home), b = new T3.Vector3(c[0], c[1], 0).applyMatrix4(home).multiplyScalar(K);
      const land = main ? flip : step ? 1 : 0, q = FLAT.clone().slerp(q1, land), o = a.lerp(b, land), k = !main && !step ? Math.max(1e-3, 1 - win(cut, 0.4, 1)) : 1;
      if (main && step === 1) o.y += Math.sin(Math.PI * flip) * 0.7;
      if (!main && step === p.show) o.add(new T3.Vector3(...p.from).multiplyScalar(K * (1 - win(t, 0.62, 1))));
      const M = new T3.Matrix4().compose(o, q, new T3.Vector3(K * k, K * k, K * k)).multiply(new T3.Matrix4().makeTranslation(-c[0], -c[1], 0));
      const F = Net.fold(p, arr(M), s => !main && step < p.show ? 0 : this.amount(s, step, main ? t : Math.min(1, t * 1.7)));
      this.nodes.filter(n => n.p === p).forEach(n => {
        const f = F.get(n.s); n.m = f; n.node.matrix.copy(mat(f)); n.node.matrixWorldNeedsUpdate = true; n.node.visible = show;
        if (main) n.s.q.forEach(v => { low = Math.min(low, Net.apply(f, v)[1]); });
      });
    });
    /* 先平放在桌上，折好以后再跟着新零件抬高 */
    const fix = this.kit.parts[0].low, now = Math.min(...this.kit.parts.filter((p, i) => !i || p.show < step).map(p => p.low)), next = Math.min(now, ...this.kit.parts.filter(p => p.show === step).map(p => p.low));
    this.model.position.y = step < 2 ? Math.max(0, -low) * (1 - flip) - Math.min(low, fix || low) * flip : this.kit.parts.some(p => p.show <= step) ? -(now + (next - now) * win(t, 0.4, 0.62)) : -low;
    this.mark(this.hot);
  }
  /* 用紫色粗线标出粘贴边和它要粘到的那条边 */
  mark(n) {
    this.hot = n; this.bars.forEach(b => { b.geometry.dispose(); this.model.remove(b); }); this.bars = [];
    const tab = this.kit.tabs.find(t => t.n === n), m = s => this.nodes.find(x => x.s === s).m;
    if (tab) [[tab.A, tab.a, tab.b], [tab.B, tab.ma, tab.mb]].forEach(([f, a, b]) => {
      const A = new T3.Vector3(...Net.apply(m(f), a)), B = new T3.Vector3(...Net.apply(m(f), b)), d = B.clone().sub(A), o = new T3.Mesh(new T3.CylinderGeometry(0.011, 0.011, d.length(), 10), this.glow);
      o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), d.normalize()); o.renderOrder = 9; this.model.add(o); this.bars.push(o);
    });
    this.ask();
  }
  /* 镜头跟着步骤走；用户自己转过之后，这一步里就不再抢 */
  frame() {
    const s = this.step || 0, last = s === this.kit.steps.length - 1, base = this.size, size = s < 2 ? [3.2 * Math.max(this.rows, this.cols * 0.72 / Math.min(1.5, this.camera.aspect)), 3][s] : Math.max(0.95, base * (s === 2 ? 1.6 : last && this.close ? 1.02 : last ? 1.2 : 1.3)), el = [1.2, 0.95][s] || (s === 2 ? 0.6 : 0.42), az = s ? 0.62 : 0, y = s < 2 ? 0 : this.tall * (s === 2 ? 0.3 : 0.46);
    const d = size / 2 / Math.tan(this.camera.fov * Math.PI / 360) * Math.max(1, 0.95 / this.camera.aspect) * 1.05;
    const [x, z] = s < 2 ? [0, 0] : this.mid;
    return { p: new T3.Vector3(x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(az) * Math.cos(el) * d), at: new T3.Vector3(x, y, z) };
  }
  look(now) {
    if (!this.kit) return; this.held = false; this.to = this.frame();
    if (now) { this.camera.position.copy(this.to.p); this.controls.target.copy(this.to.at); this.to = null; }
    this.ask();
  }
  glide() {
    if (!this.to || this.held) { this.to = null; return; }
    this.camera.position.lerp(this.to.p, 0.12); this.controls.target.lerp(this.to.at, 0.12);
    if (this.camera.position.distanceTo(this.to.p) < 0.01) this.to = null; else this.ask();
  }
}
window.Stage = Stage;
})();
