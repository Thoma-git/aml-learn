<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import { unitUrl } from '../../../lib/urls';

  /**
   * M5.11: the nine tools as a strip. Selecting a tool shows its recipe, a one-line intuition and where it
   * is worked out. The two key links (KKT → support vectors, dual → kernel trick) are drawn as arcs.
   */
  interface Tool {
    name: string;
    unit: string;
    idea: string;
    steps: string[];
    examples: string;
  }
  const TOOLS: Tool[] = [
    {
      name: 'Lagrange multipliers',
      unit: 'M5.2',
      idea: 'At the optimum a level line of f only touches the constraint: ∇f is a combination of the constraint gradients.',
      steps: ['Write min or max f s.t. gᵢ(w) = 0.', 'Form L = f + Σᵢ λᵢgᵢ.', 'Solve ∇_w L = 0 for w in terms of λ.', 'Plug w(λ) into gᵢ(w) = 0 to fix λ.', 'Evaluate f at every candidate; keep the best.'],
      examples: 'one equality constraint; 3x + 4y on a circle',
    },
    {
      name: 'Primal and dual',
      unit: 'M5.3',
      idea: 'Multipliers are prices for violating constraints; each choice of prices gives a lower bound θ on p*.',
      steps: ['Standard form: min, gᵢ = 0, hⱼ ≤ 0.', 'One multiplier per constraint: λᵢ ∈ ℝ, αⱼ ≥ 0.', 'Minimise L over w (∇_w L = 0).', 'A variable entering L linearly: its coefficient must vanish – a dual constraint.', 'Plug w(λ, α) back in: θ(λ, α).', 'Maximise θ over λ and α ≥ 0.'],
      examples: 'dual functions by hand; the LP dual; projection onto ellipsoids',
    },
    {
      name: 'Weak and strong duality',
      unit: 'M5.4',
      idea: 'd* ≤ p* always; for convex problems with a little room inside the feasible set, d* = p*.',
      steps: ['Convexity: f and hⱼ convex, gᵢ affine.', 'Find a strictly feasible point (scale a feasible one, or take a centre point).', 'Affine constraints need plain feasibility only.', 'Conclude d* = p*: you may solve the dual instead.'],
      examples: 'true or false on duality; strong duality without an attained primal',
    },
    {
      name: 'KKT conditions',
      unit: 'M5.4',
      idea: 'A wall you do not touch exerts no force; a wall that pushes must be touched.',
      steps: ['Check convexity and Slater.', 'Write L and the four conditions.', 'Case split: αⱼ = 0 or hⱼ(w) = 0.', 'Drop cases that violate hⱼ ≤ 0 or αⱼ ≥ 0.', 'A surviving solution is optimal (by convexity).'],
      examples: 'KKT case split; budget allocation',
    },
    {
      name: 'Hard-margin SVM',
      unit: 'M5.5',
      idea: 'Fix the scale on the closest points; then the widest street is the smallest ‖w‖.',
      steps: ['Width via the closest points: 2m = |wᵀx₊ − wᵀx₋|/‖w‖.', 'Rescale so that wᵀx± + w₀ = ±1.', 'max 2/‖w‖ ⟺ min ½‖w‖².', 'Slater: scale a feasible (w, w₀) by c > 1.'],
      examples: 'the street width is the distance between the convex hulls',
    },
    {
      name: 'SVM dual',
      unit: 'M5.6',
      idea: 'w* is a weighted sum of training points; only points on the edge of the street get weight.',
      steps: ['Support vectors: αᵢ* > 0.', 'w* = Σ αᵢ*yᵢxᵢ over them.', 'w₀* = y_s − w*ᵀx_s for a support vector (average them).', 'Predict sign(w*ᵀx + w₀*).'],
      examples: 'hard-margin SVM on two points',
    },
    {
      name: 'Soft-margin SVM',
      unit: 'M5.7',
      idea: 'C is the exchange rate between a wide street and few violations.',
      steps: ['w* = Σ αᵢ*yᵢxᵢ over all αᵢ* > 0.', 'Intercept from free support vectors, 0 < α_s* < C.', 'Read the point types: α = 0 outside, 0 < α < C on the margin, α = C violators.', 'Predict sign(w*ᵀx + w₀*).'],
      examples: 'the ν-SVM',
    },
    {
      name: 'Kernels',
      unit: 'M5.8',
      idea: 'A kernel is a similarity; the prediction is a weighted vote of the support vectors.',
      steps: ['Valid ⟺ symmetric and every Gram matrix PSD.', 'Prove it: find φ, or build from known kernels.', 'Disprove it: a Gram matrix with a negative eigenvalue.', 'Replace xᵢᵀxⱼ by K(xᵢ, xⱼ) in the dual and in prediction.'],
      examples: 'the all-subsets kernel; a kernel nearest-centroid classifier',
    },
    {
      name: 'Maximum entropy',
      unit: 'M6.4',
      idea: 'With nothing known but normalisation, KKT gives the uniform distribution.',
      steps: ['Minimise Σ pᵢ log pᵢ s.t. Σ pᵢ = 1, pᵢ ≥ 0.', 'log pᵢ forces pᵢ > 0, so every αᵢ = 0.', 'Stationarity: log pᵢ + 1 + λ = 0 for all i.', 'Hence pᵢ = 1/n, H = log n.'],
      examples: 'maximum-entropy Lagrangian and the uniform optimum',
    },
  ];
  let sel = $state(3);
  const cur = $derived(TOOLS[sel]!);
  const STEP = 100 / TOOLS.length;
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') sel = Math.min(sel + 1, TOOLS.length - 1);
    else if (e.key === 'ArrowLeft') sel = Math.max(sel - 1, 0);
    else return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[sel]?.focus();
  }
