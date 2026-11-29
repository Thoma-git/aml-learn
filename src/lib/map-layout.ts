import ELK from 'elkjs/lib/elk.bundled.js';
import type { ElkNode } from 'elkjs/lib/elk-api';
import { compareIds, moduleOf } from './ids';

export interface MapInput {
  id: string;
  prereqs: string[];
}
export interface MapNode {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  foundation: boolean;
}
export interface MapEdge {
  from: string;
  to: string;
  d: string;
}
export interface MapLayout {
  nodes: MapNode[];
  edges: MapEdge[];
  width: number;
  height: number;
}

export const NODE_W = 168;
export const NODE_H = 48;
const PAD = 24;

/**
 * Course map, computed once at build time: units laid out left to right by dependency depth
 * (ELK layered, orthogonal edges). M0 refreshers never block, so they sit on a separate
 * foundations row underneath; their links appear only on hover.
 */
export async function layoutMap(units: MapInput[]): Promise<MapLayout> {
  const main = units.filter((u) => moduleOf(u.id) !== 'M0').sort((a, b) => compareIds(a.id, b.id));
  const foundations = units.filter((u) => moduleOf(u.id) === 'M0').sort((a, b) => compareIds(a.id, b.id));
  const ids = new Set(main.map((u) => u.id));

  const elk = new ELK();
  const input: ElkNode = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.spacing.nodeNodeBetweenLayers': '44',
      'elk.spacing.nodeNode': '14',
      'elk.layered.spacing.edgeNodeBetweenLayers': '16',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.randomSeed': '1',
    },
    children: main.map((u) => ({ id: u.id, width: NODE_W, height: NODE_H })),
    edges: main.flatMap((u) =>
      u.prereqs.filter((p) => ids.has(p)).map((p) => ({ id: `${p}->${u.id}`, sources: [p], targets: [u.id] })),
    ),
  };
  const graph: ElkNode = await elk.layout(input);

  const nodes: MapNode[] = (graph.children ?? []).map((c) => ({
    id: c.id,
    x: (c.x ?? 0) + PAD,
    y: (c.y ?? 0) + PAD,
    w: NODE_W,
    h: NODE_H,
    foundation: false,
  }));
  const edges: MapEdge[] = (graph.edges ?? []).flatMap((e) =>
    (e.sections ?? []).map((s) => {
      const pts = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint].map((p) => `${(p.x + PAD).toFixed(1)},${(p.y + PAD).toFixed(1)}`);
      return { from: e.sources[0]!, to: e.targets[0]!, d: `M${pts.join('L')}` };
    }),
  );

  const mainW = (graph.width ?? 0) + 2 * PAD;
  const mainH = (graph.height ?? 0) + 2 * PAD;
  const rowY = mainH + 40;
  const gap = 16;
  foundations.forEach((u, i) => {
    nodes.push({ id: u.id, x: PAD + i * (NODE_W + gap), y: rowY, w: NODE_W, h: NODE_H, foundation: true });
  });
  const width = Math.max(mainW, PAD * 2 + foundations.length * (NODE_W + gap));
  const height = rowY + NODE_H + PAD;
  return { nodes, edges, width, height };
}
