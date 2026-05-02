import dagre from "dagre";
import { Position } from "reactflow";
import {
  SqlAnalysis,
  SqlFlowNode,
  SqlFlowEdge,
  TableNodeData,
  JoinNodeData,
  FilterNodeData,
  AggregateNodeData,
  SortNodeData,
  ProjectionNodeData,
  CteNodeData,
  SubqueryNodeData,
} from "@/types";

const NODE_WIDTH = 240;
const NODE_HEIGHT = 120;

// ──────────────────────────────────────────
// Main layout builder
// ──────────────────────────────────────────

export function buildFlowFromAnalysis(
  analysis: SqlAnalysis
): { nodes: SqlFlowNode[]; edges: SqlFlowEdge[] } {
  const nodes: SqlFlowNode[] = [];
  const edges: SqlFlowEdge[] = [];
  let nodeId = 0;

  const nextId = () => `node-${++nodeId}`;

  // Track last "output" node id for chaining
  const tableNodeIds: string[] = [];
  const joinNodeIds: string[] = [];

  // ─── CTEs ───
  const cteNodeMap: Record<string, string> = {};
  for (const cte of analysis.ctes) {
    const id = nextId();
    nodes.push({
      id,
      type: "cteNode",
      position: { x: 0, y: 0 },
      data: {
        type: "cte",
        name: cte.name,
        query: cte.query,
      } as CteNodeData,
    });
    cteNodeMap[cte.name.toLowerCase()] = id;
  }

  // ─── Tables ───
  for (const table of analysis.tables) {
    const id = nextId();
    const isCteRef = cteNodeMap[table.name.toLowerCase()];

    nodes.push({
      id,
      type: "tableNode",
      position: { x: 0, y: 0 },
      data: {
        type: "table",
        tableName: table.name,
        alias: table.alias,
        schema: table.schema,
      } as TableNodeData,
    });
    tableNodeIds.push(id);

    // Link CTE reference
    if (isCteRef) {
      edges.push(createEdge(isCteRef, id, "cte-ref"));
    }
  }

  // ─── Subqueries ───
  for (let i = 0; i < analysis.subqueries.length; i++) {
    const id = nextId();
    nodes.push({
      id,
      type: "subqueryNode",
      position: { x: 0, y: 0 },
      data: {
        type: "subquery",
        sql: analysis.subqueries[i],
        alias: `subquery_${i + 1}`,
      } as SubqueryNodeData,
    });
    tableNodeIds.push(id);
  }

  // ─── JOINs ───
  let lastOutputIds: string[] = [...tableNodeIds];

  if (analysis.joins.length > 0) {
    // First join connects first two tables
    const firstJoinId = nextId();
    nodes.push({
      id: firstJoinId,
      type: "joinNode",
      position: { x: 0, y: 0 },
      data: {
        type: "join",
        joinType: analysis.joins[0].type,
        condition: analysis.joins[0].condition,
        leftTable: tableNodeIds[0]
          ? analysis.tables[0]?.name || "table"
          : "input",
        rightTable: analysis.joins[0].table,
      } as JoinNodeData,
    });

    // Connect first two tables to first join
    if (tableNodeIds[0]) {
      edges.push(createEdge(tableNodeIds[0], firstJoinId, "join-left"));
    }
    if (tableNodeIds[1]) {
      edges.push(createEdge(tableNodeIds[1], firstJoinId, "join-right"));
    }

    joinNodeIds.push(firstJoinId);
    lastOutputIds = [firstJoinId];

    // Additional joins chain from previous join
    for (let i = 1; i < analysis.joins.length; i++) {
      const joinId = nextId();
      nodes.push({
        id: joinId,
        type: "joinNode",
        position: { x: 0, y: 0 },
        data: {
          type: "join",
          joinType: analysis.joins[i].type,
          condition: analysis.joins[i].condition,
          leftTable: "previous",
          rightTable: analysis.joins[i].table,
        } as JoinNodeData,
      });

      edges.push(createEdge(lastOutputIds[0], joinId, `join-chain-${i}`));

      // Connect the corresponding table
      const tableIdx = i + 1;
      if (tableNodeIds[tableIdx]) {
        edges.push(
          createEdge(tableNodeIds[tableIdx], joinId, `table-to-join-${i}`)
        );
      }

      lastOutputIds = [joinId];
      joinNodeIds.push(joinId);
    }
  }

  // ─── WHERE Filter ───
  let filterNodeId: string | null = null;
  if (analysis.filters.length > 0) {
    filterNodeId = nextId();
    nodes.push({
      id: filterNodeId,
      type: "filterNode",
      position: { x: 0, y: 0 },
      data: {
        type: "filter",
        expression: analysis.filters.map((f) => f.expression).join(" AND "),
        columns: analysis.filters.flatMap((f) => f.columns),
      } as FilterNodeData,
    });

    for (const srcId of lastOutputIds) {
      edges.push(createEdge(srcId, filterNodeId, "filter-in"));
    }
    lastOutputIds = [filterNodeId];
  }

  // ─── GROUP BY / Aggregation ───
  let aggNodeId: string | null = null;
  if (analysis.aggregates.length > 0 || analysis.groupBy.length > 0) {
    aggNodeId = nextId();
    nodes.push({
      id: aggNodeId,
      type: "aggregateNode",
      position: { x: 0, y: 0 },
      data: {
        type: "aggregate",
        functions: analysis.aggregates,
        groupBy: analysis.groupBy,
      } as AggregateNodeData,
    });

    for (const srcId of lastOutputIds) {
      edges.push(createEdge(srcId, aggNodeId, "agg-in"));
    }
    lastOutputIds = [aggNodeId];
  }

  // ─── ORDER BY / LIMIT ───
  let sortNodeId: string | null = null;
  if (analysis.orderBy.length > 0 || analysis.limit !== undefined) {
    sortNodeId = nextId();
    nodes.push({
      id: sortNodeId,
      type: "sortNode",
      position: { x: 0, y: 0 },
      data: {
        type: "sort",
        orderBy: analysis.orderBy,
        limit: analysis.limit,
      } as SortNodeData,
    });

    for (const srcId of lastOutputIds) {
      edges.push(createEdge(srcId, sortNodeId, "sort-in"));
    }
    lastOutputIds = [sortNodeId];
  }

  // ─── Projection (SELECT columns) ───
  const projectionId = nextId();
  nodes.push({
    id: projectionId,
    type: "projectionNode",
    position: { x: 0, y: 0 },
    data: {
      type: "projection",
      columns: analysis.columns,
      hasDistinct: analysis.hasDistinct,
    } as ProjectionNodeData,
  });

  for (const srcId of lastOutputIds) {
    edges.push(createEdge(srcId, projectionId, "proj-in"));
  }

  // ─── Layout with Dagre ───
  applyDagreLayout(nodes, edges);

  return { nodes, edges };
}

