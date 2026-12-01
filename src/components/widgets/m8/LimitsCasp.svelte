<script lang="ts">
  import { CASP } from '../../../lib/data/m8';

  /**
   * M8.0 (static, no JavaScript): three questions about limits, answered side by side, and the jump in
   * protein-structure prediction accuracy at CASP (approximate values).
   */
  const CARDS = [
    { q: 'Can machines compute everything?', a: 'No. Turing: no program decides for every program whether it halts. Post\'s correspondence problem is undecidable too.' },
    { q: 'Can formal logic prove everything?', a: 'No. Principia Mathematica tried; Gödel showed that any consistent formal system for arithmetic leaves true statements unprovable.' },
    { q: 'Can machines learn everything?', a: 'No – but some classes yes. Rectangles can be learned from few samples (M8.4); the class of all subsets cannot (M8.5). The VC dimension tells which (M8.10).' },
  ];
  const W = 460;
  const H = 230;
  const bx = (i: number) => 70 + i * 130;
  const by = (g: number) => H - 40 - (g / 100) * (H - 70);
</script>

<figure class="not-prose my-6 font-sans">
  <div class="grid gap-3 md:grid-cols-3">
    {#each CARDS as c (c.q)}
      <div class="rounded-lg border border-border bg-surface p-3 text-sm">
        <p class="font-semibold">{c.q}</p>
        <p class="mt-2 text-muted">{c.a}</p>
      </div>
    {/each}
  </div>
  <svg viewBox={`0 0 ${W} ${H}`} class="mx-auto mt-4 block h-auto w-full max-w-[460px]" role="img" aria-label={`Accuracy of protein structure prediction: ${CASP.map((c) => `${c.year}: about ${c.gdt} GDT`).join('; ')}`}>
    {#each [0, 25, 50, 75, 100] as g (g)}
      <line x1="40" x2={W - 10} y1={by(g)} y2={by(g)} stroke="var(--border)" />
      <text x="34" y={by(g)} dy="0.35em" text-anchor="end" class="fill-[var(--text-muted)] text-[11px]">{g}</text>
    {/each}
    {#each CASP as c, i (c.year)}
      <rect x={bx(i)} y={by(c.gdt)} width="80" height={by(0) - by(c.gdt)} fill={i === 0 ? 'var(--surface-2)' : 'var(--c-est)'} stroke={i === 0 ? 'var(--text-muted)' : 'none'} stroke-dasharray={i === 0 ? '4 3' : undefined} opacity={i === 1 ? 0.6 : 1} />
      <text x={bx(i) + 40} y={by(c.gdt) - 6} text-anchor="middle" class="fill-[var(--text)] text-[12px] font-semibold">≈ {c.gdt}</text>
      <text x={bx(i) + 40} y={H - 24} text-anchor="middle" class="fill-[var(--text)] text-[11px]">{c.year}</text>
      <text x={bx(i) + 40} y={H - 10} text-anchor="middle" class="fill-[var(--text-muted)] text-[10px]">{c.who.replace(/ \(.*\)/, '')}</text>
    {/each}
    <text x="8" y="14" class="fill-[var(--text-muted)] text-[11px] italic">accuracy (GDT, hardest targets)</text>
  </svg>
  <figcaption class="mt-1 text-center text-xs text-muted">Protein-structure prediction at the CASP assessments, approximate median accuracy on the hardest targets; 100 = matches the experiment.</figcaption>
</figure>
