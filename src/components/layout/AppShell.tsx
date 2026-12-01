"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Database,
  FileText,
  FlaskConical,
  GitBranch,
  Globe,
  Grid3X3,
  Layers,
  LayoutDashboard,
  ListChecks,
  Menu,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import { useGrowthMetrics } from "@/components/providers/GrowthMetricsProvider";
import { Badge, Button } from "@/components/ui/primitives";
import { isSupabaseConfigured } from "@/lib/supabase/client";

const NAV_GROUPS = [
  {
    label: "Executive Overview",
    items: [
      { href: "/", label: "Performance Dashboard", icon: LayoutDashboard },
      { href: "/reports", label: "Weekly Growth Reports", icon: FileText },
    ],
  },
  {
    label: "Acquisition & Revenue",
    items: [
      { href: "/funnel", label: "Marketing Funnel", icon: Layers },
      { href: "/economics", label: "CAC & ROI Economics", icon: TrendingUp },
      { href: "/attribution", label: "Multi-Touch Attribution", icon: GitBranch },
      { href: "/channels", label: "Channel Performance", icon: BarChart3 },
      { href: "/cohorts", label: "Cohort Analysis", icon: Grid3X3 },
    ],
  },
  {
    label: "Experimentation & Organic",
    items: [
      { href: "/experiments", label: "A/B Testing Lab", icon: FlaskConical },
      { href: "/backlog", label: "Experiment Tracker (ICE)", icon: ListChecks },
      { href: "/seo", label: "SEO & Content", icon: Globe },
    ],
  },
  {
    label: "Data & Governance",
    items: [
      { href: "/data-layer", label: "Data Layer & CSV Import", icon: Database },
      { href: "/data-quality", label: "Data Quality Audit", icon: ShieldAlert },
      { href: "/methodology", label: "Metric Explainability", icon: BookOpen },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { analytics, isModified, resetDemoDataset } = useGrowthMetrics();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    await resetDemoDataset();
    setResetting(false);
  };

  const dqCritical = analytics.dataQuality.criticalCount;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-navy-800 px-4 py-4">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white shadow-sm">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">GrowthMetrics</div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Revenue Intelligence
            </div>
          </div>
        </Link>
        <button
          type="button"
          className="rounded p-1 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
                        active
                          ? "bg-blue-600/20 text-white ring-1 ring-inset ring-blue-500/40"
                          : "text-slate-300 hover:bg-navy-800 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 ${active ? "text-blue-400" : "text-slate-400"}`}
                        />
                        {item.label}
                      </span>
                      {item.href === "/data-quality" && dqCritical > 0 ? (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          {analytics.dataQuality.totalIssues}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer Context */}
      <div className="border-t border-navy-800 p-3.5 text-[11px] text-slate-400">
        <div className="flex items-center justify-between">
          <span className="font-medium text-slate-300">Salescode.ai GTM Model</span>
          <span className="rounded bg-navy-800 px-1.5 py-0.5 font-mono text-[10px] text-blue-300">
            v1.0
          </span>
        </div>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
          Independent B2B SaaS Growth Analytics Portfolio. All demo data is strictly synthetic.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-navy-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-navy-950/60"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Enterprise Governance Bar */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Badge variant="warning" className="font-semibold uppercase tracking-wide">
              Synthetic Demo Dataset
            </Badge>
            <span className="hidden text-xs text-slate-500 md:inline">
              {analytics.deduplicationStats.uniqueLeadsAll} deduplicated leads ·{" "}
              {analytics.deduplicationStats.duplicatesRemoved} duplicates isolated · Apr–Nov 2026
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={resetting}
              title="Reset synthetic demonstration data to initial clean state"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${resetting ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">
                {isModified ? "Reset Modified Demo" : "Reset Demo"}
              </span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAuthModalOpen(true)}
            >
              {isSupabaseConfigured ? (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <UserCheck className="h-3.5 w-3.5 text-navy-700" />
              )}
              <span className="hidden sm:inline">
                {isSupabaseConfigured ? "Supabase Auth" : "Workspace Access"}
              </span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>

      {/* Supabase Auth & Connection Modal */}
      {authModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-navy-900">
                  Supabase PostgreSQL &amp; Authentication
                </h3>
                <p className="text-xs text-slate-500">
                  Enterprise workspace data source &amp; RLS status
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs text-slate-700">
              <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-3">
                <span className="font-medium text-navy-900">Active Storage Backend</span>
                <Badge variant={isSupabaseConfigured ? "success" : "blue"}>
                  {isSupabaseConfigured ? "Supabase PostgreSQL Connected" : "Synthetic Demo Store"}
                </Badge>
              </div>
              <p className="leading-relaxed">
                {isSupabaseConfigured
                  ? "Supabase environment variables are active. Row Level Security (RLS) policies in sql/schema.sql restrict table mutations to authenticated workspace members."
                  : "Running in zero-config Synthetic Demo Mode. To connect a live Supabase PostgreSQL instance and enable Supabase Auth sign-in, configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local (see .env.example) and run sql/schema.sql + sql/views.sql."}
              </p>
              <div className="rounded-md bg-navy-900 p-3 font-mono text-[11px] text-slate-200">
                <div>1. Execute sql/schema.sql &amp; sql/views.sql</div>
                <div>2. Import CSVs from data/synthetic/</div>
                <div>3. Set NEXT_PUBLIC_SUPABASE_URL &amp; ANON_KEY</div>
              </div>
              <div className="flex justify-end pt-1">
                <Button variant="primary" size="sm" onClick={() => setAuthModalOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
