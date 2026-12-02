<script lang="ts">
  /**
   * M1.1: the three pillars of scientific knowledge as a temple. Each pillar carries a drawing of what
   * it does, its name, a one-line tagline and its example, so the picture reads without clicking.
   * Selecting a pillar shows the longer text for lookup.
   */
  const pillars = [
    {
      id: 'theory',
      name: 'Theory',
      model: 'mathematical model',
      tag: ['Write the laws down', 'as equations'],
      ex: 'Einstein’s equations',
      example:
        'Einstein’s field equations of general relativity: mass curves spacetime, and accelerating masses send ripples through it. The theory was written down a century before anything was measured.',
    },
    {
      id: 'experiment',
      name: 'Experiment',
      model: 'empirical model',
      tag: ['Measure reality', 'with instruments'],
      ex: 'LIGO detector',
      example:
        'LIGO detecting gravitational waves: laser beams in two long arms at right angles; a passing wave stretches one arm and squeezes the other by a tiny fraction, and the signal is a short “chirp”.',
    },
    {
      id: 'simulation',
      name: 'Simulation',
      model: 'computational model',
      tag: ['Compute what follows', 'where pen and paper fail'],
      ex: 'black-hole merger',
      example:
        'A simulated merger of two black holes: solving the equations numerically turned the theory into the waveform to look for in the detector’s data.',
    },
  ] as const;
  type Id = (typeof pillars)[number]['id'];
  let active = $state<Id>('theory');
  const cur = $derived(pillars.find((p) => p.id === active)!);
  const CX = [150, 360, 570];

  // --- drawings, in a local 140 × 100 box ---
  /** spacetime grid with a dip under a mass */
  const dip = (x: number, depth: number) => depth * Math.exp(-(((x - 70) / 26) ** 2));
  const gridRows = [0, 1, 2, 3, 4].map((k) => {
    const y0 = 50 + 11 * k;
    const d = 22 * (1 - Math.abs(k - 2) * 0.32);
    return Array.from({ length: 29 }, (_, i) => {
      const x = 5 * i;
      return `${x} ${(y0 + dip(x, d)).toFixed(1)}`;
    });
  });
  const gridCols = [0, 1, 2, 3, 4, 5, 6].map((j) => {
    const x = 10 + 20 * j;
    return [0, 1, 2, 3, 4].map((k) => {
      const d = 22 * (1 - Math.abs(k - 2) * 0.32);
      return `${x} ${(50 + 11 * k + dip(x, d)).toFixed(1)}`;
    });
  });
  /** chirp: rising amplitude and frequency, then a short ring-down */
  const chirp = Array.from({ length: 121 }, (_, i) => {
    const t = i / 120;
    const merge = 0.82;
    const amp = t < merge ? 2 + 13 * (t / merge) ** 3 : 15 * Math.exp(-(t - merge) * 22);
    const phase = 2 * Math.PI * (2.5 * t + 7 * t ** 3);
    return `${(44 + 88 * t).toFixed(1)} ${(30 - amp * Math.sin(phase)).toFixed(1)}`;
  });
  /** two black holes spiralling in */
  const spiral = (offset: number) =>
    Array.from({ length: 91 }, (_, i) => {
      const th = (i / 90) * 1.75 * 2 * Math.PI + offset;
      const r = 27 - 18 * (i / 90);
      return `${(70 + r * Math.cos(th)).toFixed(1)} ${(42 + 0.62 * r * Math.sin(th)).toFixed(1)}`;
    });
  const endA = spiral(0).at(-1)!.split(' ').map(Number);
  const endB = spiral(Math.PI).at(-1)!.split(' ').map(Number);

  const select = (id: Id) => (active = id);
  const onkey = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(pillars[i]!.id);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const j = (i + (e.key === 'ArrowRight' ? 1 : 2)) % 3;
      select(pillars[j]!.id);
      ((e.currentTarget as SVGElement).parentNode?.querySelectorAll<SVGGElement>('[data-pillar]')[j])?.focus();
    }
  };
</script>

