/**
 * Decides when a "Try it in the figure" question is solved: only after the learner has changed
 * something, and only when a right setting is left alone for `hold` ms – so sweeping a slider past
 * the answer, or a figure that already happens to be right, does not count. It never says "wrong".
 */
export function createWatcher<S>(ok: (s: S) => boolean, onSolved: () => void, hold = 1000) {
  let baseline: string | null = null;
  let watching = false;
  let changed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    watching = false;
  };
  return {
    /** the question is open; `state` is what the figure shows now (undefined before it has loaded) */
    start(state?: S) {
      stop();
      watching = true;
      changed = false;
      baseline = state === undefined ? null : JSON.stringify(state);
    },
    stop,
    update(state: S) {
      if (!watching) return;
      const now = JSON.stringify(state);
      clearTimeout(timer);
      if (baseline === null) baseline = now;
      // once something has changed, going back to where it began counts too
      changed ||= now !== baseline;
      if (changed)
        timer = setTimeout(() => {
          // judged only once the learner lets go, so an expensive check never slows a drag
          if (!ok(state)) return;
          stop();
          onSolved();
        }, hold);
    },
  };
}
