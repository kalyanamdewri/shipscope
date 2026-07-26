"use client";

import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Clock3,
  Copy,
  Database,
  Download,
  Eye,
  FileCheck2,
  Flag,
  Gauge,
  GitBranch,
  GitCommitHorizontal,
  Layers3,
  Link2,
  Play,
  Radar,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Target,
  TestTube2,
  TimerReset,
  X,
  Zap,
} from "lucide-react";
import type { CSSProperties, MouseEvent as ReactMouseEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  defaultScenario,
  estimateInitialExposure,
  evaluateRelease,
  generateDecisionBrief,
  guardedScenario,
  releases,
  riskPolicy,
  type ReleaseStatus,
  type SafeguardId,
  type Scenario,
  type Signal,
} from "@/lib";

type SignalFilter = "all" | "risk" | "credit";
type ModalName = "brief" | "methodology" | null;
type ScenarioFlags = Pick<Scenario, "canary" | "holdWallet" | "observation">;

const STORAGE_KEY = "shipscope:decision-console:v1";
const safeguardIds: readonly SafeguardId[] = [
  "canary",
  "holdWallet",
  "observation",
];

const tourSteps = [
  {
    target: "decision-overview",
    title: "Start with the decision",
    description:
      "ShipScope leads with the release call, its modeled risk, and the exact operating constraint—not a wall of charts.",
  },
  {
    target: "decision-drivers",
    title: "Trace every risk to evidence",
    description:
      "The highest-impact signals are ranked by contribution. Open any card to inspect source, freshness, and ownership.",
  },
  {
    target: "scenario-lab",
    title: "Turn risk into an operating plan",
    description:
      "We’ve enabled the available safeguards. The score changes through explicit, deterministic credits you can audit.",
  },
  {
    target: "evidence-ledger",
    title: "Leave a defensible record",
    description:
      "Finish by creating a Markdown decision brief that captures the call, calculation, evidence, gates, and rollback plan.",
  },
] as const;

function statusLabel(status: ReleaseStatus): string {
  if (status === "ready") return "Ready to ship";
  if (status === "conditional") return "Conditional go";
  return "Hold release";
}

