import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ExternalLink, XCircle } from 'lucide-react';
import { DEMO_SCENARIOS, GITHUB_REPO_URL, buildImpactMap } from '../data/demoPreviewData.js';
import { DependencyGraph } from '../components/graph/DependencyGraph.jsx';
import { Button, StatusBadge } from '../components/ui/index.jsx';

const PREVIEW_TABS = [
  { id: 'impact', label: 'Impact analysis' },
  { id: 'checklist', label: 'Validation checklist' },
  { id: 'readiness', label: 'Release readiness' },
];

export function LandingPage() {
  const shopflow = DEMO_SCENARIOS[0];
  const impactMap = useMemo(() => buildImpactMap(shopflow), [shopflow]);
  const [selectedServiceId, setSelectedServiceId] = useState(
    shopflow.changeRequest.targetServiceId
  );
  const [activeTab, setActiveTab] = useState('impact');

  const selectedService = shopflow.services.find((s) => s._id === selectedServiceId) || null;
  const selectedImpact = impactMap.get(selectedServiceId) || null;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111111] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5E5E5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded bg-[#111111] text-white text-xs font-semibold tracking-tight flex items-center justify-center"
            >
              CL
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-[#111111]">
              ChangeLens
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden sm:flex items-center gap-7 text-sm"
          >
            <a
              href="#how-it-works"
              className="text-neutral-600 hover:text-[#111111] transition-colors"
            >
              How It Works
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-neutral-600 hover:text-[#111111] transition-colors"
            >
              GitHub
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </nav>

          <Link to="/projects" className="shrink-0">
            <Button size="sm">Launch Demo</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-white border-b border-[#E5E5E5]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-4">
                <h1 className="text-4xl sm:text-[44px] font-semibold tracking-[-0.03em] leading-[1.08] text-[#111111]">
                  Know the impact before you ship.
                </h1>
                <p className="text-base text-neutral-600 leading-relaxed max-w-md">
                  Dependency-aware change impact analysis and release readiness. Map services, trace
                  direct and indirect dependents, record manual validation, and gate approval on
                  current graph evidence.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link to="/projects">
                  <Button>
                    Launch Demo
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </Link>
                <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                  <Button variant="secondary">
                    View Source Code
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </a>
              </div>

              <p className="text-xs text-neutral-500">
                Opens directly into the live MongoDB-backed demo workspace with TalentHub and
                ShopFlow preloaded.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              <div className="rounded border border-[#E5E5E5] overflow-hidden bg-[#FAFAFA]">
                <div className="px-4 py-2.5 bg-white border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[#111111]">ShopFlow</span>
                    <span className="text-neutral-300">/</span>
                    <span className="text-neutral-600 truncate">
                      Inventory Database schema change
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-neutral-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#EA580C]" aria-hidden="true" />
                      Target
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#D97706]" aria-hidden="true" />
                      Direct (2)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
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

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                <span>
                  Interactive preview · Edge <code className="font-mono text-[#111111]">A → B</code>{' '}
                  means A depends on B.
                </span>
                {selectedService && (
                  <span className="text-[#111111] font-medium">
                    {selectedService.name}
                    {selectedImpact ? ` · ${selectedImpact.path.join(' → ')}` : ' · Unaffected'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-20 space-y-12"
        >
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-mono font-medium uppercase tracking-wider text-[#C2410C]">
              How It Works
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111111]">
              Three steps from change request to release decision.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 border-t border-[#E5E5E5]">
            <div className="pt-6 md:pr-8 pb-6 md:pb-0 border-b md:border-b-0 md:border-r border-[#E5E5E5] space-y-2">
              <span className="text-xs font-mono text-[#C2410C]">01</span>
              <h3 className="text-base font-semibold text-[#111111]">Analyze dependencies</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Reverse-dependency BFS traversal finds every direct (1-hop) and indirect (2+ hop)
                dependent, reconstructs the shortest explanation path, and detects directed cycles.
              </p>
            </div>

            <div className="pt-6 md:px-8 pb-6 md:pb-0 border-b md:border-b-0 md:border-r border-[#E5E5E5] space-y-2">
              <span className="text-xs font-mono text-[#C2410C]">02</span>
              <h3 className="text-base font-semibold text-[#111111]">Validate affected services</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Required manual checks are generated for the target and every impacted service.
                Engineers record actual verification outcomes as pending, passed, or failed.
              </p>
            </div>

            <div className="pt-6 md:pl-8 space-y-2">
              <span className="text-xs font-mono text-[#C2410C]">03</span>
              <h3 className="text-base font-semibold text-[#111111]">
                Approve changes confidently
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Six server-side gates enforce snapshot freshness, complete service coverage, and
                zero pending or failed required checks inside a MongoDB snapshot transaction.
              </p>
            </div>
          </div>

          {/* Interactive component snapshot */}
          <div className="border border-[#E5E5E5] rounded bg-white overflow-hidden">
            <div className="px-4 sm:px-5 py-3 border-b border-[#E5E5E5] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium text-neutral-600">
                Sample change review · <span className="text-[#111111]">ShopFlow</span>
              </div>
              <div
                role="tablist"
                aria-label="Change review views"
                className="flex items-center gap-1"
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
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'text-neutral-600 hover:bg-neutral-200/70 hover:text-[#111111]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTab === 'impact' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-white border-b border-[#E5E5E5] text-xs font-medium text-neutral-500">
                    <tr>
                      <th className="px-5 py-3">Service</th>
                      <th className="px-5 py-3">Classification</th>
                      <th className="px-5 py-3">Hops</th>
                      <th className="px-5 py-3">Shortest dependency path</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5]">
                    {shopflow.impactEntries.map((entry) => {
                      const svc = shopflow.services.find((s) => s._id === entry.serviceId);
                      return (
                        <tr key={entry.serviceId}>
                          <td className="px-5 py-3 font-medium text-[#111111]">{svc?.name}</td>
                          <td className="px-5 py-3">
                            <StatusBadge status={entry.impactState} />
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-neutral-600">
                            {entry.depth}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-neutral-700">
                            {entry.path.join(' → ')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'checklist' && (
              <ul className="divide-y divide-[#E5E5E5]">
                {shopflow.sampleChecks.map((check) => (
                  <li
                    key={check.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-medium text-[#111111]">{check.title}</p>
                      <p className="text-xs text-neutral-500">
                        <span className="font-medium text-neutral-700">{check.serviceName}</span> ·{' '}
                        {check.expectedResult}
                      </p>
                    </div>
                    <StatusBadge status="pending" className="self-start sm:self-center shrink-0" />
                  </li>
                ))}
              </ul>
            )}

            {activeTab === 'readiness' && (
              <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#111111]">Readiness score</span>
                    <StatusBadge status="failed" label="Blocked" />
                  </div>
                  <p className="text-3xl font-semibold tabular-nums text-[#111111]">0%</p>
                  <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                    <div className="h-full w-0 bg-[#EA580C]" />
                  </div>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    0 / 4 required checks passed. Approval stays blocked until every affected
                    service has passed verification against the current graph revision.
                  </p>
                </div>

                <ul className="md:col-span-8 divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded text-xs">
                  {[
                    { ok: true, label: 'Impact analysis completed' },
                    { ok: true, label: 'Impact snapshot matches current graph revision' },
                    { ok: true, label: 'At least one required validation check exists' },
                    { ok: true, label: 'Target service has required validation coverage' },
                    { ok: true, label: 'All affected services have required validation coverage' },
                    { ok: false, label: 'All required validation checks passed (0 of 4)' },
                  ].map((gate) => (
                    <li key={gate.label} className="px-3.5 py-2.5 flex items-center gap-2">
                      {gate.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      )}
                      <span className={gate.ok ? 'text-neutral-700' : 'text-[#111111] font-medium'}>
                        {gate.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E5E5E5] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#111111]">ChangeLens</span>
            <span>·</span>
            <span>Built with React, Express, and MongoDB.</span>
          </div>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-[#111111] transition-colors self-start sm:self-auto"
          >
            github.com/Mani2815/ChangeLens
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
