<script lang="ts">
  import { persistentAtom } from '@nanostores/persistent';
  import { unitUrl } from '../../../lib/urls';

  /** M1.13: self-assessment of the Introduction-to-ML prerequisites (never graded; stored only in this browser). */
  const checked = persistentAtom<string[]>('aml:prereqs', [], {
    encode: JSON.stringify,
    decode: (s) => {
      try {
        const v = JSON.parse(s);
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
      } catch {
        return [];
      }
    },
  });
  const groups: { name: string; items: { label: string; units: string[] }[] }[] = [
    {
      name: 'Concepts',
      items: [
        { label: 'Training error vs model complexity', units: ['M1.10', 'M3.4'] },
        { label: 'Regularisers prevent overfitting', units: ['M3.5', 'M3.6'] },
        { label: 'Model selection by cross-validation', units: ['M1.10', 'M3.7'] },
        { label: 'Loss ≡ likelihood, regulariser ≡ prior', units: ['M3.5', 'M2.3'] },
        { label: 'The kernel trick', units: ['M4.4'] },
        { label: 'Neural networks learn features', units: ['M10.1'] },
        { label: 'Discriminative vs generative models', units: ['M2.10'] },
        { label: 'Unsupervised learning as latent variables; EM', units: ['M2.11'] },
      ],
    },
    {
      name: 'Supervised methods',
      items: [
        { label: 'Linear and ridge regression', units: ['M3.2', 'M3.6'] },
        { label: 'Perceptron', units: ['M5.1', 'M10.1'] },
        { label: 'SVM and kernel SVM', units: ['M5.5', 'M5.8'] },
        { label: 'Kernel ridge regression', units: ['M4.4'] },
        { label: 'k-nearest neighbours', units: ['M1.12'] },
        { label: 'LASSO (ℓ₁ penalty)', units: ['M3.7'] },
        { label: 'Logistic regression', units: ['M2.10'] },
        { label: '(Deep, convolutional) neural networks', units: ['M10.1', 'M10.6'] },
        { label: 'Gaussian / naive Bayes and GMM classifiers', units: ['M2.10', 'M2.11'] },
      ],
    },
    {
      name: 'Unsupervised methods and training',
      items: [
        { label: 'k-means and Gaussian mixtures', units: ['M2.11'] },
        { label: 'PCA and kernel PCA', units: ['M1.14'] },
        { label: 'Anomaly detection, autoencoders, GANs', units: [] },
        { label: '(Stochastic) gradient descent', units: ['M10.4'] },
      ],
    },
  ];
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  const toggle = (label: string) => checked.set($checked.includes(label) ? $checked.filter((x) => x !== label) : [...$checked, label]);
</script>

<figure data-widget class="not-prose my-6 rounded-xl border border-border bg-surface p-3 font-sans sm:p-4">
  <div class="flex flex-wrap items-baseline justify-between gap-2">
    <p class="text-sm font-semibold">What this course assumes – how comfortable are you?</p>
    <p class="text-xs text-muted">{$checked.length} of {total} ticked · saved in this browser only</p>
  </div>
  <div class="mt-3 grid gap-4 md:grid-cols-3">
    {#each groups as g (g.name)}
      <fieldset>
        <legend class="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">{g.name}</legend>
        <ul class="space-y-1.5 text-sm">
          {#each g.items as it (it.label)}
            <li class="flex items-start gap-2">
              <input id={`pre-${it.label}`} type="checkbox" class="mt-1 accent-[var(--link)]" checked={$checked.includes(it.label)} onchange={() => toggle(it.label)} />
              <label for={`pre-${it.label}`} class="flex-1">
                {it.label}
                {#if it.units.length}
                  <span class="text-muted">
                    ·
                    {#each it.units as id, i (id)}{i > 0 ? ', ' : ''}<a href={unitUrl(id)}>{id}</a>{/each}
                  </span>
                {/if}
              </label>
            </li>
          {/each}
        </ul>
      </fieldset>
    {/each}
  </div>
  <figcaption class="mt-3 text-sm text-muted">Tick what you feel comfortable with; the links lead to the units of this course that build on it. Nothing is graded.</figcaption>
</figure>
