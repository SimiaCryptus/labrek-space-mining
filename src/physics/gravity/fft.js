// Radix-2 FFT with deterministic twiddles (physics.md §A.7.3.5). No Math.sin/cos: principal roots
// come from half-angle recursion (sqrt only), and the table entries are products of at most log2(n)
// of them, so results are bit-identical across engines.
// Not yet implemented: two-real packing (2× on the forward pass). The 3D transform is exposed one
// axis at a time (fftAxis) so a resumable gravity job can advance pass by pass.

// PR[k] = [cos, sin] of 2π / 2^k  (k ≥ 1)
const PR = [null, [-1, 0], [0, 1]];
function principalRoot(k) {
  while (PR.length <= k) {
    const [c, s] = PR[PR.length - 1];
    const c2 = Math.sqrt((1 + c) / 2);
    PR.push([c2, s / (2 * c2)]);
  }
  return PR[k];
}

// plan.cos[j], plan.sin[j] = cos/sin(2π j / n) for j < n/2. Forward transform uses e^{−iθ}.
export function createFFT(n) {
  if (!(n >= 1) || (n & (n - 1)) !== 0) throw new Error('fft size must be a power of two');
  let logn = 0;
  while (1 << logn < n) logn++;
  const rev = new Int32Array(n);
  for (let i = 1; i < n; i++) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) << (logn - 1));
  const half = n >> 1,
    cos = new Float64Array(half > 0 ? half : 1),
    sin = new Float64Array(half > 0 ? half : 1);
  cos[0] = 1;
  sin[0] = 0;
  for (let j = 1; j < half; j++) {
    const low = j & -j,
      prev = j - low;
    let b = 0;
    while (1 << b < low) b++;
    const [rc, rs] = principalRoot(logn - b); // root of order n / low
    const pc = cos[prev],
      ps = sin[prev];
    cos[j] = pc * rc - ps * rs;
    sin[j] = ps * rc + pc * rs;
  }
  return { n, logn, rev, cos, sin };
}

const plans = new Map();
export function getPlan(n) {
  let p = plans.get(n);
  if (!p) {
    p = createFFT(n);
    plans.set(n, p);
  }
  return p;
}

// In-place transform of the line re/im[off + k·stride], k < n. Inverse is scaled by 1/n.
export function fft1d(plan, re, im, off = 0, stride = 1, inverse = false) {
  const n = plan.n;
  if (n < 2) return;
  const rev = plan.rev,
    tc = plan.cos,
    ts = plan.sin;
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      const p = off + i * stride,
        q = off + j * stride;
      const tr = re[p],
        ti = im[p];
      re[p] = re[q];
      im[p] = im[q];
      re[q] = tr;
      im[q] = ti;
    }
  }
  const sg = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const hl = len >> 1,
      step = n / len;
    for (let i = 0; i < n; i += len) {
      for (let j = 0; j < hl; j++) {
        const wr = tc[j * step],
          wi = sg * ts[j * step];
        const p = off + (i + j) * stride,
          q = off + (i + j + hl) * stride;
        const xr = re[q] * wr - im[q] * wi,
          xi = re[q] * wi + im[q] * wr;
        re[q] = re[p] - xr;
        im[q] = im[p] - xi;
        re[p] += xr;
        im[p] += xi;
      }
    }
  }
  if (inverse) {
    const s = 1 / n;
    for (let i = 0; i < n; i++) {
      const p = off + i * stride;
      re[p] *= s;
      im[p] *= s;
    }
  }
}

// One axis of a 3D transform. Layout: index = (ix·ny + iy)·nz + iz.
export function fftAxis(re, im, dims, axis, inverse = false) {
  const nx = dims[0],
    ny = dims[1],
    nz = dims[2],
    plan = getPlan(dims[axis]);
  if (axis === 2) {
    for (let l = 0; l < nx * ny; l++) fft1d(plan, re, im, l * nz, 1, inverse);
  } else if (axis === 1) {
    for (let ix = 0; ix < nx; ix++)
      for (let iz = 0; iz < nz; iz++) fft1d(plan, re, im, ix * ny * nz + iz, nz, inverse);
  } else {
    for (let iy = 0; iy < ny; iy++)
      for (let iz = 0; iz < nz; iz++) fft1d(plan, re, im, iy * nz + iz, ny * nz, inverse);
  }
}

export function fft3d(re, im, dims, inverse = false) {
  for (let ax = 0; ax < 3; ax++) fftAxis(re, im, dims, ax, inverse);
}
