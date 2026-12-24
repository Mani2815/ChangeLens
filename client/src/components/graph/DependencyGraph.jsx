import { useMemo } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import { useEffect } from 'react';
import { GitBranch } from 'lucide-react';
import { ServiceNode } from './ServiceNode.jsx';
import { EmptyState } from '../ui/index.jsx';
import { buildLayeredPositions } from '../../utils/graphLayout.js';
import { extractId } from '../../utils/formatters.js';

const nodeTypes = { serviceNode: ServiceNode };

/**
 * Reusable interactive React Flow graph canvas.
 * Edge convention: A -> B means service A depends on service B.
 * Positions are calculated deterministically in client view state (not persisted).
 */
export function DependencyGraph({
  services = [],
  dependencies = [],
  impactMap = null,
  selectedServiceId = '',
  onSelectService,
  heightClass = 'h-[520px]',
}) {
  const initialData = useMemo(() => {
    const positions = buildLayeredPositions(services);

    const nodes = services.map((service) => {
      const impact = impactMap ? impactMap.get(service._id) : null;
      return {
        id: service._id,
        type: 'serviceNode',
        position: positions.get(service._id) || { x: 0, y: 0 },
        selected: service._id === selectedServiceId,
        data: {
          service,
          impactState: impactMap ? impact?.impactState || 'unaffected' : null,
          impactDepth: impact?.depth ?? null,
        },
      };
    });

    const edges = dependencies.map((dep) => {
      const source = extractId(dep.sourceServiceId);
      const target = extractId(dep.targetServiceId);

      let stroke = '#94A3B8';
      let strokeWidth = 1.5;

      if (impactMap) {
        const sourceImpact = impactMap.get(source);
        const targetImpact = impactMap.get(target);
        if (sourceImpact?.impactState === 'direct' && targetImpact?.impactState === 'target') {
          stroke = '#D97706';
          strokeWidth = 2.25;
        } else if (sourceImpact?.impactState === 'indirect' && targetImpact) {
          stroke = '#DC2626';
          strokeWidth = 2;
        } else {
          stroke = '#CBD5E1';
        }
      } else if (
        selectedServiceId &&
        (source === selectedServiceId || target === selectedServiceId)
      ) {
        stroke = '#4F46E5';
        strokeWidth = 2.25;
      }

      return {
        id: dep._id,
        source,
        target,
        type: 'smoothstep',
        label: dep.type,
        labelStyle: { fontSize: 10, fill: '#475569', fontWeight: 500 },
        labelBgStyle: { fill: '#FFFFFF', fillOpacity: 0.9 },
        labelBgPadding: [4, 2],
        labelBgBorderRadius: 4,
        style: { stroke, strokeWidth },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
          width: 16,
          height: 16,
        },
      };
    });

    return { nodes, edges };
  }, [services, dependencies, impactMap, selectedServiceId]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialData.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialData.edges);

  useEffect(() => {
    setNodes(initialData.nodes);
    setEdges(initialData.edges);
  }, [initialData, setNodes, setEdges]);

  if (services.length === 0) {
    return (
      <EmptyState
        icon={<GitBranch className="w-4 h-4" />}
        title="No services to visualize"
        description="Register services in the Service Catalog to render the dependency graph."
      />
    );
  }

  return (
    <div
      className={`${heightClass} w-full rounded-lg border border-[#E2E8F0] bg-white overflow-hidden`}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(_event, node) => onSelectService?.(node.id)}
        onPaneClick={() => onSelectService?.('')}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.25}
        maxZoom={1.75}
        nodesConnectable={false}
      >
        <Background color="#E2E8F0" gap={20} size={1} />
        <Controls showInteractive={false} />
        <MiniMap
          nodeColor={(node) => {
            const state = node.data?.impactState;
            if (state === 'target') return '#4F46E5';
            if (state === 'direct') return '#D97706';
            if (state === 'indirect') return '#DC2626';
            return '#94A3B8';
          }}
          pannable
          zoomable
        />
      </ReactFlow>
    </div>
  );
}
