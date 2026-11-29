<script lang="ts">
  import { theme, type ThemePref } from '../lib/stores';

  const order: ThemePref[] = ['system', 'light', 'dark'];
  const labels: Record<ThemePref, string> = { system: 'System theme', light: 'Light theme', dark: 'Dark theme' };
  const short: Record<ThemePref, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

  function cycle() {
    const next = order[(order.indexOf($theme) + 1) % order.length]!;
    theme.set(next);
    (window as unknown as { __amlApply?: () => void }).__amlApply?.();
  }
</script>

<button
  type="button"
  onclick={cycle}
  class="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm text-muted hover:text-text"
  aria-label={`Theme: ${short[$theme]} (click to change)`}
  title={labels[$theme]}
>
  <svg aria-hidden="true" viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.6">
    {#if $theme === 'dark'}
      <path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8Z" />
    {:else if $theme === 'light'}
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" />
    {:else}
      <rect x="3" y="4" width="14" height="10" rx="1.5" />
      <path d="M7 17h6" />
    {/if}
  </svg>
  <span class="hidden sm:inline">{short[$theme]}</span>
</button>
