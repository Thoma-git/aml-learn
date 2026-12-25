/**
 * What the learner can do next, computed from the units marked as understood. Pure functions, used at
 * build time (nothing understood yet) and in the browser.
 */
export type Role = 'core' | 'optional' | 'story';

export interface UnitInfo {
  id: string;
  /** prerequisites that count, i.e. without M0 refreshers */
  blocking: string[];
  role: Role;
}

export type UnitState = { kind: 'done' } | { kind: 'ready' } | { kind: 'needs'; missing: string[] };

export function unitState(u: Pick<UnitInfo, 'id' | 'blocking'>, understood: ReadonlySet<string>): UnitState {
  if (understood.has(u.id)) return { kind: 'done' };
  const missing = u.blocking.filter((p) => !understood.has(p));
  return missing.length ? { kind: 'needs', missing } : { kind: 'ready' };
}

export function stateText(s: UnitState): string {
  if (s.kind === 'done') return 'Done';
  if (s.kind === 'ready') return 'Ready now';
  return `Needs ${s.missing.join(', ')} first`;
}

export interface TrackProgress {
  done: number;
  total: number;
  ready: number;
  text: string;
}

/** Progress of one track. Optional units and stories do not count. */
export function trackProgress(units: UnitInfo[], understood: ReadonlySet<string>): TrackProgress {
  const core = units.filter((u) => u.role === 'core');
  const states = core.map((u) => unitState(u, understood));
  const done = states.filter((s) => s.kind === 'done').length;
  const ready = states.filter((s) => s.kind === 'ready').length;
  const total = core.length;
  const blocked = states.find((s) => s.kind === 'needs');
  const rest = done === total ? 'complete' : ready ? `${ready} ready now` : blocked ? `needs ${blocked.missing.join(', ')} first` : '';
  return { done, total, ready, text: `${done} of ${total} · ${rest}` };
}

export interface PathUnit extends UnitInfo {
  track: string;
}

/**
 * One suggestion: the next ready unit in the track of the unit opened last, otherwise the next one
 * further along the recommended path, otherwise the first one skipped before.
 */
export function suggestNext(path: PathUnit[], understood: ReadonlySet<string>, last?: string): string | undefined {
  const i = path.findIndex((u) => u.id === last);
  const track = path[i]?.track;
  const inTrack = path.filter((u) => u.track === track);
  const at = inTrack.findIndex((u) => u.id === last);
  const order =
    i < 0
      ? path
      : [
          ...inTrack.slice(at + 1),
          ...inTrack.slice(0, at),
          ...path.slice(i + 1).filter((u) => u.track !== track),
          ...path.slice(0, i).filter((u) => u.track !== track),
        ];
  return order.find((u) => u.role === 'core' && u.id !== last && unitState(u, understood).kind === 'ready')?.id;
}
