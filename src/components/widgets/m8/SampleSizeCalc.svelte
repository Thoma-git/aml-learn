<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import Slider from '../../plot/Slider.svelte';

  /** M8.6 / M8.9: sufficient sample sizes, split into the price of the class and the price of confidence. */
  let log2H = $state(20);
  let eps = $state(0.05);
  let delta = $state(0.01);
  const lnH = $derived(log2H * Math.LN2);
  const real = $derived({ cls: lnH / eps, conf: Math.log(1 / delta) / eps });
  const agn = $derived({ cls: (2 / (eps * eps)) * (lnH + Math.LN2), conf: (2 / (eps * eps)) * Math.log(1 / delta) });
  const tot = (v: { cls: number; conf: number }) => v.cls + v.conf;
  const max = $derived(tot(agn));
  const fmt = (v: number) => Math.ceil(v).toLocaleString('en-GB');
</script>

<Widget
  title="Sufficient sample size: the price of the class and the price of confidence"
  onreset={() => {
    log2H = 20;
    eps = 0.05;
    delta = 0.01;
  }}
>
  <div class="space-y-4 text-sm">
    {#each [{ name: 'noise-free, consistent learner: (ln|H| + ln(1/δ))/ε', v: real }, { name: 'noisy labels, ERM: (2/ε²)(ln|H| + ln(2/δ))', v: agn }] as row (row.name)}
      <div>
        <p class="mb-1 flex justify-between"><span>{row.name}</span><span class="font-mono font-semibold">n ≥ {fmt(tot(row.v))}</span></p>
        <div class="flex h-6 w-full overflow-hidden rounded bg-surface-2" aria-hidden="true">
          <div class="h-6 bg-[var(--c-est)]" style={`width: ${(100 * row.v.cls) / max}%`}></div>
          <div class="h-6 border-l-2 border-[var(--surface)] bg-[var(--c-constraint)]" style={`width: ${(100 * row.v.conf) / max}%`}></div>
        </div>
        <p class="mt-1 text-xs text-muted">class term {fmt(row.v.cls)} (blue, left) + confidence term {fmt(row.v.conf)} (sky blue, right)</p>
      </div>
    {/each}
  </div>
  {#snippet controls()}
    <div class="grid w-full gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
      <Slider label="log₂|H|" bind:value={log2H} min={1} max={100} step={1} format={(v) => String(Math.round(v))} />
      <Slider label="ε" bind:value={eps} min={0.01} max={0.2} step={0.005} format={(v) => v.toFixed(3)} />
      <Slider label="δ" bind:value={delta} min={0.001} max={0.2} log format={(v) => v.toFixed(3)} />
    </div>
  {/snippet}
  {#snippet caption()}
    Doubling log₂|H| – squaring the class – only doubles the class term. Halving ε doubles the noise-free sample size but quadruples the noisy one: 1/ε against 1/ε².
    Bars share one scale (the longer of the two rows fills the width).
  {/snippet}
</Widget>
