import { Handle, Position } from '@xyflow/react';
import { ServiceTypeIcon, StatusBadge } from '../ui/index.jsx';
import { SERVICE_TYPE_LABELS } from '../../utils/constants.js';

const IMPACT_NODE_STYLES = {
  target: 'border-[#4F46E5] bg-indigo-50/70 ring-1 ring-[#4F46E5]/30',
  direct: 'border-[#D97706] bg-amber-50/70 ring-1 ring-[#D97706]/25',
  indirect: 'border-[#DC2626] bg-red-50/70 ring-1 ring-[#DC2626]/25',
  unaffected: 'border-slate-300 bg-white',
};

const CRITICALITY_DOT = {
  low: 'bg-slate-400',
  medium: 'bg-sky-500',
  high: 'bg-[#D97706]',
  critical: 'bg-[#DC2626]',
};

export function ServiceNode({ data, selected }) {
  const { service, impactState, impactDepth } = data;
  const baseTone = impactState
    ? IMPACT_NODE_STYLES[impactState] || IMPACT_NODE_STYLES.unaffected
    : 'border-[#E2E8F0] bg-white';

  const selectedRing = selected ? 'ring-2 ring-[#4F46E5] border-[#4F46E5]' : '';

  return (
    <div
      className={`w-[228px] rounded-lg border px-3 py-2.5 shadow-sm transition-colors ${baseTone} ${selectedRing}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !bg-slate-400 !border-white"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1.5 rounded bg-white border border-[#E2E8F0] text-slate-600 shrink-0">
            <ServiceTypeIcon type={service.type} className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F172A] truncate" title={service.name}>
              {service.name}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {SERVICE_TYPE_LABELS[service.type] || service.type}
            </p>
          </div>
        </div>
        <span
          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
            CRITICALITY_DOT[service.criticality] || CRITICALITY_DOT.low
          }`}
          title={`Criticality: ${service.criticality}`}
          aria-label={`Criticality: ${service.criticality}`}
        />
      </div>

      <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center justify-between gap-1 text-[11px]">
        <span className="text-[#64748B] capitalize">{service.criticality}</span>
        {impactState ? (
          <StatusBadge
            status={impactState}
            label={
              impactState === 'target'
                ? 'Target'
                : impactState === 'direct'
                  ? `Direct · d${impactDepth}`
                  : impactState === 'indirect'
                    ? `Indirect · d${impactDepth}`
                    : 'Unaffected'
            }
            className="!text-[10px] !px-1.5 !py-0"
          />
        ) : (
          <span className="font-mono text-slate-400">node</span>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !bg-slate-400 !border-white"
      />
    </div>
  );
}
