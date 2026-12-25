<script lang="ts">
  import { answers } from '../../lib/stores';

  /** Remembered switch for looking things up: opens every question and answer. */
  const on = $derived($answers === 'show');
</script>

<button
  type="button"
  role="switch"
  aria-checked={on}
  onclick={() => answers.set(on ? 'hide' : 'show')}
  class="inline-flex items-center gap-2 rounded-md px-1 py-1 text-sm text-muted hover:text-text"
>
  <span aria-hidden="true" class={`relative h-4 w-7 rounded-full border ${on ? 'border-link bg-link' : 'border-muted'}`}>
    <span class={`absolute top-0.5 h-2.5 w-2.5 rounded-full ${on ? 'right-0.5 bg-bg' : 'left-0.5 bg-muted'}`}></span>
  </span>
  Show all answers
</button>
