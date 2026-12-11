import test from 'node:test';
import assert from 'node:assert/strict';
import { createFFT, getPlan, fft1d, fftAxis, fft3d } from '../gravity/fft.js';
import { createRng } from '../rng.js';
import { close } from './helpers/close.js';

const rng = createRng('fft-test');
const rand = (n) => Float64Array.from({ length: n }, () => rng.range(-1, 1));

function naive1d(re, im, inverse) {
  const n = re.length,
    or = new Float64Array(n),
    oi = new Float64Array(n),
    sg = inverse ? 1 : -1;
  for (let k = 0; k < n; k++) {
    let sr = 0,
      si = 0;
    for (let j = 0; j < n; j++) {
      const ang = (sg * 2 * Math.PI * ((j * k) % n)) / n,
        c = Math.cos(ang),
        s = Math.sin(ang);
      sr += re[j] * c - im[j] * s;
      si += re[j] * s + im[j] * c;
    }
    or[k] = inverse ? sr / n : sr;
    oi[k] = inverse ? si / n : si;
  }
  return [or, oi];
}

test('plan: rejects non powers of two; cache returns one plan per size', () => {
  assert.throws(() => createFFT(12), /power of two/);
  assert.equal(getPlan(16), getPlan(16));
});

test('twiddles: accurate, exact at quarter turns, bit-reproducible', () => {
  for (const n of [8, 64, 1024]) {
    const p = createFFT(n);
    for (let j = 0; j < n / 2; j++) {
      close(p.cos[j], Math.cos((2 * Math.PI * j) / n), 1e-14, `cos ${n}/${j}`);
      close(p.sin[j], Math.sin((2 * Math.PI * j) / n), 1e-14, `sin ${n}/${j}`);
    }
    assert.equal(p.cos[n / 4], 0);
    assert.equal(p.sin[n / 4], 1);
    const q = createFFT(n);
    assert.deepEqual(p.cos, q.cos);
    assert.deepEqual(p.sin, q.sin);
  }
});

test('1D: matches the naive DFT, round-trips, Parseval', () => {
  for (const n of [1, 2, 4, 8, 16, 32, 64]) {
    const re = rand(n),
      im = rand(n),
      plan = getPlan(n);
    const r = re.slice(),
      i = im.slice();
    fft1d(plan, r, i);
    const [nr, ni] = naive1d(re, im, false);
    for (let k = 0; k < n; k++) {
      close(r[k], nr[k], 1e-12 * n, `re ${n}`);
      close(i[k], ni[k], 1e-12 * n, `im ${n}`);
    }
    let e0 = 0,
      e1 = 0;
    for (let k = 0; k < n; k++) {
      e0 += re[k] * re[k] + im[k] * im[k];
      e1 += r[k] * r[k] + i[k] * i[k];
    }
    close(e1, n * e0, 1e-12 * n * n, 'parseval');
    fft1d(plan, r, i, 0, 1, true);
    for (let k = 0; k < n; k++) {
      close(r[k], re[k], 1e-14);
      close(i[k], im[k], 1e-14);
    }
  }
});

test('strided/offset line leaves the other samples untouched', () => {
  const n = 16,
    re = new Float64Array(3 * n + 1).fill(7),
    im = new Float64Array(3 * n + 1).fill(7);
  const lr = rand(n),
    li = rand(n);
  for (let k = 0; k < n; k++) {
    re[1 + 3 * k] = lr[k];
    im[1 + 3 * k] = li[k];
  }
  fft1d(getPlan(n), re, im, 1, 3);
  const [nr, ni] = naive1d(lr, li, false);
  for (let k = 0; k < n; k++) {
    close(re[1 + 3 * k], nr[k], 1e-11);
    close(im[1 + 3 * k], ni[k], 1e-11);
  }
  for (let k = 0; k < re.length; k++) if ((k - 1) % 3 !== 0 || k < 1) assert.equal(re[k], 7);
});

test('3D: matches the naive 3D DFT, round-trips, delta → flat spectrum', () => {
  const dims = [4, 8, 2],
    N = 64;
  const re = rand(N),
    im = rand(N),
    r = re.slice(),
    i = im.slice();
  fft3d(r, i, dims);
  for (let kx = 0; kx < 4; kx++)
    for (let ky = 0; ky < 8; ky++)
      for (let kz = 0; kz < 2; kz++) {
        let sr = 0,
          si = 0;
        for (let jx = 0; jx < 4; jx++)
          for (let jy = 0; jy < 8; jy++)
            for (let jz = 0; jz < 2; jz++) {
              const ang = -2 * Math.PI * ((kx * jx) / 4 + (ky * jy) / 8 + (kz * jz) / 2);
              const c = Math.cos(ang),
                s = Math.sin(ang),
                idx = (jx * 8 + jy) * 2 + jz;
              sr += re[idx] * c - im[idx] * s;
              si += re[idx] * s + im[idx] * c;
            }
        const o = (kx * 8 + ky) * 2 + kz;
        close(r[o], sr, 1e-11);
        close(i[o], si, 1e-11);
      }
  fft3d(r, i, dims, true);
  for (let k = 0; k < N; k++) {
    close(r[k], re[k], 1e-13);
    close(i[k], im[k], 1e-13);
  }

  const dr = new Float64Array(N),
    di = new Float64Array(N);
  dr[(1 * 8 + 2) * 2 + 1] = 1;
  for (let ax = 0; ax < 3; ax++) fftAxis(dr, di, dims, ax);
  for (let k = 0; k < N; k++) close(dr[k] * dr[k] + di[k] * di[k], 1, 1e-13);
});
