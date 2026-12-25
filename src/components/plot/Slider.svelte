<script lang="ts">
  import { uid, type Concept, conceptInk } from './context';

  /** Labelled range input for a hyperparameter; `log` makes the track logarithmic. */
  interface Props {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    log?: boolean;
    format?: (v: number) => string;
    concept?: Concept;
  }
  let { label, value = $bindable(), min, max, step, log = false, format = (v) => Number(v.toPrecision(3)).toString(), concept = 'muted' }: Props = $props();
  const id = uid('slider');

  const toTrack = (v: number) => (log ? Math.log10(v) : v);
  const fromTrack = (t: number) => (log ? 10 ** t : t);
  const tmin = $derived(toTrack(min));
  const tmax = $derived(toTrack(max));
  const tstep = $derived(log ? (tmax - tmin) / 200 : (step ?? (max - min) / 100));
</script>

<div class="flex min-w-[min(12rem,100%)] flex-1 items-center gap-3 text-sm">
  <label for={id} class="sm:whitespace-nowrap" style={`color: ${conceptInk(concept)}`}>{label}</label>
  <input
    {id}
    type="range"
    min={tmin}
    max={tmax}
    step={tstep}
    value={toTrack(value)}
    oninput={(e) => (value = fromTrack(Number((e.currentTarget as HTMLInputElement).value)))}
    aria-valuetext={`${label} = ${format(value)}`}
    class="h-1.5 min-w-20 flex-1 cursor-pointer accent-[var(--link)]"
  />
  <output for={id} class="w-14 shrink-0 text-right font-mono text-xs tabular-nums">{format(value)}</output>
</div>
