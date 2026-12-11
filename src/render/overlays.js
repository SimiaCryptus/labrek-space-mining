import * as THREE from 'three';

export class Overlays {
  constructor(scene) {
    this.scene = scene;
    this.sunColor = new THREE.Color();
    this.wColor = new THREE.Color();
    this.lColor = new THREE.Color();
    this.velColor = new THREE.Color();
    this.sun = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0.3, 0.2).normalize(),
      new THREE.Vector3(),
      40
    );
    scene.add(this.sun);
    this.wArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1);
    this.lArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1);
    scene.add(this.wArrow, this.lArrow);
    this.vel = [];
    this.show = { axes: false, vel: false };
  }
  applyPalette(p) {
    this.sunColor.setRGB(p.warning[0], p.warning[1], p.warning[2]);
    this.wColor.setRGB(p.success[0], p.success[1], p.success[2]);
    this.lColor.setRGB(p.overlayMomentum[0], p.overlayMomentum[1], p.overlayMomentum[2]);
    this.velColor.setRGB(p.overlayVel[0], p.overlayVel[1], p.overlayVel[2]);
    this.sun.setColor(this.sunColor);
    this.wArrow.setColor(this.wColor);
    this.lArrow.setColor(this.lColor);
    for (const a of this.vel) a.setColor(this.velColor);
  }
  update(snap, sel, origin) {
    const hud = snap.hud;
    this.wArrow.visible = this.lArrow.visible = this.show.axes && !!hud;
    if (hud && this.show.axes) {
      const w = new THREE.Vector3(...hud.w),
        Lv = new THREE.Vector3(...hud.L);
      const r = hud.rad * 1.4;
      if (w.length() > 0) {
        this.wArrow.setDirection(w.clone().normalize());
        this.wArrow.setLength(r);
      }
      if (Lv.length() > 0) {
        this.lArrow.setDirection(Lv.clone().normalize());
        this.lArrow.setLength(r * 0.8);
      }
    }
    for (const a of this.vel) this.scene.remove(a);
    this.vel = [];
    if (this.show.vel && sel) {
      for (const c of snap.clusters) {
        const dv = new THREE.Vector3(c.V[0] - sel.V[0], c.V[1] - sel.V[1], c.V[2] - sel.V[2]);
        const l = dv.length();
        if (l < 1e-6) continue;
        const a = new THREE.ArrowHelper(
          dv.normalize(),
          new THREE.Vector3(c.X[0] - origin[0], c.X[1] - origin[1], c.X[2] - origin[2]),
          Math.min(30, 2 + l * 100),
          this.velColor.getHex()
        );
        this.scene.add(a);
        this.vel.push(a);
      }
    }
  }
}
