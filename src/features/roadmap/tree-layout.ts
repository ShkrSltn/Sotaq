import type {
  RoadmapLayoutDirection,
  RoadmapNodeRecord,
  RoadmapRecord,
} from '@/features/roadmap/types';
import { getDisplayTone } from '@/theme/tones';

export const ROOT_NODE_ID = '__roadmap_root__';

export type PositionedNode = {
  id: string;
  isRoot: boolean;
  node: RoadmapNodeRecord | null;
  x: number;
  y: number;
  width: number;
  height: number;
  branchColor: string;
  childCount: number;
  descendantTotal: number;
  descendantDone: number;
};

export type TreeEdge = {
  id: string;
  fromId: string;
  toId: string;
  path: string;
  color: string;
  isDone: boolean;
  isActive: boolean;
};

export type TreeLayoutResult = {
  nodes: PositionedNode[];
  edges: TreeEdge[];
  width: number;
  height: number;
};

const ROOT_W = 264;
const ROOT_H = 88;
const NODE_W = 224;
const NODE_H_STEP = 82;
const NODE_H_BRANCH = 76;
const NODE_H_MILESTONE = 86;

const GAP_X_VERT = 28;
const GAP_Y_VERT = 64;
const GAP_X_HORIZ = 72;
const GAP_Y_HORIZ = 20;
const CANVAS_PAD = 56;

function nodeHeight(node: RoadmapNodeRecord): number {
  if (node.nodeType === 'milestone') return NODE_H_MILESTONE;
  if (node.nodeType === 'branch') return NODE_H_BRANCH;
  return NODE_H_STEP;
}

type InternalTree = {
  id: string;
  isRoot: boolean;
  node: RoadmapNodeRecord | null;
  width: number;
  height: number;
  branchColor: string;
  children: InternalTree[];
  allChildCount: number;
  descendantTotal: number;
  descendantDone: number;
  span: number;
  x: number;
  y: number;
};

