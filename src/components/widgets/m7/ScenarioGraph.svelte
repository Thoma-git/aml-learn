<script lang="ts">
  import Widget from '../../plot/Widget.svelte';
  import CausalGraph from '../../plot/CausalGraph.svelte';
  import Segmented from '../../plot/Segmented.svelte';
  import { descendants, type DAG } from '../../../lib/math/causal';
  import { GRAPHS } from '../../../lib/data/m7';

  /**
   * M7.4: the causal (cancer) and anti-causal (celiac disease) scenarios. "Force W" marks everything downstream of
   * the environment – it would change in a counterfactual – and rings the features W cannot reach. Optional
   * confounder U and selection S add a W–Y link. The table sorts the features into the three parts of X.
   */
  const ROLES: Record<string, { W: string; Y: string }> = { cancer: { W: 'City', Y: 'Cancer' }, celiac: { W: 'Job', Y: 'Disease' } };
  let id = $state<'cancer' | 'celiac'>('cancer');
  let forced = $state(false);
  let withU = $state(false);
  let withS = $state(false);
  const P = $derived(GRAPHS[id]!);
  const R = $derived(ROLES[id]!);
  const g = $derived.by((): DAG => {
    const nodes = [...P.g.nodes];
    const edges = [...P.g.edges];
    if (withU) {
      nodes.push('U');
      edges.push(['U', R.W], ['U', R.Y]);
    }
    if (withS) {
      nodes.push('S');
      edges.push([R.W, 'S'], [R.Y, 'S']);
    }
    return { nodes, edges };
  });
  const pos = $derived({ ...P.pos, U: [0.82, 0.1] as [number, number], S: [0.14, 0.9] as [number, number] });
  const labels = $derived({ ...P.labels, U: 'U hidden', S: 'S selected' });
  const features = $derived(P.g.nodes.filter((n) => n !== R.W && n !== R.Y));
  const has = (a: string, b: string) => P.g.edges.some(([x, y]) => x === a && y === b);
  const part = (f: string) => {
    const fromW = has(R.W, f);
    const touchY = has(f, R.Y) || has(R.Y, f);
    return !fromW ? 'X^⊥_W' : !touchY ? 'X^⊥_Y' : 'X_W&Y';
  };
  const changed = $derived(forced ? [...descendants(g, R.W)] : []);
  const ringed = $derived(forced ? features.filter((f) => !changed.includes(f)) : []);
  const causal = $derived(features.some((f) => has(f, R.Y)));
  const nice = (f: string) => (P.labels?.[f] ?? f).replace(/ [WY]$/, '');
  const PART: Record<string, { sup: string; sub: string; text: string }> = {
    'X^⊥_W': { sup: '⊥', sub: 'W', text: 'no arrow from W' },
    'X^⊥_Y': { sup: '⊥', sub: 'Y', text: 'no direct link with Y' },
    'X_W&Y': { sup: '', sub: 'W&Y', text: 'linked to both' },
  };
</script>

<Widget
  title="Causal and anti-causal scenarios: what forcing the environment changes"
  onreset={() => {
    id = 'cancer';
    forced = false;
    withU = false;
    withS = false;
  }}
>
  <div class="grid gap-4 lg:grid-cols-[3fr_2fr]">
    <CausalGraph {g} {pos} {labels} hidden={['U']} {changed} {ringed} endpoints={[R.W, R.Y]} aspect={0.62} label={`${P.name} scenario graph`} />
    <div class="text-sm">
      <p class="mb-2"><b>{causal ? 'Causal' : 'Anti-causal'}:</b> {causal ? 'the features produce the label (arrows into Y).' : 'the label produces the features (arrows out of Y).'}</p>
      <table class="w-full text-left text-xs">
        <thead><tr class="border-b border-border"><th class="py-1">feature</th><th>part of X</th></tr></thead>
        <tbody>
          {#each features as f (f)}
            <tr class="border-b border-border/60">
              <td class="py-1">{nice(f)}</td>
              <td>X<sup>{PART[part(f)]!.sup}</sup><sub>{PART[part(f)]!.sub}</sub>: {PART[part(f)]!.text}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="mt-2 text-xs text-muted">An invariant predictor may read only the X<sup>⊥</sup><sub>W</sub> feature: it is the one forcing W leaves unchanged.</p>
    </div>
  </div>
  {#snippet controls()}
    <Segmented label="Scenario" bind:value={id} options={[{ value: 'cancer', label: 'causal: cancer' }, { value: 'celiac', label: 'anti-causal: celiac disease' }]} />
    <button type="button" aria-pressed={forced} onclick={() => (forced = !forced)} class={`rounded-md border px-3 py-1.5 text-sm ${forced ? 'border-link bg-surface-2 font-semibold' : 'border-border hover:border-link'}`}
      >{forced ? 'W forced: showing changes' : 'Force W to a new value'}</button
    >
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={withU} /> hidden confounder U</label>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={withS} /> selection S</label>
  {/snippet}
  {#snippet caption()}
    Blue borders: environment W and label Y. Forcing W changes everything downstream of it (orange, tagged "changes") – in the counterfactual photo, report or patient –
    and leaves the ringed features unchanged. U and S add a link between W and Y that does not pass through the features: a hidden common cause, or a filter that let
    only some combinations of W and Y into the data. They change nothing downstream of W, but they decide which independence we may demand (M7.6).
  {/snippet}
</Widget>
