// Static-face stress solve (physics.md §A.7.2).
//   1. residual force each voxel must receive from its neighbours: f = m(a − g) − F_ext,
//      with rigid-mode projection so Σf = 0 and Σ r×f = 0
//   2. BFS spanning-tree solution as a cold start (an exact equilibrium on a tree)
//   3. Jacobi-PCG on the face Laplacian  L Ψ = f  (three scalar systems) → minimum-compliance forces
//   4. unilateral correction for STICK faces (weaken, re-solve, up to K_u times)
//   5. per-face σ_n / τ → ratio, fatigue, failure candidates
// Known placeholders: self-gravity is the uniform-sphere interior field (grid sampling lands with
// gravity/pmGrid.js); per-call allocation (a pooled arena comes with the performance pass).
import { m3 } from './math.js';
import { FS, AXIS_DIR, staticFailure, faceRatio, applyFatigue } from './faces.js';
import { worldInvInertia } from './clusters.js';
import { accelAt } from './gravity/direct.js';

const WEAKEN = 1e-3;
const _R = new Float64Array(9),
  _Ii = new Float64Array(9);
const _t = new Float64Array(3),
  _a = new Float64Array(3),
  _g = new Float64Array(3),
  _x = new Float64Array(3);

function lapMul(nf, la, lb, lk, x, y) {
  y.fill(0);
  for (let e = 0; e < nf; e++) {
    const d = lk[e] * (x[la[e]] - x[lb[e]]);
    y[la[e]] += d;
    y[lb[e]] -= d;
  }
}

// Jacobi-preconditioned CG on a (consistent, singular) graph Laplacian. x holds the initial guess.
function pcg(n, nf, la, lb, lk, diag, b, x, maxIter, tol, floor) {
  let bb = 0;
  for (let i = 0; i < n; i++) bb += b[i] * b[i];
  if (!(bb > floor)) {
    x.fill(0);
    return 0;
  }
  const r = new Float64Array(n),
    z = new Float64Array(n),
    p = new Float64Array(n),
    Ap = new Float64Array(n);
  lapMul(nf, la, lb, lk, x, Ap);
  let rr = 0;
  for (let i = 0; i < n; i++) {
    r[i] = b[i] - Ap[i];
    rr += r[i] * r[i];
  }
  const tol2 = tol * tol * bb;
  if (rr <= tol2) return 0;
  let rz = 0;
  for (let i = 0; i < n; i++) {
    z[i] = diag[i] > 0 ? r[i] / diag[i] : 0;
    p[i] = z[i];
    rz += r[i] * z[i];
  }
  let it = 0;
  for (; it < maxIter; it++) {
    lapMul(nf, la, lb, lk, p, Ap);
    let pAp = 0;
    for (let i = 0; i < n; i++) pAp += p[i] * Ap[i];
    if (!(pAp > 0)) break;
    const al = rz / pAp;
    rr = 0;
    for (let i = 0; i < n; i++) {
      x[i] += al * p[i];
      r[i] -= al * Ap[i];
      rr += r[i] * r[i];
    }
    if (rr <= tol2) {
      it++;
      break;
    }
    let rzn = 0;
    for (let i = 0; i < n; i++) {
      z[i] = diag[i] > 0 ? r[i] / diag[i] : 0;
      rzn += r[i] * z[i];
    }
    const be = rzn / rz;
    rz = rzn;
    for (let i = 0; i < n; i++) p[i] = z[i] + be * p[i];
  }
  return it;
}