export function computeRoadmapTreeLayout(
  roadmap: RoadmapRecord,
  allNodes: RoadmapNodeRecord[],
  direction: RoadmapLayoutDirection,
): TreeLayoutResult {
  const childrenByParent = new Map<string, RoadmapNodeRecord[]>();
  const nodeIds = new Set(allNodes.map((n) => n.id));

  for (const n of allNodes) {
    const parentKey = n.parentId && nodeIds.has(n.parentId) ? n.parentId : ROOT_NODE_ID;
    const list = childrenByParent.get(parentKey) ?? [];
    list.push(n);
    childrenByParent.set(parentKey, list);
  }

  for (const list of childrenByParent.values()) {
    list.sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
  }

  function buildTree(
    id: string,
    node: RoadmapNodeRecord | null,
    inheritedColor: string,
    visited: Set<string>,
  ): InternalTree {
    const rawChildren = (childrenByParent.get(id) ?? []).filter((c) => !visited.has(c.id));
    const branchColor = node?.color ? getDisplayTone(node.color) : inheritedColor;

    // Count all descendants regardless of collapse
    let descTotal = 0;
    let descDone = 0;
    const builtAll = rawChildren.map((child) => {
      const nextVisited = new Set(visited);
      nextVisited.add(child.id);
      const sub = buildTree(child.id, child, branchColor, nextVisited);
      descTotal += sub.descendantTotal + (child.nodeType === 'branch' ? 0 : 1);
      descDone +=
        sub.descendantDone + (child.nodeType !== 'branch' && child.status === 'done' ? 1 : 0);
      return sub;
    });

    const visibleChildren = node?.collapsed ? [] : builtAll;

    return {
      id,
      isRoot: node === null,
      node,
      width: node === null ? ROOT_W : NODE_W,
      height: node === null ? ROOT_H : nodeHeight(node),
      branchColor,
      children: visibleChildren,
      allChildCount: rawChildren.length,
      descendantTotal: descTotal,
      descendantDone: descDone,
      span: 0,
      x: 0,
      y: 0,
    };
  }

  const root = buildTree(ROOT_NODE_ID, null, getDisplayTone(roadmap.accentColor || '#10B981'), new Set([ROOT_NODE_ID]));

  if (direction === 'vertical') {
    const measureSpan = (t: InternalTree): number => {
      if (t.children.length === 0) {
        t.span = t.width;
        return t.span;
      }
      const childrenTotal =
        t.children.reduce((acc, c) => acc + measureSpan(c), 0) +
        GAP_X_VERT * (t.children.length - 1);
      t.span = Math.max(t.width, childrenTotal);
      return t.span;
    };

    const assignCoords = (t: InternalTree, left: number, top: number) => {
      t.x = left + (t.span - t.width) / 2;
      t.y = top;
      if (t.children.length === 0) return;

      const childrenTotal =
        t.children.reduce((acc, c) => acc + c.span, 0) + GAP_X_VERT * (t.children.length - 1);
      let cursor = left + (t.span - childrenTotal) / 2;
      const nextTop = top + t.height + GAP_Y_VERT;
      for (const child of t.children) {
        assignCoords(child, cursor, nextTop);
        cursor += child.span + GAP_X_VERT;
      }
    };

    measureSpan(root);
    assignCoords(root, CANVAS_PAD, CANVAS_PAD);
  } else {
    const measureSpan = (t: InternalTree): number => {
      if (t.children.length === 0) {
        t.span = t.height;
        return t.span;
      }
      const childrenTotal =
        t.children.reduce((acc, c) => acc + measureSpan(c), 0) +
        GAP_Y_HORIZ * (t.children.length - 1);
      t.span = Math.max(t.height, childrenTotal);
      return t.span;
    };

    const assignCoords = (t: InternalTree, left: number, top: number) => {
      t.x = left;
      t.y = top + (t.span - t.height) / 2;
      if (t.children.length === 0) return;

      const childrenTotal =
        t.children.reduce((acc, c) => acc + c.span, 0) + GAP_Y_HORIZ * (t.children.length - 1);
      let cursor = top + (t.span - childrenTotal) / 2;
      const nextLeft = left + t.width + GAP_X_HORIZ;
      for (const child of t.children) {
        assignCoords(child, nextLeft, cursor);
        cursor += child.span + GAP_Y_HORIZ;
      }
    };

    measureSpan(root);
    assignCoords(root, CANVAS_PAD, CANVAS_PAD);
  }

  const positioned: PositionedNode[] = [];
  const edges: TreeEdge[] = [];
  let maxX = 0;
  let maxY = 0;

  const collect = (t: InternalTree) => {
    positioned.push({
      id: t.id,
      isRoot: t.isRoot,
      node: t.node,
      x: t.x,
      y: t.y,
      width: t.width,
      height: t.height,
      branchColor: t.branchColor,
      childCount: t.allChildCount,
      descendantTotal: t.descendantTotal,
      descendantDone: t.descendantDone,
    });
    maxX = Math.max(maxX, t.x + t.width);
    maxY = Math.max(maxY, t.y + t.height);

    for (const child of t.children) {
      let path = '';
      if (direction === 'vertical') {
        const x1 = t.x + t.width / 2;
        const y1 = t.y + t.height;
        const x2 = child.x + child.width / 2;
        const y2 = child.y;
        const midY = (y1 + y2) / 2;
        path = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
      } else {
        const x1 = t.x + t.width;
        const y1 = t.y + t.height / 2;
        const x2 = child.x;
        const y2 = child.y + child.height / 2;
        const midX = (x1 + x2) / 2;
        path = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
      }

      const isDone =
        child.node?.status === 'done' ||
        (child.node?.nodeType === 'branch' &&
          child.descendantTotal > 0 &&
          child.descendantDone === child.descendantTotal);
      const isActive =
        child.node?.status === 'in_progress' ||
        (child.node?.nodeType === 'branch' && child.descendantDone > 0 && !isDone);

      edges.push({
        id: `${t.id}->${child.id}`,
        fromId: t.id,
        toId: child.id,
        path,
        color: child.branchColor,
        isDone,
        isActive,
      });

      collect(child);
    }
  };

  collect(root);

  return {
    nodes: positioned,
    edges,
    width: maxX + CANVAS_PAD,
    height: maxY + CANVAS_PAD,
  };
}
