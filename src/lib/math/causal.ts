/**
 * M7: causal graphs (DAGs), d-separation by listing every path, and what forcing a node changes.
 * Graphs in the widgets have at most a dozen nodes, so enumerating all simple paths is cheap.
 */

export interface DAG {
  nodes: string[];
  edges: [string, string][];
}

export type TripleKind = 'chain' | 'fork' | 'collider';

export interface Triple {
  /** index of the middle node on the path */
  at: number;
  node: string;
  kind: TripleKind;
  blocked: boolean;
  /** for an open collider: the observed descendant that opens it (the node itself if observed) */
  openedBy?: string;
}

export interface PathStatus {
  path: string[];
  triples: Triple[];
  open: boolean;
}

export const children = (g: DAG, v: string) => g.edges.filter(([a]) => a === v).map(([, b]) => b);
export const parents = (g: DAG, v: string) => g.edges.filter(([, b]) => b === v).map(([a]) => a);
const hasEdge = (g: DAG, a: string, b: string) => g.edges.some(([x, y]) => x === a && y === b);

/** all nodes reachable from v along directed edges (v excluded) */
export function descendants(g: DAG, v: string): Set<string> {
  const out = new Set<string>();
  const stack = [...children(g, v)];
  while (stack.length) {
    const u = stack.pop()!;
    if (out.has(u)) continue;
    out.add(u);
    stack.push(...children(g, u));
  }
  return out;
}

/** every simple path between a and b, ignoring edge directions */
export function allPaths(g: DAG, a: string, b: string): string[][] {
  const nbrs = (v: string) => [...children(g, v), ...parents(g, v)];
  const out: string[][] = [];
  const walk = (v: string, path: string[]) => {
    if (v === b) {
      out.push([...path]);
      return;
    }
    for (const u of nbrs(v)) {
      if (path.includes(u)) continue;
      path.push(u);
      walk(u, path);
      path.pop();
    }
  };
  if (a !== b) walk(a, [a]);
  return out.sort((p, q) => p.length - q.length || p.join().localeCompare(q.join()));
}

/** classify every consecutive triple of a path and decide whether it is blocked given the observed set Z */
export function pathStatus(g: DAG, path: string[], Z: Set<string>): PathStatus {
  const triples: Triple[] = [];
  for (let i = 1; i + 1 < path.length; i++) {
    const [a, m, c] = [path[i - 1]!, path[i]!, path[i + 1]!];
    const intoM = hasEdge(g, a, m) && hasEdge(g, c, m);
    const outOfM = hasEdge(g, m, a) && hasEdge(g, m, c);
    const kind: TripleKind = intoM ? 'collider' : outOfM ? 'fork' : 'chain';
    if (kind === 'collider') {
      const opener = Z.has(m) ? m : [...descendants(g, m)].find((d) => Z.has(d));
      triples.push({ at: i, node: m, kind, blocked: opener === undefined, ...(opener ? { openedBy: opener } : {}) });
    } else {
      triples.push({ at: i, node: m, kind, blocked: Z.has(m) });
    }
  }
  return { path, triples, open: triples.every((t) => !t.blocked) };
}

/** a ⊥⊥ b | Z in every distribution that factorises over g, i.e. every path is blocked */
export function dSeparated(g: DAG, a: string, b: string, Z: Iterable<string>): boolean {
  const z = new Set(Z);
  return allPaths(g, a, b).every((p) => !pathStatus(g, p, z).open);
}

/** what forcing w changes: w's descendants */
export const forcedChanges = (g: DAG, w: string) => descendants(g, w);
