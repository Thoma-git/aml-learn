<script lang="ts">
  import { exportState, importState, marks, progress } from '../lib/stores';
  import ResetProgress from './ResetProgress.svelte';

  let message = $state('');
  let input: HTMLInputElement;

  function download() {
    const blob = new Blob([JSON.stringify(exportState(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `aml-learn-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    message = 'Progress file downloaded.';
  }

  async function upload(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const error = importState(await file.text());
    message = error ?? 'Progress imported.';
    (window as unknown as { __amlApply?: () => void }).__amlApply?.();
    input.value = '';
  }
</script>

<div class="space-y-3">
  <p class="text-sm text-muted">
    On this device: {$progress.visited.length} units visited, {$progress.understood.length} marked as understood, {Object.keys($marks).length} questions marked.
  </p>
  <div class="flex flex-wrap gap-2">
    <button type="button" onclick={download} class="rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">Export progress</button>
    <label class="cursor-pointer rounded-md border border-border px-3 py-1.5 text-sm hover:border-link">
      Import progress
      <input bind:this={input} type="file" accept="application/json,.json" class="sr-only" onchange={upload} />
    </label>
  </div>
  <ResetProgress label="Reset all progress" confirm />
  <p role="status" aria-live="polite" class="text-sm">{message}</p>
</div>
