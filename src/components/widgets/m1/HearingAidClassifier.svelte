<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import ClassRegions from './ClassRegions.svelte';
  import { rng } from '../../../lib/math/rng';

  /**
   * M1.12: two acoustic features, two classes (speech, music), four classifiers. Synthetic data shaped
   * like the case study: smooth models generalise, the very flexible ones memorise the training set.
   */
  type P = [number, number];
  const gen = (n: number, seed: number) => {
    const g = rng(seed);
    const speech: P[] = [];
    const music: P[] = [];
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? [-1.1, -0.6] : [-0.3, 0.9];
      speech.push([s[0]! + 0.55 * g.normal(), s[1]! + 0.55 * g.normal()]);
      const tm = -1 + 2 * g.uniform();
      music.push([0.9 + 0.6 * tm + 0.35 * g.normal(), -0.9 * tm * tm + 0.5 + 0.35 * g.normal()]);
    }
    return { speech, music };
  };
  const train = gen(40, 3);
  const test = gen(150, 4);
  const trainX: P[] = [...train.speech, ...train.music];
  const trainY = [...train.speech.map(() => 0), ...train.music.map(() => 1)];

  type Model = 'gauss1' | 'gauss10' | 'nn1' | 'tuned';
  let model = $state<Model>('gauss1');

  const d2 = (a: P, b: P) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  // one Gaussian per class (full covariance)
  const gaussFit = (pts: P[]) => {
    const n = pts.length;
    const m: P = [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
    let a = 0, b = 0, c = 0;
    for (const p of pts) {
      a += (p[0] - m[0]) ** 2;
      b += (p[0] - m[0]) * (p[1] - m[1]);
      c += (p[1] - m[1]) ** 2;
    }
    a /= n; b /= n; c /= n;
    const det = a * c - b * b;
    return (x: P) => {
      const u = x[0] - m[0], v = x[1] - m[1];
      return -0.5 * (c * u * u - 2 * b * u * v + a * v * v) / det - 0.5 * Math.log(det);
    };
  };
  // ten narrow Gaussians per class at k-means centres
  const kmeans = (pts: P[], k: number) => {
    const g = rng(9);
    let cs: P[] = Array.from({ length: k }, () => pts[Math.floor(g.uniform() * pts.length)]!);
    for (let it = 0; it < 25; it++) {
      const groups: P[][] = cs.map(() => []);
      for (const p of pts) groups[cs.reduce((bi, c, i) => (d2(p, c) < d2(p, cs[bi]!) ? i : bi), 0)]!.push(p);
      cs = groups.map((gr, i) => (gr.length ? [gr.reduce((s, p) => s + p[0], 0) / gr.length, gr.reduce((s, p) => s + p[1], 0) / gr.length] : cs[i]!));
    }
    return cs;
  };
  const mixFit = (pts: P[]) => {
    const cs = kmeans(pts, 10);
    const s2 = 0.04;
    return (x: P) => Math.log(cs.reduce((s, c) => s + Math.exp(-d2(x, c) / (2 * s2)), 0) + 1e-300);
  };
  const knn = (k: number) => (x: P) => {
    const idx = trainX.map((p, i) => [d2(p, x), i] as [number, number]).sort((a, b) => a[0] - b[0]).slice(0, k);
    return idx.reduce((s, [, i]) => s + trainY[i]!, 0) / k > 0.5 ? 1 : 0;
  };
  const classifiers: Record<Model, (x: P) => number> = {
    gauss1: (() => {
      const f0 = gaussFit(train.speech), f1 = gaussFit(train.music);
      return (x: P) => (f1(x) > f0(x) ? 1 : 0);
    })(),
    gauss10: (() => {
      const f0 = mixFit(train.speech), f1 = mixFit(train.music);
      return (x: P) => (f1(x) > f0(x) ? 1 : 0);
    })(),
    nn1: knn(1),
    tuned: knn(15),
  };
  const acc = (f: (x: P) => number, pts: { speech: P[]; music: P[] }) =>
    (pts.speech.filter((p) => f(p) === 0).length + pts.music.filter((p) => f(p) === 1).length) / (pts.speech.length + pts.music.length);
  const scores = Object.fromEntries((Object.keys(classifiers) as Model[]).map((k) => [k, { train: acc(classifiers[k], train), test: acc(classifiers[k], test) }])) as Record<
    Model,
    { train: number; test: number }
  >;
  const pct = (v: number) => `${Math.round(v * 100)} %`;
</script>

<Widget title="Hearing-aid classifier: smooth or memorised?" onreset={() => (model = 'gauss1')}>
  <div class="mx-auto max-w-2xl">
    <Plot x={[-2.5, 2.5]} y={[-2.2, 2.4]} width={560} height={420} xLabel="feature 1 (e.g. spectral centre of gravity)" yLabel="feature 2" label="Training points of two classes and the decision regions of the chosen classifier">
      <ClassRegions f={classifiers[model]} />
      <Dots points={train.speech} concept="data" r={4} />
      <Dots points={train.music} concept="data" r={4} hollow />
    </Plot>
  </div>
  {#snippet controls()}
    <Segmented
      label="Classifier"
      bind:value={model}
      options={[
        { value: 'gauss1', label: '1 Gaussian per class' },
        { value: 'gauss10', label: '10 Gaussians per class' },
        { value: 'nn1', label: '1-nearest neighbour' },
        { value: 'tuned', label: 'tuned (15-nearest)' },
      ]}
    />
  {/snippet}
  {#snippet caption()}
    Training accuracy <span class="font-mono font-semibold">{pct(scores[model].train)}</span>, test accuracy
    <span class="font-mono font-semibold">{pct(scores[model].test)}</span> (on 300 new points). Filled dots: speech; hollow dots: music; the shaded region is
    classified as music. The flexible models carve out islands around single training points – perfect on the training set, worse on new sounds. The data
    are synthetic.
  {/snippet}
</Widget>
