import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  GitBranch,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { DEMO_SCENARIOS, GITHUB_REPO_URL, buildImpactMap } from '../data/demoPreviewData.js';
import { DependencyGraph } from '../components/graph/DependencyGraph.jsx';
import { Button, Card, CriticalityBadge, StatusBadge } from '../components/ui/index.jsx';

const PREVIEW_TABS = [
  { id: 'impact', label: 'Impact Analysis' },
  { id: 'checklist', label: 'Validation Checklist' },
  { id: 'readiness', label: 'Release Readiness' },
];

export function LandingPage() {
  const shopflow = DEMO_SCENARIOS[0];
  const impactMap = useMemo(() => buildImpactMap(shopflow), [shopflow]);
  const [activeTab, setActiveTab] = useState('impact');
  const [selectedServiceId, setSelectedServiceId] = useState(
    shopflow.changeRequest.targetServiceId
  );

  const selectedImpact = impactMap.get(selectedServiceId) || null;
  const selectedService = shopflow.services.find((s) => s._id === selectedServiceId) || null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Navigation */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div
              aria-hidden="true"
              className="w-7 h-7 rounded-md bg-[#4F46E5] text-white text-xs font-semibold flex items-center justify-center"
            >
              CL
            </div>
            <span className="text-sm font-semibold tracking-tight text-[#0F172A]">ChangeLens</span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden sm:flex items-center gap-6 text-sm"
          >
            <a href="#workflow" className="text-slate-600 hover:text-[#0F172A] transition-colors">
              Workflow
            </a>
            <a href="#preview" className="text-slate-600 hover:text-[#0F172A] transition-colors">
              Preview
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0F172A] transition-colors"
            >
              GitHub
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link to="/demo">
              <Button variant="secondary" size="sm">
                Explore Demo
              </Button>
            </Link>
            <Link to="/projects">
              <Button size="sm">Open Workspace</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-[#E2E8F0] bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#0F172A] leading-tight">
                Map service dependencies. Verify changes before release.
              </h1>
              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                ChangeLens helps engineering teams trace which services depend on a component before
                an API or schema change ships. Run reverse-dependency impact analysis, track manual
                validation checks, and gate approval on current evidence.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/demo">
                  <Button>
                    Explore Demo
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/projects">
                  <Button variant="secondary">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    Open Workspace
                  </Button>
                </Link>
              </div>

              <p className="text-xs text-[#64748B] leading-relaxed">
                No passkey required for the read-only demo preview. The live workspace stays
                protected by <code className="font-mono text-slate-700">DEMO_ACCESS_KEY</code>.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              <div className="rounded-lg border border-[#E2E8F0] overflow-hidden bg-[#F8FAFC]">
                <div className="px-3.5 py-2 border-b border-[#E2E8F0] bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[#0F172A]">{shopflow.projectName}</span>
                    <span className="text-[#64748B]">·</span>
                    <span className="text-[#64748B] truncate">
                      Target:{' '}
                      {
                        shopflow.services.find(
                          (s) => s._id === shopflow.changeRequest.targetServiceId
                        )?.name
                      }
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Target
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      Direct (2)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                      Indirect (1)
                    </span>
                  </div>
                </div>

                <DependencyGraph
                  services={shopflow.services}
                  dependencies={shopflow.dependencies}
                  impactMap={impactMap}
                  selectedServiceId={selectedServiceId}
                  onSelectService={setSelectedServiceId}
                  heightClass="h-[340px] sm:h-[380px]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] px-0.5">
                <span>
                  Synthetic demonstration graph · Edge <code className="font-mono">A → B</code>{' '}
                  means A depends on B.
                </span>
                {selectedService && (
                  <span className="text-slate-700 font-medium">
                    Selected: {selectedService.name}
                    {selectedImpact
                      ? ` · ${selectedImpact.impactState === 'target' ? 'Target' : `Depth ${selectedImpact.depth}`}`
                      : ' · Unaffected'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Three-step workflow */}
        <section id="workflow" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="max-w-2xl mb-8">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
              Three-step change validation workflow
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Every decision traces back to the registered dependency graph and recorded manual
              verification notes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E2E8F0] rounded-lg bg-white divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
            <div className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-[#4F46E5]">
                <GitBranch className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs font-mono font-semibold uppercase tracking-wider">
                  01 · Analyze
                </span>
              </div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Reverse-dependency BFS traversal
              </h3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Identify direct (1-hop) and indirect (2+ hop) dependents with shortest explanation
                paths and cycle detection. Snapshots bind to the project graph revision so stale
                results are flagged immediately.
              </p>
            </div>

            <div className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-[#4F46E5]">
                <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs font-mono font-semibold uppercase tracking-wider">
                  02 · Validate
                </span>
              </div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Structured manual verification
              </h3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Generate required checks for the target and every affected service from service-type
                templates. Add custom checks and record actual outcomes honestly as pending, passed,
                or failed.
              </p>
            </div>

            <div className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-[#4F46E5]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs font-mono font-semibold uppercase tracking-wider">
                  03 · Approve
                </span>
              </div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                Server-enforced release gates
              </h3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Approval checks six backend gates inside a MongoDB snapshot transaction: current
                snapshot, complete service coverage, at least one required check, and zero pending
                or failed checks.
              </p>
            </div>
          </div>
        </section>

        {/* Product preview switcher */}
        <section id="preview" className="border-t border-[#E2E8F0] bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
                  Inside a change review
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Rendered with ChangeLens interface components using synthetic ShopFlow sample
                  data.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Product preview views"
                className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 self-start sm:self-auto"
              >
                {PREVIEW_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                        active
                          ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E8F0]'
                          : 'text-[#64748B] hover:text-[#0F172A] border border-transparent'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTab === 'impact' && (
              <Card className="overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-slate-50/60 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {shopflow.changeRequest.title}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {shopflow.projectName} · {shopflow.changeRequest.changeTypeLabel} · Graph rev{' '}
                      {shopflow.changeRequest.graphRevision}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CriticalityBadge level={shopflow.changeRequest.priority} />
                    <StatusBadge status="in_review" />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                      <tr>
                        <th className="px-5 py-2.5">Service</th>
                        <th className="px-5 py-2.5">Impact</th>
                        <th className="px-5 py-2.5">Hops</th>
                        <th className="px-5 py-2.5">Shortest Explanation Path</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {shopflow.impactEntries.map((entry) => {
                        const svc = shopflow.services.find((s) => s._id === entry.serviceId);
                        return (
                          <tr key={entry.serviceId}>
                            <td className="px-5 py-3 font-medium text-[#0F172A]">{svc?.name}</td>
                            <td className="px-5 py-3">
                              <StatusBadge status={entry.impactState} />
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-slate-600">
                              {entry.depth}
                            </td>
                            <td className="px-5 py-3 text-xs font-mono text-slate-700">
                              {entry.path.join(' → ')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {activeTab === 'checklist' && (
              <Card className="overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-slate-50/60 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    Generated Manual Validation Checks (Sample)
                  </p>
                  <span className="text-xs text-[#64748B]">Human-recorded evidence only</span>
                </div>
                <ul className="divide-y divide-[#E2E8F0]">
                  {shopflow.sampleChecks.map((check) => (
                    <li
                      key={check.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#0F172A]">{check.title}</span>
                          <StatusBadge status="required" />
                          <StatusBadge status="generated" />
                        </div>
                        <p className="text-xs text-[#64748B]">
                          <span className="font-medium text-slate-700">{check.serviceName}</span> ·
                          Expected: {check.expectedResult}
                        </p>
                      </div>
                      <StatusBadge status="pending" className="self-start shrink-0" />
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {activeTab === 'readiness' && (
              <Card className="p-5 sm:p-6">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0F172A]">Sample Readiness</span>
                      <StatusBadge status="failed" label="Blocked" />
                    </div>
                    <p className="text-3xl font-semibold tabular-nums text-[#0F172A]">0%</p>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full w-0 bg-[#4F46E5]" />
                    </div>
                    <p className="text-xs text-[#64748B]">
                      0 / 4 required checks passed. Approval remains blocked whenever any check is
                      pending, failed, uncovered, or tied to an outdated graph revision.
                    </p>
                  </div>

                  <ul className="md:col-span-8 divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md text-xs">
                    {[
                      { ok: true, label: 'Impact analysis completed' },
                      { ok: true, label: 'Impact snapshot matches current graph revision' },
                      { ok: true, label: 'At least one required validation check exists' },
                      { ok: true, label: 'Target service has required validation coverage' },
                      {
                        ok: true,
                        label: 'All affected services have required validation coverage',
                      },
                      { ok: false, label: 'All required validation checks passed (0 of 4)' },
                    ].map((gate) => (
                      <li key={gate.label} className="px-3.5 py-2.5 flex items-center gap-2">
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
                </div>
              </Card>
            )}

            {/* Demo projects strip */}
            <div className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {DEMO_SCENARIOS.map((scenario) => (
                <Card key={scenario.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        {scenario.projectName}
                      </h3>
                      <span className="text-xs text-[#64748B]">{scenario.domain}</span>
                    </div>
                    <p className="text-xs text-[#64748B] leading-relaxed">{scenario.summary}</p>
                    <p className="text-xs font-medium text-slate-700 pt-1">
                      Scenario: {scenario.changeRequest.changeTypeLabel}
                    </p>
                  </div>
                  <Link
                    to={`/demo?scenario=${scenario.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#4F46E5] hover:underline self-start"
                  >
                    Open in Demo Preview
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#64748B]">
          <div>
            <span className="font-semibold text-[#0F172A]">ChangeLens</span> — Dependency-Aware
            Software Change Impact & Validation Platform
          </div>
          <div className="flex items-center gap-4">
            <Link to="/demo" className="hover:text-[#0F172A]">
              Demo Preview
            </Link>
            <Link to="/projects" className="hover:text-[#0F172A]">
              Workspace
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#0F172A]"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
