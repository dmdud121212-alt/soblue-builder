/** 시드 고정 난수 (같은 seed → 같은 손떨림) */
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 닫힌 곡선용 부드러운 노이즈: t ∈ [0,1) → 대략 [-1,1] */
export function loopNoise(seed: number, octaves = 4) {
  const r = rng(seed);
  const terms = Array.from({ length: octaves }, (_, i) => ({
    k: i + 2,
    a: 1 / (i + 1.3),
    p: r() * Math.PI * 2,
  }));
  const norm = terms.reduce((s, t) => s + t.a, 0);
  return (t: number) => terms.reduce((s, x) => s + x.a * Math.sin(x.k * Math.PI * 2 * t + x.p), 0) / norm;
}

let counter = 0;
export function uid(prefix = 'e') {
  counter = (counter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function randomSeed() {
  return Math.floor(Math.random() * 1e9);
}
