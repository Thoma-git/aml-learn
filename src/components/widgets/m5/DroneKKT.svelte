<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Plot from '../../plot/Plot.svelte';
  import Line from '../../plot/Line.svelte';
  import Dots from '../../plot/Dots.svelte';
  import Handle from '../../plot/Handle.svelte';
  import Arrow from '../../plot/Arrow.svelte';
  import Slider from '../../plot/Slider.svelte';

  /**
   * M5.2 drone example, seen from the side: the vertical plane through the disk's centre and the drone
   * (the problem is symmetric about the vertical axis). ρ = horizontal distance from the centre, z = height.
   * The closest point of the disk, the gradient ∇f there, and the forces λ∇g (floor) and α∇h (edge).
   */
  let rho0 = $state(2.4);
  let z0 = $state(1.2);
  let r = $state(1.5);
  const rhoS = $derived(Math.min(rho0, r));
  // ∇f = 2(w* − w0) = (2(ρ* − ρ0), −2 z0); λ∇g = (0, λ); α∇h = (2αρ*, 0)
  const lambda = $derived(2 * z0);
  const alpha = $derived(rho0 > r ? (rho0 - r) / r : 0);
  const kase = $derived(Math.abs(z0) < 1e-9 && rho0 <= r ? 1 : rho0 <= r ? 2 : 3);
  const S = 0.35; // arrow scale
  const gradF = $derived<[number, number]>([2 * (rhoS - rho0), -2 * z0]);
</script>

<Widget
  name="drone-kkt"
  state={{ lambda, alpha }}
  title="Lagrange multipliers as forces: closest point of a disk to a drone"
  onreset={() => {
    rho0 = 2.4;
    z0 = 1.2;
    r = 1.5;
  }}
>
  <Plot x={[0, 3.2]} y={[-1.6, 2]} width={640} height={420} xLabel="distance from the disk's centre, ρ" yLabel="height z" label="Side view of the drone, the disk and the forces at the closest feasible point">
    <Line points={[[r, -1.6], [r, 2]]} concept="constraint" width={1} dash="3 4" />
    <Line points={[[r + 0.04, 1.85]]} concept="constraint" label="edge of the cylinder" />
    <Line points={[[0, 0], [r, 0]]} concept="constraint" width={6} />
    <Line points={[[0.05, -0.18]]} concept="constraint" label="disk (z = 0, ρ ≤ r)" />
    <Line points={[[rho0, z0], [rhoS, 0]]} concept="muted" width={1} dash="2 3" />
    <Arrow from={[rhoS, 0]} to={[rhoS + S * gradF[0], S * gradF[1]]} concept="est" label="∇f" />
    {#if Math.abs(lambda) > 1e-6}
      <Arrow from={[rhoS, 0]} to={[rhoS, S * lambda]} concept="constraint" label="λ∇g" labelDx={-38} />
    {/if}
    {#if alpha > 1e-6}
      <Arrow from={[rhoS, 0]} to={[rhoS + S * 2 * alpha * rhoS, 0]} concept="constraint" dash="5 3" label="α∇h" labelDy={18} />
    {/if}
    <Dots points={[[rhoS, 0]]} concept="est" r={5} />
    <Handle bind:x={rho0} bind:y={z0} concept="data" label="drone" valuetext={`drone at distance ${rho0.toFixed(2)}, height ${z0.toFixed(2)}`} bounds={{ x: [0, 3.2], y: [-1.5, 1.9] }} step={[0.02, 0.02]} />
  </Plot>
  <p class="mt-2 text-sm" aria-live="polite">
    <span class="font-semibold">Case {kase}:</span>
    {kase === 1
      ? 'the drone is on the disk – the closest point is the drone itself, ∇f = 0.'
      : kase === 2
        ? 'the drone is above or below the disk, inside the cylinder: only the floor pushes, ∇f + λ∇g = 0 and α = 0.'
        : 'the drone is outside the cylinder: the closest point is on the edge, both constraints push, ∇f + λ∇g + α∇h = 0 with α > 0.'}
    <span class="font-mono text-xs">λ = {lambda.toFixed(2)}, α = {alpha.toFixed(2)}</span>
  </p>
  {#snippet controls()}
    <Slider label="disk radius r" bind:value={r} min={0.5} max={2.5} step={0.05} format={(v) => v.toFixed(2)} concept="constraint" />
  {/snippet}
  {#snippet caption()}
    f = squared distance to the drone, g = z (stay on the floor), h = x² + y² − r² ≤ 0 (stay on the disk). At the closest point the gradient of f is balanced by the
    forces of the constraints that are active: the floor always (λ = 2z₀, zero exactly when the drone is at height 0), the edge only when the drone is outside the
    cylinder. A wall you do not touch exerts no force: α = 0 whenever h &lt; 0. Drag the drone, or focus it and use the arrow keys.
  {/snippet}
</Widget>