<figure data-widget class="not-prose my-6 rounded-xl border border-border bg-surface p-3 font-sans sm:p-4">
  <p class="mb-2 text-sm font-semibold">Three pillars of scientific knowledge</p>
  <svg viewBox="0 0 720 420" class="mx-auto block w-full max-w-3xl" role="group" aria-label="A temple of knowledge resting on three pillars: theory, experiment and simulation">
    <!-- roof -->
    <polygon points="34,90 360,14 686,90" class="tp-stone" />
    <text x="360" y="70" text-anchor="middle" class="tp-roof">Scientific knowledge</text>
    <rect x="40" y="90" width="640" height="28" class="tp-stone" />
    <text x="360" y="109" text-anchor="middle" class="tp-small">example: gravitational waves – all three pillars were needed</text>
    <!-- steps -->
    <rect x="22" y="384" width="676" height="12" class="tp-stone" />
    <rect x="8" y="396" width="704" height="12" class="tp-stone" />

    {#each pillars as p, i (p.id)}
      {@const cx = CX[i]!}
      {@const on = active === p.id}
      <g
        data-pillar
        role="button"
        tabindex={on ? 0 : -1}
        aria-pressed={on}
        class="tp-pillar cursor-pointer outline-none"
        onclick={() => select(p.id)}
        onkeydown={(e) => onkey(e, i)}
      >
        <rect x={cx - 92} y="122" width="184" height="14" rx="3" class="tp-stone" />
        <rect x={cx - 80} y="136" width="160" height="236" class={on ? 'tp-shaft is-on' : 'tp-shaft'} />
        <rect x={cx - 92} y="372" width="184" height="12" rx="3" class="tp-stone" />

        <g transform={`translate(${cx - 70} 146)`} class="tp-draw" aria-hidden="true">
          {#if p.id === 'theory'}
            <text x="70" y="20" text-anchor="middle" class="tp-eq">
              G<tspan dy="4" font-size="10">μν</tspan><tspan dy="-4"> = 8π</tspan>T<tspan dy="4" font-size="10">μν</tspan>
            </text>
            {#each gridRows as r, k (k)}<path d={`M${r.join(' L')}`} />{/each}
            {#each gridCols as c, k (k)}<path d={`M${c.join(' L')}`} />{/each}
            <circle cx="70" cy="62" r="10" class="tp-solid" />
          {:else if p.id === 'experiment'}
            <path d="M18 66 L126 66 M18 74 L126 74 M14 70 L14 4 M22 70 L22 4" class="tp-thick" />
            <path d="M22 70 L124 70 M18 70 L18 6" stroke-dasharray="4 3" />
            <rect x="8" y="62" width="20" height="20" rx="2" class="tp-solid" />
            <rect x="126" y="62" width="6" height="16" rx="1" class="tp-solid" />
            <rect x="10" y="0" width="16" height="6" rx="1" class="tp-solid" />
            <path d={`M${chirp.join(' L')}`} class="tp-thick" />
          {:else}
            <rect x="6" y="2" width="128" height="80" rx="5" class="tp-screen" />
            <path d="M62 82 L58 96 L82 96 L78 82" />
            <circle cx="70" cy="42" r="31" stroke-dasharray="3 4" opacity="0.6" />
            <circle cx="70" cy="42" r="36" stroke-dasharray="2 5" opacity="0.4" />
            <path d={`M${spiral(0).join(' L')}`} />
            <path d={`M${spiral(Math.PI).join(' L')}`} />
            <circle cx={endA[0]} cy={endA[1]} r="6.5" class="tp-solid" />
            <circle cx={endB[0]} cy={endB[1]} r="6.5" class="tp-solid" />
          {/if}
        </g>

        <text x={cx} y="272" text-anchor="middle" class="tp-name">{p.name}</text>
        <text x={cx} y="290" text-anchor="middle" class="tp-small">{p.model}</text>
        <text x={cx} y="318" text-anchor="middle" class="tp-tag">{p.tag[0]}</text>
        <text x={cx} y="335" text-anchor="middle" class="tp-tag">{p.tag[1]}</text>
        <text x={cx} y="360" text-anchor="middle" class="tp-ex">e.g. {p.ex}</text>
      </g>
    {/each}
  </svg>
  <div aria-live="polite" class="mx-auto mt-3 max-w-3xl rounded-lg bg-bg px-4 py-3 text-sm">
    <span class="font-semibold">{cur.name} – {cur.model}.</span>
    {cur.example}
    <span class="mt-1 block text-xs text-muted">Select a pillar to read about its example (or use ← →).</span>
  </div>
</figure>

<style>
  .tp-stone {
    fill: var(--surface-2);
    stroke: var(--text-muted);
    stroke-width: 1.5;
  }
  .tp-shaft {
    fill: var(--bg);
    stroke: var(--text-muted);
    stroke-width: 1.5;
    transition: stroke 0.2s, stroke-width 0.2s;
  }
  .tp-shaft.is-on {
    stroke: var(--link);
    stroke-width: 3.5;
  }
  .tp-pillar:hover .tp-shaft:not(.is-on) {
    stroke: var(--text);
  }
  .tp-pillar:focus-visible .tp-shaft {
    stroke: var(--focus);
    stroke-width: 4;
  }
  .tp-draw {
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .tp-thick {
    stroke: var(--text);
    stroke-width: 2;
  }
  .tp-solid {
    fill: var(--text);
    stroke: none;
  }
  .tp-screen {
    fill: var(--surface-2);
  }
  .tp-roof {
    fill: var(--text);
    font-size: 21px;
    font-weight: 650;
  }
  .tp-name {
    fill: var(--text);
    font-size: 19px;
    font-weight: 650;
  }
  .tp-small {
    fill: var(--text-muted);
    font-size: 13px;
  }
  .tp-tag {
    fill: var(--text);
    font-size: 13.5px;
  }
  .tp-ex {
    fill: var(--text-muted);
    font-size: 12.5px;
    font-style: italic;
  }
  .tp-eq {
    fill: var(--text);
    stroke: none;
    font-family: 'KaTeX_Math', var(--font-serif), serif;
    font-size: 17px;
    font-style: italic;
  }
  .tp-tiny {
    fill: var(--text-muted);
    stroke: none;
    font-size: 10px;
  }
</style>