</script>

<Widget title="The convex-optimisation toolkit as a chain" onreset={() => (sel = 3)}>
  <svg viewBox="0 0 900 46" class="block h-auto w-full" aria-hidden="true">
    <!-- KKT (3) → SVM dual (5); SVM dual (5) → kernels (7) -->
    <path d={`M${(3.5 * 900) / 9},40 C${(3.5 * 900) / 9},4 ${(5.5 * 900) / 9},4 ${(5.5 * 900) / 9},40`} fill="none" stroke="var(--c-est)" stroke-width="2" />
    <text x={(4.5 * 900) / 9} y="12" text-anchor="middle" class="fill-[var(--c-est-ink)] text-[11px] font-semibold">complementary slackness → support vectors</text>
    <path d={`M${(5.5 * 900) / 9},40 C${(5.5 * 900) / 9},10 ${(7.5 * 900) / 9},10 ${(7.5 * 900) / 9},40`} fill="none" stroke="var(--c-est)" stroke-width="2" stroke-dasharray="6 4" />
    <text x={(6.5 * 900) / 9} y="26" text-anchor="middle" class="fill-[var(--c-est-ink)] text-[11px] font-semibold">only xᵢᵀxⱼ → kernel trick</text>
  </svg>
  <div role="tablist" aria-label="Tools" class="grid grid-cols-3 gap-1 sm:grid-cols-9">
    {#each TOOLS as t, i (t.name)}
      <button
        type="button"
        role="tab"
        aria-selected={sel === i}
        tabindex={sel === i ? 0 : -1}
        onclick={() => (sel = i)}
        onkeydown={key}
        class={`rounded-md border px-1.5 py-2 text-xs leading-tight ${sel === i ? 'border-link bg-surface-2 font-semibold' : 'border-border text-muted hover:text-text'}`}
      >
        <span class="block font-mono text-[10px]">{i + 1}</span>{t.name}
      </button>
    {/each}
  </div>
  <div role="tabpanel" class="mt-3 rounded-lg border border-border p-3 text-sm" aria-label={cur.name}>
    <p class="font-semibold">{cur.name}</p>
    <p class="mt-1 italic">{cur.idea}</p>
    <ol class="mt-2 list-decimal pl-5">
      {#each cur.steps as s (s)}<li>{s}</li>{/each}
    </ol>
    <p class="mt-2 text-muted">
      Recipe and proofs: <a href={unitUrl(cur.unit)} class="text-link underline">{cur.unit}</a>; worked examples there: {cur.examples}.
    </p>
  </div>
  {#snippet caption()}
    Each tool builds on the one before. The two arcs are the links that matter most: complementary slackness makes the SVM solution sparse, and the dual's inner products
    open the door to kernels. Use the arrow keys to move along the chain.
  {/snippet}
</Widget>
