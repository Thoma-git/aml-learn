<script lang="ts">
  import { prefersReducedMotion } from 'svelte/motion';
  import Widget from '../../plot/Widget.svelte';
  import { HANS } from '../../../lib/data/m7';
  import { rng } from '../../../lib/math/rng';

  /**
   * M7.0: left, Pfungst's results as paired bars; right, a simulation of the mechanism. Hans taps until he sees
   * the questioner's head rise – which happens only if the questioner knows the answer and is visible.
   */
  const BARS = [
    { group: 'Does the questioner know the answer?', a: { name: 'knows', v: HANS.knows.correct }, b: { name: 'does not know', v: HANS.unknown.correct } },
    { group: 'Can Hans see the questioner?', a: { name: 'visible', v: HANS.visible.correct }, b: { name: 'behind blinders', v: HANS.blinders.correct } },
  ];
  let knows = $state(true);
  let visible = $state(true);
  let taps = $state(0);
  let nod = $state(false);
  let running = $state(false);
  let question = $state<[number, number] | null>(null);
  let log = $state<{ q: string; answer: number; taps: number }[]>([]);
  const r = rng(1904);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function ask() {
    clearTimeout(timer);
    const q: [number, number] = [1 + Math.floor(r.uniform() * 4), 1 + Math.floor(r.uniform() * 4)];
    const answer = q[0] + q[1];
    const cue = knows && visible;
    // with the cue Hans stops at the answer (rarely one off); without it he stops at a guess between 2 and 9
    const stop = cue ? answer + (r.uniform() < 0.94 ? 0 : 1) : 2 + Math.floor(r.uniform() * 8);
    question = q;
    taps = 0;
    nod = false;
    const finish = () => {
      running = false;
      log = [{ q: `${q[0]} + ${q[1]}`, answer, taps: stop }, ...log].slice(0, 8);
    };
    if (prefersReducedMotion.current) {
      taps = stop;
      nod = cue;
      finish();
      return;
    }
    running = true;
    const step = () => {
      taps += 1;
      if (cue && taps === answer) nod = true;
      if (taps >= stop) {
        timer = setTimeout(finish, 300);
        return;
      }
      timer = setTimeout(step, 380);
    };
    timer = setTimeout(step, 380);
  }
  $effect(() => () => clearTimeout(timer));
  const correct = $derived(log.filter((l) => l.taps === l.answer).length);
</script>

<Widget
  title="Clever Hans: right answers for the wrong reason"
  onreset={() => {
    clearTimeout(timer);
    knows = true;
    visible = true;
    taps = 0;
    nod = false;
    running = false;
    question = null;
    log = [];
  }}
>
  <div class="grid gap-6 lg:grid-cols-2">
    <div class="text-sm">
      <p class="mb-2 text-center">Pfungst's tests: share of correct answers</p>
      {#each BARS as g (g.group)}
        <p class="mt-3 mb-1 font-medium">{g.group}</p>
        {#each [g.a, g.b] as bar, k (bar.name)}
          <div class="mb-1.5 flex items-center gap-2">
            <span class="w-32 shrink-0 text-right text-xs">{bar.name}</span>
            <div class="relative h-5 flex-1 rounded bg-surface-2">
              <div class={`h-5 rounded ${k === 0 ? 'bg-[var(--c-est)]' : 'border border-dashed border-[var(--text-muted)] bg-[var(--surface)]'}`} style={`width: ${bar.v}%`}></div>
            </div>
            <span class="w-10 font-mono text-xs">{bar.v} %</span>
          </div>
        {/each}
      {/each}
    </div>
    <div>
      <svg viewBox="0 0 360 220" class="block h-auto w-full" role="img" aria-label={question ? `Question ${question[0]} plus ${question[1]}; Hans has tapped ${taps} times${nod ? '; the questioner’s head has risen' : ''}` : 'Ask Hans a sum'}>
        <!-- questioner: head and body -->
        <g transform={`translate(70, ${nod ? 52 : 60})`} style="transition: transform 150ms">
          <circle r="22" fill="var(--surface)" stroke="var(--text)" stroke-width="2" stroke-dasharray={visible ? undefined : '4 3'} />
          <circle cx="-7" cy="-4" r="2.4" fill="var(--text)" />
          <circle cx="7" cy="-4" r="2.4" fill="var(--text)" />
        </g>
        <rect x="45" y="86" width="50" height="70" rx="12" fill="var(--surface)" stroke="var(--text)" stroke-width="2" />
        <text x="70" y="178" text-anchor="middle" class="fill-[var(--text)] text-[12px]">questioner</text>
        {#if nod}<text x="104" y="40" class="fill-[var(--c-post-ink)] text-[12px] font-semibold">head rises</text>{/if}
        {#if !visible}<rect x="140" y="20" width="10" height="150" fill="var(--text-muted)" opacity="0.6" /><text x="145" y="190" text-anchor="middle" class="fill-[var(--text)] text-[11px]">blinders</text>{/if}
        <text x="255" y="34" text-anchor="middle" class="fill-[var(--text)] text-[15px] font-semibold">{question ? `${question[0]} + ${question[1]} = ?` : 'ask a sum'}</text>
        <text x="255" y="56" text-anchor="middle" class="fill-[var(--text-muted)] text-[11px]">hoof taps</text>
        {#each Array.from({ length: 9 }, (_, i) => i) as i (i)}
          <circle cx={185 + (i % 5) * 35} cy={80 + Math.floor(i / 5) * 40} r="12" fill={i < taps ? 'var(--c-est)' : 'none'} stroke="var(--text-muted)" stroke-width="1.4" />
        {/each}
        <text x="255" y="178" text-anchor="middle" class="fill-[var(--text)] text-[13px]">{taps} {taps === 1 ? 'tap' : 'taps'}{!running && question ? (taps === question[0] + question[1] ? ' – correct' : ' – wrong') : ''}</text>
      </svg>
      <p class="mt-1 text-xs text-muted" aria-live="polite">
        {#if log.length}Last {log.length} questions: {correct} correct. {log.map((l) => `${l.q}: ${l.taps}${l.taps === l.answer ? ' ✓' : ' ✗'}`).join(' · ')}{/if}
      </p>
    </div>
  </div>
  {#snippet controls()}
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={knows} /> questioner knows the answer</label>
    <label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={visible} /> Hans can see the questioner</label>
    <button type="button" onclick={ask} disabled={running} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link disabled:opacity-50">Ask Hans a sum</button>
  {/snippet}
  {#snippet caption()}
    The bars are Pfungst's measurements; the right panel simulates the mechanism he found. Hans keeps tapping until the questioner's head rises by a few millimetres – an
    unconscious sign of relief when the right count is reached. Take away the cue (the questioner does not know the answer, or Hans cannot see the questioner) and Hans only guesses.
  {/snippet}
</Widget>