function scoreColor(score: number): string {
  if (score <= riskPolicy.status.readyMax) return "#4fd8c8";
  if (score <= riskPolicy.status.conditionalMax) return "#ffc365";
  return "#ff8b83";
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatObservedAt(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

function buildScenario(flags: ScenarioFlags): Scenario {
  if (!flags.canary && !flags.holdWallet && !flags.observation) {
    return defaultScenario;
  }

  if (flags.canary && flags.holdWallet && flags.observation) {
    return guardedScenario;
  }

  return {
    id: `custom-${Number(flags.canary)}${Number(flags.holdWallet)}${Number(flags.observation)}`,
    label: "Custom projection",
    description: "A reviewer-selected combination of rollout safeguards.",
    ...flags,
  };
}

function formatExposure(value: number, unit: "sessions" | "rows"): string {
  if (unit === "rows") {
    if (value >= 1000000) {
      const precision = value % 1000000 === 0 ? 0 : 1;
      return `${(value / 1000000).toFixed(precision)}m rows`;
    }
    return value >= 1000 ? `${Math.round(value / 1000)}k rows` : `${value} rows`;
  }
  if (value >= 10000) return `${(value / 1000).toFixed(1)}k sessions`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k sessions`;
  return `${value.toLocaleString("en-IN")} sessions`;
}

function signalStatus(signal: Signal): { label: string; className: string } {
  if (signal.kind === "credit") {
    return { label: "Verified", className: "pass" };
  }
  if (signal.points >= 14) {
    return { label: "Action needed", className: "fail" };
  }
  return { label: "Watch", className: "warning" };
}

function categoryIcon(category: Signal["category"]) {
  if (category === "data") return Database;
  if (category === "performance") return Gauge;
  if (category === "operations") return TimerReset;
  if (category === "quality") return TestTube2;
  if (category === "reliability") return ShieldCheck;
  if (category === "customer") return Eye;
  return Layers3;
}

export function ReleaseConsole() {
  const [releaseId, setReleaseId] = useState(releases[0].id);
  const [scenarioFlags, setScenarioFlags] = useState<ScenarioFlags>({
    canary: false,
    holdWallet: false,
    observation: false,
  });
  const [filter, setFilter] = useState<SignalFilter>("all");
  const [selectedSignal, setSelectedSignal] = useState<Signal | null>(null);
  const [modal, setModal] = useState<ModalName>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const activeDialogRef = useRef<HTMLElement | null>(null);

  const release = releases.find((item) => item.id === releaseId) ?? releases[0];
  const scenario = useMemo(() => buildScenario(scenarioFlags), [scenarioFlags]);
  const baselineEvaluation = useMemo(
    () => evaluateRelease(release, defaultScenario),
    [release],
  );
  const evaluation = useMemo(
    () => evaluateRelease(release, scenario),
    [release, scenario],
  );
  const decisionBrief = useMemo(
    () => generateDecisionBrief(release, scenario, evaluation),
    [release, scenario, evaluation],
  );
  const exposureEstimate = estimateInitialExposure(release, scenario);

  const riskDrivers = useMemo(
    () =>
      [...release.signals]
        .filter((signal) => signal.kind === "risk")
        .sort((a, b) => b.points - a.points)
        .slice(0, 3),
    [release],
  );
  const visibleSignals = useMemo(
    () =>
      filter === "all"
        ? release.signals
        : release.signals.filter((signal) => signal.kind === filter),
    [filter, release],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const requestedRelease = params.get("release");
      const hasUrlScenario = ["canary", "wallet", "observe"].some((key) =>
        params.has(key),
      );

      if (requestedRelease && releases.some((item) => item.id === requestedRelease)) {
        setReleaseId(requestedRelease);
      }

      if (hasUrlScenario) {
        setScenarioFlags({
          canary: params.get("canary") === "1",
          holdWallet: params.get("wallet") === "1",
          observation: params.get("observe") === "1",
        });
      } else {
        try {
          const saved = window.localStorage.getItem(STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved) as {
              releaseId?: string;
              scenarioFlags?: Partial<ScenarioFlags>;
            };
            if (parsed.releaseId && releases.some((item) => item.id === parsed.releaseId)) {
              setReleaseId(parsed.releaseId);
            }
            if (parsed.scenarioFlags) {
              setScenarioFlags({
                canary: Boolean(parsed.scenarioFlags.canary),
                holdWallet: Boolean(parsed.scenarioFlags.holdWallet),
                observation: Boolean(parsed.scenarioFlags.observation),
              });
            }
          }
        } catch {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ releaseId, scenarioFlags }),
    );
  }, [hydrated, releaseId, scenarioFlags]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (tourStep === null) return;
    document.getElementById(tourSteps[tourStep].target)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [tourStep]);

  useEffect(() => {
    if (!selectedSignal && !modal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => dialogCloseRef.current?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedSignal(null);
        setModal(null);
        window.setTimeout(() => lastTriggerRef.current?.focus(), 0);
        return;
      }
      if (event.key === "Tab" && activeDialogRef.current) {
        const focusable = Array.from(
          activeDialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), select:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modal, selectedSignal]);

  const closeDialog = useCallback(() => {
    setSelectedSignal(null);
    setModal(null);
    window.setTimeout(() => lastTriggerRef.current?.focus(), 0);
  }, []);

  function rememberTrigger(event: ReactMouseEvent<HTMLButtonElement>) {
    lastTriggerRef.current = event.currentTarget;
  }

  function openSignal(signal: Signal, event: ReactMouseEvent<HTMLButtonElement>) {
    rememberTrigger(event);
    setSelectedSignal(signal);
  }

  function openModal(name: Exclude<ModalName, null>, event?: ReactMouseEvent<HTMLButtonElement>) {
    if (event) rememberTrigger(event);
    setModal(name);
  }

  function updateSafeguard(id: SafeguardId) {
    setScenarioFlags((current) => ({ ...current, [id]: !current[id] }));
  }

  function resetDemo() {
    setReleaseId(releases[0].id);
    setScenarioFlags({ canary: false, holdWallet: false, observation: false });
    setFilter("all");
    setTourStep(null);
    setToast("Demo reset to the baseline decision");
    window.history.replaceState({}, "", window.location.pathname);
    window.localStorage.removeItem(STORAGE_KEY);
  }

  async function copyText(text: string, confirmation: string) {
    await navigator.clipboard.writeText(text);
    setToast(confirmation);
  }

  async function shareScenario() {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("release", release.id);
    url.searchParams.set("canary", scenario.canary ? "1" : "0");
    url.searchParams.set("wallet", scenario.holdWallet ? "1" : "0");
    url.searchParams.set("observe", scenario.observation ? "1" : "0");
    window.history.replaceState({}, "", url);
    await copyText(url.toString(), "Scenario link copied");
  }

  function downloadBrief() {
    const blob = new Blob([decisionBrief], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${release.name.toLowerCase().replaceAll(" ", "-")}-${release.version.replace("v", "")}-decision.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setToast("Decision brief downloaded");
  }

  function nextTourStep() {
    if (tourStep === null) return;
    if (tourStep === tourSteps.length - 1) {
      setTourStep(null);
      setModal("brief");
      return;
    }
    const nextStep = tourStep + 1;
    if (nextStep === 2) {
      setScenarioFlags({ canary: true, holdWallet: true, observation: true });
    }
    setTourStep(nextStep);
  }

  const riskStyle = {
    "--score": evaluation.score,
    "--risk-color": scoreColor(evaluation.score),
  } as CSSProperties;
  const dialogOpen = Boolean(selectedSignal || modal);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to decision
      </a>

      <header className="app-header" inert={dialogOpen ? true : undefined}>
        <div className="header-inner">
          <a className="brand" href="#decision-overview" aria-label="ShipScope home">
            <span className="brand-mark" aria-hidden="true">
              <Radar />
            </span>
            <span>ShipScope</span>
          </a>

          <nav className="header-nav" aria-label="Dashboard sections">
            <a href="#decision-overview">Decision</a>
            <a href="#decision-drivers">Evidence</a>
            <a href="#scenario-lab">Scenario lab</a>
          </nav>

          <div className="header-actions">
            <label className="release-picker">
              <span className="sr-only">Select demo release</span>
              <select
                value={release.id}
                onChange={(event) => {
                  setReleaseId(event.target.value);
                  setScenarioFlags({ canary: false, holdWallet: false, observation: false });
                  setFilter("all");
                }}
              >
                {releases.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} {item.version}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </label>
            <button
              className="button button-secondary"
              type="button"
              onClick={(event) => {
                rememberTrigger(event);
                setTourStep(0);
              }}
            >
              <Play aria-hidden="true" />
              Guided demo
            </button>
            <button
              className="icon-button"
              type="button"
              onClick={resetDemo}
              aria-label="Reset demo"
              title="Reset demo"
            >
              <RefreshCw aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="workspace" id="main-content" tabIndex={-1} inert={dialogOpen ? true : undefined}>
        <div className="demo-note">
          <span className="demo-note__label">
            <span className="demo-pulse" aria-hidden="true" />
            Interactive product demo · fictional NovaCart release data
          </span>
          <span>All recommendations are deterministic and explainable</span>
        </div>

        <section
          className={`hero ${tourStep === 0 ? "highlighted" : ""}`}
          id="decision-overview"
          aria-labelledby="decision-heading"
        >
          <div className="hero-content">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-dot" aria-hidden="true" />
                Release decision · {release.changeTicket}
              </p>
              <div className="hero-title-row">
                <h1 id="decision-heading">{statusLabel(evaluation.status)}</h1>
                <span className={`status-badge status-badge--${evaluation.status}`}>
                  {evaluation.status === "ready" ? (
                    <CheckCircle2 aria-hidden="true" />
                  ) : (
                    <AlertCircle aria-hidden="true" />
                  )}
                  {evaluation.status}
                </span>
              </div>
              <p className="hero-recommendation">
                <strong>{release.name} {release.version}.</strong>{" "}
                {evaluation.recommendation}
              </p>
              <div className="hero-actions">
                <button
                  className="button button-accent"
                  type="button"
                  onClick={() =>
                    document.getElementById("scenario-lab")?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  <Sparkles aria-hidden="true" />
                  Test safeguards
                </button>
                <button
                  className="button button-dark-ghost"
                  type="button"
                  onClick={(event) => openModal("brief", event)}
                >
                  <FileCheck2 aria-hidden="true" />
                  Create decision brief
                </button>
              </div>
            </div>

            <div className="release-meta">
              <span className="meta-item">
                <CalendarClock aria-hidden="true" /> {release.targetWindow}
              </span>
              <span className="meta-item">
                <Server aria-hidden="true" /> {release.service}
              </span>
              <span className="meta-item">
                <GitCommitHorizontal aria-hidden="true" /> {release.commit}
              </span>
            </div>
          </div>

          <div className="hero-risk">
            <p className="risk-label">Modeled release risk</p>
            <div className="risk-ring" style={riskStyle} aria-hidden="true">
              <div className="risk-ring__inner">
                <span className="risk-ring__score">{evaluation.score}</span>
                <span className="risk-ring__scale">out of 100</span>
              </div>
            </div>
            <div>
              <span className="risk-delta">
                <ArrowDown aria-hidden="true" />
                {baselineEvaluation.score - evaluation.score > 0
                  ? `${baselineEvaluation.score - evaluation.score} points below baseline`
                  : "Current baseline"}
              </span>
              <p className="risk-caption">
                {evaluation.readiness}% ready · {evaluation.exposure} modeled exposure
              </p>
            </div>
            <span className="sr-only">
              Risk score {evaluation.score} out of 100. Readiness {evaluation.readiness} percent.
            </span>
          </div>
        </section>

        <section className="metric-strip" aria-label="Release summary metrics">
          <div className="metric">
            <span className="metric-label"><Activity aria-hidden="true" /> Evaluated signals</span>
            <span className="metric-value">{release.signals.length}</span>
            <span className="metric-context">fresh fixtures</span>
          </div>
          <div className="metric">
            <span className="metric-label"><Flag aria-hidden="true" /> Blocking gates</span>
            <span className="metric-value">{release.blockers.length}</span>
            <span className="metric-context">unresolved</span>
          </div>
          <div className="metric">
            <span className="metric-label"><Target aria-hidden="true" /> Readiness</span>
            <span className="metric-value">{evaluation.readiness}%</span>
            <span className="metric-context">policy score</span>
          </div>
          <div className="metric">
            <span className="metric-label"><Eye aria-hidden="true" /> Initial exposure</span>
            <span className="metric-value">{formatExposure(exposureEstimate.projectedUnits, exposureEstimate.unit)}</span>
            <span className="metric-context">fixture estimate</span>
          </div>
        </section>

        <div className="dashboard-grid">
          <div className="main-column">
            <section
              className={`panel ${tourStep === 1 ? "highlighted" : ""}`}
              id="decision-drivers"
              aria-labelledby="drivers-heading"
            >
              <div className="panel-header">
                <div>
                  <h2 className="panel-title" id="drivers-heading">Why this decision</h2>
                  <p className="panel-subtitle">Top risk contributors, ranked by modeled impact</p>
                </div>
                <button
                  className="text-button"
                  type="button"
                  onClick={(event) => openModal("methodology", event)}
                >
                  How scoring works <ArrowRight aria-hidden="true" />
                </button>
              </div>

              <div className="driver-list">
                {riskDrivers.map((signal) => {
                  const CategoryIcon = categoryIcon(signal.category);
                  return (
                    <button
                      className="driver-card"
                      key={signal.id}
                      type="button"
                      onClick={(event) => openSignal(signal, event)}
                    >
                      <span className="driver-topline">
                        <span className="severity">
                          <span className={`severity-dot severity-dot--${signal.points >= 14 ? "critical" : "medium"}`} />
                          {signal.category}
                        </span>
                        <span className="contribution">+{signal.points} risk</span>
                      </span>
                      <h3>{signal.label}</h3>
                      <p>{signal.evidence}</p>
                      <span className="evidence-link">
                        <CategoryIcon aria-hidden="true" /> Inspect evidence
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="panel" aria-labelledby="signals-heading">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title" id="signals-heading">Readiness evidence</h2>
                  <p className="panel-subtitle">Every scoring input remains visible and challengeable</p>
                </div>
                <div className="filter-tabs" role="group" aria-label="Filter evidence">
                  {([
                    ["all", "All"],
                    ["risk", "Needs attention"],
                    ["credit", "Verified"],
                  ] as const).map(([value, label]) => (
                    <button
                      className="filter-tab"
                      type="button"
                      aria-pressed={filter === value}
                      key={value}
                      onClick={() => setFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="signal-table-wrap">
                <table className="signal-table">
                  <caption className="sr-only">Release readiness signals and their status</caption>
                  <thead>
                    <tr>
                      <th scope="col">Control</th>
                      <th scope="col">Status</th>
                      <th scope="col">Owner</th>
                      <th scope="col">Observed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleSignals.map((signal) => {
                      const status = signalStatus(signal);
                      return (
                        <tr key={signal.id}>
                          <td className="signal-control" data-label="Control">
                            <button type="button" onClick={(event) => openSignal(signal, event)}>
                              {signal.label}
                            </button>
                          </td>
                          <td data-label="Status">
                            <span className={`table-status table-status--${status.className}`}>
                              {signal.kind === "credit" ? (
                                <CheckCircle2 aria-hidden="true" />
                              ) : (
                                <AlertCircle aria-hidden="true" />
                              )}
                              {status.label}
                            </span>
                          </td>
                          <td data-label="Owner">
                            <span className="owner">
                              <span className="avatar" aria-hidden="true">{initials(release.owner)}</span>
                              {release.owner}
                            </span>
                          </td>
                          <td data-label="Observed">{formatObservedAt(signal.observedAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              className={`panel ${tourStep === 3 ? "highlighted" : ""}`}
              id="evidence-ledger"
              aria-labelledby="audit-heading"
            >
              <div className="panel-header">
                <div>
                  <h2 className="panel-title" id="audit-heading">Evidence ledger</h2>
                  <p className="panel-subtitle">A compact, accountable trail for the release call</p>
                </div>
                <button
                  className="button button-secondary button-small"
                  type="button"
                  onClick={(event) => openModal("brief", event)}
                >
                  <Clipboard aria-hidden="true" /> Create brief
                </button>
              </div>
              <div className="audit-list">
                {release.signals.slice(0, 3).map((signal) => (
                  <div className="audit-item" key={signal.id}>
                    <span className="audit-time">{formatObservedAt(signal.observedAt)}</span>
                    <span className="audit-avatar" aria-hidden="true">{initials(release.owner)}</span>
                    <span className="audit-copy">
                      <strong>{signal.kind === "risk" ? "Risk evidence recorded" : "Control evidence verified"}</strong> · {signal.source}
                    </span>
                    <span className="audit-tag">{signal.category}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="side-column" aria-label="Scenario planning">
            <section
              className={`panel scenario-panel ${tourStep === 2 ? "highlighted" : ""}`}
              id="scenario-lab"
              aria-labelledby="scenario-heading"
            >
              <div className="panel-header">
                <div>
                  <h2 className="panel-title" id="scenario-heading">Scenario lab</h2>
                  <p className="panel-subtitle">Model safeguards without changing the baseline</p>
                </div>
                <Zap aria-hidden="true" width={18} height={18} color="var(--cyan-dark)" />
              </div>

              <div className="scenario-score" aria-label={`Risk changes from ${baselineEvaluation.score} to ${evaluation.score}`}>
                <div className="score-block">
                  <span className="score-label">Baseline</span>
                  <span className="score-number">{baselineEvaluation.score}</span>
                </div>
                <span className="score-arrow" aria-hidden="true"><ArrowRight /></span>
                <div className="score-block">
                  <span className="score-label">Projected</span>
                  <span className="score-number score-number--after">{evaluation.score}</span>
                </div>
              </div>

              <div className="scenario-list">
                {safeguardIds.map((id) => {
                  const effect = release.safeguardEffects[id];
                  const Icon = id === "canary" ? GitBranch : id === "holdWallet" ? ShieldCheck : Clock3;
                  return (
                    <div className="scenario-option" key={id}>
                      <div>
                        <span className="scenario-option__title">
                          <Icon aria-hidden="true" /> {effect.label}
                        </span>
                        <p className="scenario-option__detail">
                          {effect.applicable ? effect.description : "Not applicable to this release path."}
                        </p>
                        {effect.applicable && (
                          <span className="scenario-option__impact">−{effect.credit} risk points</span>
                        )}
                      </div>
                      <button
                        className="switch"
                        type="button"
                        role="switch"
                        aria-checked={scenario[id]}
                        aria-label={`${effect.label}: ${scenario[id] ? "enabled" : "disabled"}`}
                        disabled={!effect.applicable}
                        onClick={() => updateSafeguard(id)}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="scenario-impact">
                <div className="impact-topline">
                  <div>
                    <p className="impact-label">Modeled initial exposure</p>
                    <span className="impact-value">{formatExposure(exposureEstimate.projectedUnits, exposureEstimate.unit)}</span>
                  </div>
                  <span className="impact-delta">
                    <ArrowDown aria-hidden="true" />
                    {exposureEstimate.reductionPercent === 0
                      ? "No change"
                      : `${exposureEstimate.reductionPercent}% lower`}
                  </span>
                </div>
                <p className="impact-recommendation">{evaluation.recommendation}</p>
              </div>

              <div className="scenario-actions">
                <button className="button button-primary" type="button" onClick={shareScenario}>
                  <Link2 aria-hidden="true" /> Share scenario
                </button>
                <button
                  className="icon-button"
                  type="button"
                  aria-label="Clear safeguards"
                  title="Clear safeguards"
                  onClick={() => setScenarioFlags({ canary: false, holdWallet: false, observation: false })}
                >
                  <RefreshCw aria-hidden="true" />
                </button>
              </div>
              <p className="sr-only" aria-live="polite">
                Projected risk is {evaluation.score}. Recommendation: {statusLabel(evaluation.status)}.
              </p>
            </section>

            <section className="panel method-panel" aria-label="Decision method">
              <span className="method-icon" aria-hidden="true"><ShieldCheck /></span>
              <span className="method-copy">
                <strong>Transparent by design</strong>
                <span>No black-box model or hidden weights.</span>
              </span>
              <button className="text-button" type="button" onClick={(event) => openModal("methodology", event)}>
                Inspect
              </button>
            </section>
          </aside>
        </div>

        <footer className="app-footer">
          <span>ShipScope · Product assessment · Fictional demo data</span>
          <span className="footer-links">
            <a href="https://github.com/kalyanamdewri/shipscope" target="_blank" rel="noreferrer">Source</a>
            <button type="button" onClick={(event) => openModal("methodology", event)}>Decision model</button>
            <button type="button" onClick={resetDemo}>Reset demo</button>
          </span>
        </footer>
      </main>

      {selectedSignal && (
        <>
          <button className="overlay" type="button" aria-label="Close evidence drawer" onClick={closeDialog} />
          <aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="evidence-title"
            ref={activeDialogRef}
          >
            <div className="drawer-header">
              <div>
                <p className="drawer-kicker">Evidence detail</p>
                <h2 id="evidence-title">{selectedSignal.label}</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={closeDialog}
                aria-label="Close evidence detail"
                ref={dialogCloseRef}
              >
                <X aria-hidden="true" />
              </button>
            </div>
            <div className="drawer-body">
              <p className="evidence-summary">{selectedSignal.evidence}</p>
              <div className="detail-grid">
                <div className="detail-card">
                  <span className="detail-label">Contribution</span>
                  <span className="detail-value">
                    {selectedSignal.kind === "risk" ? "+" : "−"}{selectedSignal.points} risk points
                  </span>
                </div>
                <div className="detail-card">
                  <span className="detail-label">Category</span>
                  <span className="detail-value">{selectedSignal.category}</span>
                </div>
                <div className="detail-card">
                  <span className="detail-label">Owner</span>
                  <span className="detail-value">{release.owner} · {release.team}</span>
                </div>
                <div className="detail-card">
                  <span className="detail-label">Observed</span>
                  <span className="detail-value">{formatObservedAt(selectedSignal.observedAt)} IST</span>
                </div>
              </div>
              <div className="evidence-box">
                <h3>Source evidence</h3>
                <p>{selectedSignal.source}</p>
              </div>
              <div>
                <span className="detail-label">Decision implication</span>
                <p className="evidence-summary">
                  {selectedSignal.kind === "risk"
                    ? "Treat this as an explicit release constraint. Pair it with a bounded safeguard or resolve it before widening exposure."
                    : "This verified control offsets modeled risk, but does not override an unresolved blocking gate."}
                </p>
              </div>
            </div>
            <div className="drawer-footer">
              <button className="button button-secondary" type="button" onClick={closeDialog}>Close</button>
              <button
                className="button button-primary"
                type="button"
                onClick={() => copyText(`${selectedSignal.label}\n${selectedSignal.evidence}\nSource: ${selectedSignal.source}`, "Evidence copied")}
              >
                <Copy aria-hidden="true" /> Copy evidence
              </button>
            </div>
          </aside>
        </>
      )}

      {modal && (
        <>
          <button className="overlay" type="button" aria-label="Close dialog" onClick={closeDialog} />
          <div className="modal-wrap">
            <section
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-title"
              ref={activeDialogRef}
            >
              <div className="modal-header">
                <div>
                  <p className="drawer-kicker">
                    {modal === "brief" ? "Portable artifact" : "Decision policy"}
                  </p>
                  <h2 id="modal-title">
                    {modal === "brief" ? "Release decision brief" : "How the score works"}
                  </h2>
                  <p className="modal-subtitle">
                    {modal === "brief"
                      ? `${release.name} ${release.version} · ${scenario.label}`
                      : "Explicit rules, visible inputs, reproducible outputs."}
                  </p>
                </div>
                <button
                  className="icon-button"
                  type="button"
                  onClick={closeDialog}
                  aria-label="Close dialog"
                  ref={dialogCloseRef}
                >
                  <X aria-hidden="true" />
                </button>
              </div>

              <div className="modal-body">
                {modal === "brief" ? (
                  <pre className="brief-preview">{decisionBrief}</pre>
                ) : (
                  <div className="methodology-content">
                    <p>
                      ShipScope is intentionally deterministic. It does not use an opaque model or claim that a score can replace accountable approval.
                    </p>
                    <div className="formula">
                      baseline {evaluation.calculation.baselineRisk} + signals {evaluation.calculation.signalDelta >= 0 ? "+" : ""}{evaluation.calculation.signalDelta} − safeguards {Math.abs(evaluation.calculation.safeguardDelta)} = risk {evaluation.score}/100
                    </div>
                    <ol>
                      <li>Start from the release type’s visible baseline exposure.</li>
                      <li>Add risk evidence and subtract verified control evidence.</li>
                      <li>Apply only safeguards that are selected and relevant to this release.</li>
                      <li>Never let safeguards override a blocking release gate.</li>
                    </ol>
                    <p>
                      Policy thresholds: 0–{riskPolicy.status.readyMax} is ready, {riskPolicy.status.readyMax + 1}–{riskPolicy.status.conditionalMax} is conditional, and {riskPolicy.status.conditionalMax + 1}–100 is blocked. The full calculation is exported with every brief.
                    </p>
                    <div className="formula">
                      Exposure fixture: {formatExposure(exposureEstimate.baselineUnits, exposureEstimate.unit)} × {scenario.canary && release.safeguardEffects.canary.applicable ? release.exposureAssumption.canaryFraction : 1}{scenario.holdWallet && release.exposureAssumption.holdWalletExcludedFraction > 0 ? ` × ${(1 - release.exposureAssumption.holdWalletExcludedFraction).toFixed(2)}` : ""} = {formatExposure(exposureEstimate.projectedUnits, exposureEstimate.unit)}
                    </div>
                    <p>{exposureEstimate.rationale} Exposure is displayed separately and never changes the risk score.</p>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button className="button button-secondary" type="button" onClick={closeDialog}>Close</button>
                {modal === "brief" && (
                  <>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => copyText(decisionBrief, "Decision brief copied")}
                    >
                      <Copy aria-hidden="true" /> Copy
                    </button>
                    <button className="button button-primary" type="button" onClick={downloadBrief}>
                      <Download aria-hidden="true" /> Download .md
                    </button>
                  </>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {tourStep !== null && (
        <aside className="tour-card" aria-live="polite" aria-label="Guided product tour">
          <div className="tour-progress">
            <span className="tour-step">Step {tourStep + 1} of {tourSteps.length}</span>
            <span className="tour-dots" aria-hidden="true">
              {tourSteps.map((step, index) => (
                <span className={`tour-dot ${index <= tourStep ? "tour-dot--active" : ""}`} key={step.target} />
              ))}
            </span>
          </div>
          <h2>{tourSteps[tourStep].title}</h2>
          <p>{tourSteps[tourStep].description}</p>
          <div className="tour-actions">
            <button className="button button-ghost button-small" type="button" onClick={() => setTourStep(null)}>
              Exit
            </button>
            <span className="tour-actions__right">
              {tourStep > 0 && (
                <button className="button button-dark-ghost button-small" type="button" onClick={() => setTourStep(tourStep - 1)}>
                  Back
                </button>
              )}
              <button className="button button-accent button-small" type="button" onClick={nextTourStep}>
                {tourStep === tourSteps.length - 1 ? "Create brief" : "Next"}
                <ArrowRight aria-hidden="true" />
              </button>
            </span>
          </div>
        </aside>
      )}

      {toast && (
        <div className="toast" role="status">
          <Check aria-hidden="true" /> {toast}
        </div>
      )}
    </div>
  );
}
