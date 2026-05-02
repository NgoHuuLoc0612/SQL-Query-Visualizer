"use client";
import React, { useCallback, useEffect } from "react";
import ReactFlow, {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  Panel,
  useReactFlow,
} from "reactflow";
import "reactflow/dist/style.css";
import { nodeTypes } from "./SqlNodes";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Maximize2,
  LayoutTemplate,
  Info,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";

const complexityColors = {
  simple: "success",
  moderate: "info",
  complex: "warning",
  very_complex: "critical",
} as const;

export function SqlFlowCanvas() {
  const { nodes: storeNodes, edges: storeEdges, analysis, selectedNodeId, setSelectedNodeId } = useAppStore();
  const [nodes, setNodes, onNodesChange] = useNodesState(storeNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(storeEdges);
  const { fitView } = useReactFlow();

  // Sync store → local flow state
  useEffect(() => {
    setNodes(storeNodes);
    setEdges(storeEdges);
    setTimeout(() => fitView({ duration: 600, padding: 0.15 }), 100);
  }, [storeNodes, storeEdges, setNodes, setEdges, fitView]);

  const onNodeClick = useCallback((_: any, node: any) => {
    setSelectedNodeId(node.id);
  }, [setSelectedNodeId]);

  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, [setSelectedNodeId]);

  // Update selected state on nodes
  const nodesWithSelection = nodes.map((n) => ({
    ...n,
    selected: n.id === selectedNodeId,
  }));

  return (
    <div style={{ width: "100%", height: "100%" }} className="bg-[hsl(var(--canvas-bg))]">
      <ReactFlow
        nodes={nodesWithSelection}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
        deleteKeyCode={null}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          color="rgba(255,255,255,0.05)"
        />

        <Controls
          showInteractive={false}
          className="shadow-xl"
        />

        <MiniMap
          nodeStrokeWidth={2}
          nodeColor={(node) => {
            switch (node.data?.type) {
              case "table": return "#3b9eca";
              case "join": return "#6366f1";
              case "filter": return "#f59e0b";
              case "aggregate": return "#10b981";
              case "projection": return "#06b6d4";
              case "sort": return "#f97316";
              case "cte": return "#8b5cf6";
              case "subquery": return "#ec4899";
              default: return "#4a5568";
            }
          }}
          maskColor="rgba(0,0,0,0.4)"
        />

        {/* Stats Panel */}
        {analysis && (
          <Panel position="top-left">
            <div className="flex items-center gap-2 bg-card/90 backdrop-blur border border-border rounded-lg px-3 py-2 shadow-lg">
              <Info size={14} className="text-muted-foreground" />
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Tables:</span>
                <span className="font-mono text-foreground">{analysis.tables.length}</span>
                <span className="text-border">|</span>
                <span className="text-muted-foreground">Joins:</span>
                <span className="font-mono text-foreground">{analysis.joins.length}</span>
                {analysis.subqueries.length > 0 && (
                  <>
                    <span className="text-border">|</span>
                    <span className="text-muted-foreground">Subqueries:</span>
                    <span className="font-mono text-foreground">{analysis.subqueries.length}</span>
                  </>
                )}
                <span className="text-border">|</span>
                <Badge
                  variant={complexityColors[analysis.complexity]}
                  className="text-[10px] h-4"
                >
                  {analysis.complexity}
                </Badge>
              </div>
            </div>
          </Panel>
        )}

        {/* Empty state */}
        {storeNodes.length === 0 && (
          <Panel position="top-center">
            <div className="flex flex-col items-center gap-3 mt-32 text-center">
              <div className="w-16 h-16 rounded-2xl bg-secondary/50 border border-border flex items-center justify-center">
                <LayoutTemplate size={28} className="text-muted-foreground" />
              </div>
              <div>
                <p className="text-foreground font-medium">Enter a SQL query to visualize</p>
                <p className="text-muted-foreground text-sm mt-1">
                  The execution plan will appear here as an interactive flow diagram
                </p>
              </div>
            </div>
          </Panel>
        )}
      </ReactFlow>
    </div>
  );
}

export default SqlFlowCanvas;
