import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { DEMO_SCENARIOS, GITHUB_REPO_URL, buildImpactMap } from '../data/demoPreviewData.js';
import { DependencyGraph } from '../components/graph/DependencyGraph.jsx';
import {
  Button,
  Card,
  CriticalityBadge,
  ServiceTypeIcon,
  StatusBadge,
} from '../components/ui/index.jsx';

const DEFAULT_OUTCOMES = {};

export function DemoPreviewPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedId = searchParams.get('scenario');
  const scenario = DEMO_SCENARIOS.find((item) => item.id === requestedId) || DEMO_SCENARIOS[0];

  const [selectedServiceId, setSelectedServiceId] = useState(
    scenario.changeRequest.targetServiceId
  );
  // Local read-only simulator so visitors can see how readiness gates react.
  // Never persisted and never sent to any API endpoint.
  const [simulatedOutcomes, setSimulatedOutcomes] = useState(DEFAULT_OUTCOMES);

  const impactMap = useMemo(() => buildImpactMap(scenario), [scenario]);
  const serviceById = useMemo(() => new Map(scenario.services.map((s) => [s._id, s])), [scenario]);

  const handleScenarioSwitch = (nextId) => {
    const next = DEMO_SCENARIOS.find((item) => item.id === nextId);
    if (!next) return;
    setSearchParams({ scenario: next.id });
    setSelectedServiceId(next.changeRequest.targetServiceId);
    setSimulatedOutcomes({});
  };

  const setOutcome = (checkId, status) => {
    setSimulatedOutcomes((prev) => ({ ...prev, [checkId]: status }));
  };

  const directEntries = scenario.impactEntries.filter((e) => e.impactState === 'direct');
  const indirectEntries = scenario.impactEntries.filter((e) => e.impactState === 'indirect');
  const affectedIds = new Set(scenario.impactEntries.map((e) => e.serviceId));
  const unaffectedServices = scenario.services.filter((s) => !affectedIds.has(s._id));

  const totalRequired = scenario.sampleChecks.length;
  const passedRequired = scenario.sampleChecks.filter(
    (c) => simulatedOutcomes[c.id] === 'passed'
  ).length;
  const failedRequired = scenario.sampleChecks.filter(
    (c) => simulatedOutcomes[c.id] === 'failed'
  ).length;
  const pendingRequired = totalRequired - passedRequired - failedRequired;
  const percentage = totalRequired === 0 ? 0 : Math.round((passedRequired / totalRequired) * 100);
  const readyForApproval = totalRequired > 0 && passedRequired === totalRequired;

  const selectedImpact = impactMap.get(selectedServiceId) || null;
  const selectedService = serviceById.get(selectedServiceId) || null;

  const gates = [
    { label: 'Impact analysis completed', ok: true },
    { label: 'Impact snapshot matches current graph revision', ok: true },
    { label: 'At least one required validation check exists', ok: totalRequired > 0 },
    { label: 'Target service has required validation coverage', ok: true },
    { label: 'All affected services have required validation coverage', ok: true },
    {
      label: `All required validation checks passed (${passedRequired}/${totalRequired})`,
      ok: readyForApproval,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <div
                aria-hidden="true"
                className="w-7 h-7 rounded-md bg-[#4F46E5] text-white text-xs font-semibold flex items-center justify-center"
              >
                CL
              </div>
              <span className="text-sm font-semibold tracking-tight text-[#0F172A]">
                ChangeLens
              </span>
            </Link>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span className="text-xs sm:text-sm font-medium text-[#64748B] truncate hidden sm:inline">
              Read-Only Demo Preview
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#0F172A] px-2 py-1"
            >
              GitHub
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <Link to="/projects">
              <Button size="sm">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Open Workspace
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Clear synthetic demonstration banner */}
        <div
          role="note"
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs sm:text-sm text-indigo-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Synthetic Demonstration Data (Read-Only Preview).</strong> This preview runs
              entirely in your browser and never modifies the database. To persist projects, edit
              graphs, or approve changes, unlock the protected workspace with an access key.
            </span>
          </div>
          <Link
            to="/projects"
            className="text-xs font-semibold text-[#4F46E5] hover:underline shrink-0"
          >
            Unlock Workspace →
          </Link>
        </div>

        {/* Scenario switcher + header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
              {scenario.projectName} — {scenario.domain}
            </h1>
            <p className="text-sm text-[#64748B] max-w-3xl">{scenario.summary}</p>
          </div>

          <div
            role="group"
            aria-label="Choose demonstration scenario"
            className="inline-flex rounded-md border border-[#E2E8F0] bg-white p-0.5 self-start shrink-0"
          >
            {DEMO_SCENARIOS.map((item) => {
              const active = item.id === scenario.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleScenarioSwitch(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    active
                      ? 'bg-[#4F46E5] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  {item.projectName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Change Request summary */}
        <Card className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-[#64748B]">
                Sample Change Request
              </span>
              <CriticalityBadge level={scenario.changeRequest.priority} />
              <StatusBadge status="in_review" label="Preview: In Review" />
            </div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              {scenario.changeRequest.title}
            </h2>
            <p className="text-sm text-[#64748B]">{scenario.changeRequest.description}</p>
          </div>

          <dl className="grid grid-cols-3 gap-4 text-center shrink-0 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] pt-3 lg:pt-0 lg:pl-6">
            <div>
              <dt className="text-[11px] text-[#64748B]">Direct</dt>
              <dd className="text-lg font-semibold font-mono text-[#D97706]">
                {directEntries.length}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Indirect</dt>
              <dd className="text-lg font-semibold font-mono text-[#DC2626]">
                {indirectEntries.length}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#64748B]">Unaffected</dt>
              <dd className="text-lg font-semibold font-mono text-slate-600">
                {unaffectedServices.length}
              </dd>
            </div>
          </dl>
        </Card>

        {/* Graph + Selected Node Explanation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-8 overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0F172A]">
                Interactive Dependency Graph (A → B means A depends on B)
              </span>
              <span className="text-[#64748B]">Click a node to inspect its shortest path</span>
            </div>
            <DependencyGraph
              services={scenario.services}
              dependencies={scenario.dependencies}
              impactMap={impactMap}
              selectedServiceId={selectedServiceId}
              onSelectService={setSelectedServiceId}
              heightClass="h-[420px]"
            />
          </Card>

          <Card className="lg:col-span-4 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">Impact Explanation</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Reverse-dependency BFS visits each reachable dependent once and records the shortest
                hop path. Potential impact does not confirm a failure.
              </p>
            </div>

            {selectedService && (
              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ServiceTypeIcon
                      type={selectedService.type}
                      className="w-4 h-4 text-[#4F46E5] shrink-0"
                    />
                    <span className="text-sm font-semibold text-[#0F172A] truncate">
                      {selectedService.name}
                    </span>
                  </div>
                  <StatusBadge status={selectedImpact?.impactState || 'unaffected'} />
                </div>
                <p className="text-xs text-[#64748B]">{selectedService.description}</p>
                {selectedImpact ? (
                  <div className="pt-1 space-y-1">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Shortest path (depth {selectedImpact.depth})
                    </p>
                    <p className="text-xs font-mono text-[#0F172A] bg-white border border-[#E2E8F0] rounded px-2 py-1.5">
                      {selectedImpact.path.join(' → ')}
                    </p>
                    <p className="text-xs text-slate-600">{selectedImpact.explanation}</p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    No reverse-dependency path reaches this service from the target component.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Affected Path Summary
              </p>
              <ul className="space-y-1.5">
                {scenario.impactEntries.map((entry) => {
                  const svc = serviceById.get(entry.serviceId);
                  return (
                    <li key={entry.serviceId}>
                      <button
                        type="button"
                        onClick={() => setSelectedServiceId(entry.serviceId)}
                        className={`w-full text-left px-2.5 py-2 rounded-md border text-xs transition-colors ${
                          selectedServiceId === entry.serviceId
                            ? 'border-[#4F46E5] bg-indigo-50/60'
                            : 'border-[#E2E8F0] hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#0F172A]">{svc?.name}</span>
                          <StatusBadge status={entry.impactState} />
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-[#64748B] truncate">
                          {entry.path.join(' → ')}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Card>
        </div>

        {/* Checklist Preview + Readiness Explanation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7 overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Sample Validation Checklist (Interactive Preview)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Toggle outcomes locally to see how readiness gates respond. Nothing is saved.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSimulatedOutcomes({})}
                disabled={Object.keys(simulatedOutcomes).length === 0}
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset
              </Button>
            </div>

            <ul className="divide-y divide-[#E2E8F0]">
              {scenario.sampleChecks.map((check) => {
                const state = simulatedOutcomes[check.id] || 'pending';
                return (
                  <li key={check.id} className="px-5 py-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0F172A]">{check.title}</span>
                          <StatusBadge status="required" />
                          <StatusBadge status="generated" />
                        </div>
                        <p className="text-xs text-[#64748B]">
                          <strong className="text-slate-700">{check.serviceName}</strong> ·
                          Expected: {check.expectedResult}
                        </p>
                      </div>
                      <StatusBadge status={state} />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#64748B] mr-1">Simulate outcome:</span>
                      {['pending', 'passed', 'failed'].map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setOutcome(check.id, option)}
                          aria-pressed={state === option}
                          className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                            state === option
                              ? option === 'passed'
                                ? 'bg-green-50 text-green-700 border-green-300'
                                : option === 'failed'
                                  ? 'bg-red-50 text-red-700 border-red-300'
                                  : 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-white text-slate-600 border-[#E2E8F0] hover:bg-slate-50'
                          }`}
                        >
                          {option.charAt(0).toUpperCase() + option.slice(1)}
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card className="lg:col-span-5 overflow-hidden self-start">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className={`w-4 h-4 ${readyForApproval ? 'text-[#16A34A]' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  How Release Readiness Works
                </h3>
              </div>
              <StatusBadge
                status={readyForApproval ? 'passed' : 'failed'}
                label={readyForApproval ? 'Eligible' : 'Blocked'}
              />
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-semibold tabular-nums text-[#0F172A]">
                    {percentage}%
                  </span>
                  <span className="text-xs font-mono text-[#64748B]">
                    {passedRequired} / {totalRequired} passed · {failedRequired} failed ·{' '}
                    {pendingRequired} pending
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      readyForApproval
                        ? 'bg-[#16A34A]'
                        : failedRequired > 0
                          ? 'bg-[#DC2626]'
                          : 'bg-[#4F46E5]'
                    }`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#64748B]">
                  Readiness = Required checks passed / Total required checks × 100. A 100% score
                  alone cannot approve a change if coverage is missing or the graph snapshot is
                  stale.
                </p>
              </div>

              <ul className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md text-xs">
                {gates.map((gate) => (
                  <li key={gate.label} className="px-3 py-2 flex items-center gap-2">
                    {gate.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                    )}
                    <span className={gate.ok ? 'text-slate-700' : 'text-[#0F172A] font-medium'}>
                      {gate.label}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="pt-1 flex flex-col gap-2">
                <Link to="/projects">
                  <Button className="w-full">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    Open Protected Workspace
                  </Button>
                </Link>
                <p className="text-[11px] text-[#64748B] text-center">
                  In the live workspace, approval requires a server transaction and locks the record
                  read-only.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