// Returns { cands, maxRatio, residual, iters, faces }. Candidates are
// { face, r, to, reason, cluster }; the caller ranks, rate-limits and applies them.
export function evaluateStress(world, c, opts = {}) {
  const V = world.voxels,
    F = world.faces,
    P = world.params,
    n = c.voxels.length;
  const out = { cands: [], maxRatio: 0, residual: 0, iters: 0, faces: 0 };
  if (n < 2) return out;

  // --- static faces of this cluster (each listed once, from its canonical `a` voxel) ---
  const fid = [];
  for (let i = 0; i < n; i++) {
    const v = c.voxels[i];
    for (let s = 0; s < 6; s++) {
      const f = F.vface[6 * v + s];
      if (f < 0 || F.a[f] !== v) continue;
      const st = F.state[f];
      if (st !== FS.BONDED && st !== FS.STICK) continue;
      if (V.cluster[F.b[f]] !== c.id) continue;
      fid.push(f);
    }
  }
  const nf = fid.length;
  out.faces = nf;
  if (!nf) return out;

  m3.fromQuat(_R, c.q);
  const la = new Int32Array(nf),
    lb = new Int32Array(nf),
    lk = new Float64Array(nf),
    nrm = new Float64Array(3 * nf);
  for (let e = 0; e < nf; e++) {
    const f = fid[e],
      d = AXIS_DIR[F.axis[f]];
    la[e] = V.slot[F.a[f]];
    lb[e] = V.slot[F.b[f]];
    lk[e] = F.k[f] > 1e-9 ? F.k[f] : 1e-9;
    _t[0] = d[0];
    _t[1] = d[1];
    _t[2] = d[2];
    m3.mulV(_a, _R, _t);
    nrm[3 * e] = _a[0];
    nrm[3 * e + 1] = _a[1];
    nrm[3 * e + 2] = _a[2];
  }

  // --- residual forces (inertial accelerations and real forces only) ---
  const r = new Float64Array(3 * n);
  const fx = new Float64Array(n),
    fy = new Float64Array(n),
    fz = new Float64Array(n);
  m3.mulV(_t, _R, c.wb);
  const w0 = _t[0],
    w1 = _t[1],
    w2 = _t[2];
  const A = c.A,
    al = c.alpha,
    M = c.M,
    s = c.s;
  const grav = P.gravity !== false;
  const kSelf = grav ? (-P.Geff * M) / (c.rad * c.rad * c.rad) : 0;
  let eF0 = 0,
    eF1 = 0,
    eF2 = 0,
    eT0 = 0,
    eT1 = 0,
    eT2 = 0,
    best = Infinity,
    root = 0;
  for (let i = 0; i < n; i++) {
    const v = c.voxels[i];
    _x[0] = V.px[v] - s[0];
    _x[1] = V.py[v] - s[1];
    _x[2] = V.pz[v] - s[2];
    m3.mulV(_a, _R, _x);
    const r0 = _a[0],
      r1 = _a[1],
      r2 = _a[2];
    r[3 * i] = r0;
    r[3 * i + 1] = r1;
    r[3 * i + 2] = r2;
    const d2 = r0 * r0 + r1 * r1 + r2 * r2;
    if (d2 < best) {
      best = d2;
      root = i;
    }
    const c0 = w1 * r2 - w2 * r1,
      c1 = w2 * r0 - w0 * r2,
      c2 = w0 * r1 - w1 * r0; // ω × r
    let a0 = A[0] + (al[1] * r2 - al[2] * r1) + (w1 * c2 - w2 * c1);
    let a1 = A[1] + (al[2] * r0 - al[0] * r2) + (w2 * c0 - w0 * c2);
    let a2 = A[2] + (al[0] * r1 - al[1] * r0) + (w0 * c1 - w1 * c0);
    if (grav) {
      _x[0] = c.X[0] + r0;
      _x[1] = c.X[1] + r1;
      _x[2] = c.X[2] + r2;
      accelAt(world, _x, _g, c.id);
      a0 -= _g[0] + kSelf * r0;
      a1 -= _g[1] + kSelf * r1;
      a2 -= _g[2] + kSelf * r2;
    }
    const m = V.mass[v],
      j = 3 * v;
    const f0 = m * a0 - V.fext[j] - V.fcon[j];
    const f1 = m * a1 - V.fext[j + 1] - V.fcon[j + 1];
    const f2 = m * a2 - V.fext[j + 2] - V.fcon[j + 2];
    fx[i] = f0;
    fy[i] = f1;
    fz[i] = f2;
    eF0 += f0;
    eF1 += f1;
    eF2 += f2;
    eT0 += r1 * f2 - r2 * f1;
    eT1 += r2 * f0 - r0 * f2;
    eT2 += r0 * f1 - r1 * f0;
  }
  // rigid-mode projection
  worldInvInertia(_Ii, c);
  _a[0] = eT0;
  _a[1] = eT1;
  _a[2] = eT2;
  m3.mulV(_t, _Ii, _a);
  const k0 = _t[0],
    k1 = _t[1],
    k2 = _t[2],
    iM = 1 / M;
  for (let i = 0; i < n; i++) {
    const m = V.mass[c.voxels[i]],
      r0 = r[3 * i],
      r1 = r[3 * i + 1],
      r2 = r[3 * i + 2];
    fx[i] -= m * (eF0 * iM + (k1 * r2 - k2 * r1));
    fy[i] -= m * (eF1 * iM + (k2 * r0 - k0 * r2));
    fz[i] -= m * (eF2 * iM + (k0 * r1 - k1 * r0));
  }

  // --- static graph (CSR) and BFS tree ---
  const start = new Int32Array(n + 1);
  for (let e = 0; e < nf; e++) {
    start[la[e] + 1]++;
    start[lb[e] + 1]++;
  }
  for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const fillp = start.slice(0, n),
    adjN = new Int32Array(2 * nf),
    adjE = new Int32Array(2 * nf);
  for (let e = 0; e < nf; e++) {
    let p = fillp[la[e]]++;
    adjN[p] = lb[e];
    adjE[p] = e;
    p = fillp[lb[e]]++;
    adjN[p] = la[e];
    adjE[p] = e;
  }
  const comp = new Int32Array(n).fill(-1),
    parent = new Int32Array(n).fill(-1);
  const pedge = new Int32Array(n).fill(-1),
    order = new Int32Array(n);
  let no = 0,
    nc = 0;
  const bfs = (sd) => {
    comp[sd] = nc;
    order[no++] = sd;
    for (let h = no - 1; h < no; h++) {
      const u = order[h];
      for (let p = start[u]; p < start[u + 1]; p++) {
        const w = adjN[p];
        if (comp[w] < 0) {
          comp[w] = nc;
          parent[w] = u;
          pedge[w] = adjE[p];
          order[no++] = w;
        }
      }
    }
    nc++;
  };
  bfs(root);
  for (let i = 0; i < n; i++) if (comp[i] < 0) bfs(i);

  // per-component solvability: Σf = 0 on every connected component
  const cs = new Float64Array(3 * nc),
    cn = new Int32Array(nc);
  for (let i = 0; i < n; i++) {
    const k = comp[i];
    cn[k]++;
    cs[3 * k] += fx[i];
    cs[3 * k + 1] += fy[i];
    cs[3 * k + 2] += fz[i];
  }
  for (let i = 0; i < n; i++) {
    const k = comp[i];
    fx[i] -= cs[3 * k] / cn[k];
    fy[i] -= cs[3 * k + 1] / cn[k];
    fz[i] -= cs[3 * k + 2] / cn[k];
  }

  // tree cold start: Ψ_n = Ψ_parent + (subtree force sum) / k_face
  const sx = fx.slice(),
    sy = fy.slice(),
    sz = fz.slice();
  for (let k = n - 1; k >= 0; k--) {
    const u = order[k],
      p = parent[u];
    if (p >= 0) {
      sx[p] += sx[u];
      sy[p] += sy[u];
      sz[p] += sz[u];
    }
  }
  const px = new Float64Array(n),
    py = new Float64Array(n),
    pz = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const u = order[k],
      p = parent[u];
    if (p < 0) continue;
    const ik = 1 / lk[pedge[u]];
    px[u] = px[p] + sx[u] * ik;
    py[u] = py[p] + sy[u] * ik;
    pz[u] = pz[p] + sz[u] * ik;
  }

  // --- PCG with unilateral correction ---
  let ff = 0;
  for (let i = 0; i < n; i++) ff += fx[i] * fx[i] + fy[i] * fy[i] + fz[i] * fz[i];
  const floor = 1e-20 * ff;
  const diag = new Float64Array(n),
    weak = new Uint8Array(nf);
  const sn = new Float64Array(nf),
    tau = new Float64Array(nf),
    Fl = new Float64Array(3 * nf);
  let iters = 0;
  for (let pass = 0; ; pass++) {
    diag.fill(0);
    for (let e = 0; e < nf; e++) {
      diag[la[e]] += lk[e];
      diag[lb[e]] += lk[e];
    }
    iters += pcg(n, nf, la, lb, lk, diag, fx, px, P.Ks, P.stressTol, floor);
    iters += pcg(n, nf, la, lb, lk, diag, fy, py, P.Ks, P.stressTol, floor);
    iters += pcg(n, nf, la, lb, lk, diag, fz, pz, P.Ks, P.stressTol, floor);
    let changed = false;
    for (let e = 0; e < nf; e++) {
      const f = fid[e],
        a = la[e],
        b = lb[e];
      const q0 = lk[e] * (px[a] - px[b]),
        q1 = lk[e] * (py[a] - py[b]),
        q2 = lk[e] * (pz[a] - pz[b]);
      Fl[3 * e] = q0;
      Fl[3 * e + 1] = q1;
      Fl[3 * e + 2] = q2;
      const fn = q0 * nrm[3 * e] + q1 * nrm[3 * e + 1] + q2 * nrm[3 * e + 2];
      const t0 = q0 - fn * nrm[3 * e],
        t1 = q1 - fn * nrm[3 * e + 1],
        t2 = q2 - fn * nrm[3 * e + 2];
      sn[e] = -fn / F.area[f];
      tau[e] = Math.sqrt(t0 * t0 + t1 * t1 + t2 * t2) / F.area[f];
      if (pass < P.Ku && F.state[f] === FS.STICK && !weak[e] && sn[e] < -P.epsSigma) {
        weak[e] = 1;
        lk[e] *= WEAKEN;
        changed = true;
      }
    }
    if (!changed) break;
  }
  out.iters = iters;

  // equilibrium residual ‖LΨ − f‖ / ‖f‖
  {
    const y = new Float64Array(n);
    let res2 = 0;
    for (const [b, x] of [
      [fx, px],
      [fy, py],
      [fz, pz],
    ]) {
      lapMul(nf, la, lb, lk, x, y);
      for (let i = 0; i < n; i++) {
        const d = y[i] - b[i];
        res2 += d * d;
      }
    }
    out.residual = ff > 0 ? Math.sqrt(res2 / ff) : 0;
  }

  // --- classification ---
  const dtE = opts.dt !== undefined ? opts.dt : P.dt;
  for (let e = 0; e < nf; e++) {
    const f = fid[e];
    F.F[3 * f] = Fl[3 * e];
    F.F[3 * f + 1] = Fl[3 * e + 1];
    F.F[3 * f + 2] = Fl[3 * e + 2];
    const st = F.state[f];
    const rt = faceRatio(st, F.coh[f], F.ten[f], F.mus[f], F.dmg[f], sn[e], tau[e]);
    F.ratio[f] = rt;
    if (rt > out.maxRatio) out.maxRatio = rt;
    const fail = staticFailure(
      st,
      F.coh[f],
      F.ten[f],
      F.mus[f],
      F.dmg[f],
      sn[e],
      tau[e],
      P.epsSigma
    );
    applyFatigue(world, f, rt, dtE);
    if (fail) out.cands.push({ face: f, r: rt, to: fail.to, reason: fail.reason, cluster: c.id });
  }
  return out;
}