// ──────────────────────────────────────────
// Dagre auto-layout
// ──────────────────────────────────────────

function applyDagreLayout(nodes: SqlFlowNode[], edges: SqlFlowEdge[]) {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({
    rankdir: "TB",
    nodesep: 60,
    ranksep: 80,
    edgesep: 20,
    marginx: 40,
    marginy: 40,
  });

  nodes.forEach((node) => {
    const height = getNodeHeight(node);
    dagreGraph.setNode(node.id, {
      width: NODE_WIDTH,
      height,
    });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = Position.Top;
    node.sourcePosition = Position.Bottom;
    node.position = {
      x: nodeWithPosition.x - NODE_WIDTH / 2,
      y: nodeWithPosition.y - getNodeHeight(node) / 2,
    };
  });
}

function getNodeHeight(node: SqlFlowNode): number {
  const data = node.data;
  switch (data.type) {
    case "table": return 100;
    case "join": return 120;
    case "filter": return 130;
    case "aggregate": return 140;
    case "projection": return 150;
    case "sort": return 120;
    case "subquery": return 160;
    case "cte": return 140;
    default: return NODE_HEIGHT;
  }
}

function createEdge(
  source: string,
  target: string,
  id: string
): SqlFlowEdge {
  return {
    id: `edge-${id}-${source}-${target}`,
    source,
    target,
    type: "smoothstep",
    animated: true,
    style: { stroke: "hsl(199, 60%, 45%)", strokeWidth: 2 },
  };
}
