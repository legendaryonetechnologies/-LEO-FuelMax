import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  Fuel,
  Gauge,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { useFuelMaxStore } from '../../store/useFuelMaxStore';
import { ROLE_LABELS } from '../../domain/rules';
import { RoleKey } from '../../domain/types';
import { BrandLogo } from '../ui/BrandLogo';
import { ToastContainer } from '../ui/ToastContainer';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  group: string;
  badgeCount?: number;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeRole,
    setActiveRole,
    activeStationId,
    setActiveStationId,
    stations,
    settings,
    toggleTheme,
    deliveries,
    tankJournal,
    nozzleReadings,
    shifts,
    tanks,
    nozzles,
    creditAccounts,
  } = useFuelMaxStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const pendingDeliveries = deliveries.filter((d) => d.status === 'pending_review').length;
  const pendingJournal = tankJournal.filter((j) => j.status === 'pending_review').length;
  const anomalies = nozzleReadings.filter((r) => r.status === 'anomaly_review').length;
  const pendingShifts = shifts.filter((s) => s.status === 'awaiting_review').length;
  const totalAlerts = pendingDeliveries + pendingJournal + anomalies + pendingShifts;

  const navItems: NavItem[] = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
    { to: '/equipment', label: 'Station & Equipment', icon: Fuel, group: 'Operations' },
    { to: '/tanks', label: 'Tank Stock Journal', icon: Database, group: 'Operations', badgeCount: pendingJournal || undefined },
    { to: '/deliveries', label: 'Fuel Deliveries', icon: Truck, group: 'Operations', badgeCount: pendingDeliveries || undefined },
    { to: '/sales', label: 'Nozzle & Shift Sales', icon: Gauge, group: 'Shift Flow', badgeCount: anomalies || undefined },
    { to: '/payments', label: 'Payments & Credit', icon: Wallet, group: 'Shift Flow' },
    { to: '/shifts', label: 'Shift Reconciliation', icon: ClipboardCheck, group: 'Shift Flow', badgeCount: pendingShifts || undefined },
    { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, group: 'System' },
    { to: '/settings', label: 'Settings & Data', icon: Settings, group: 'System' },
  ];

  const groups = ['Overview', 'Operations', 'Shift Flow', 'System'];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; sub: string; to: string; type: string }[] = [];
    for (const s of shifts) {
      if (s.refNo.toLowerCase().includes(q) || s.shiftLabel.toLowerCase().includes(q)) {
        results.push({ label: `${s.refNo} — ${s.shiftLabel}`, sub: s.shiftDate, to: '/shifts', type: 'Shift' });
      }
    }
    for (const d of deliveries) {
      if (d.refNo.toLowerCase().includes(q) || d.invoiceNo.toLowerCase().includes(q) || d.deliveryReference.toLowerCase().includes(q)) {
        results.push({ label: `${d.refNo} (${d.invoiceNo})`, sub: `${d.receivedLitres} L`, to: '/deliveries', type: 'Delivery' });
      }
    }
    for (const t of tanks) {
      if (t.code.toLowerCase().includes(q)) {
        results.push({ label: t.code, sub: `Balance: ${t.currentBalanceLitres} L`, to: '/equipment', type: 'Tank' });
      }
    }
    for (const n of nozzles) {
      if (n.code.toLowerCase().includes(q)) {
        results.push({ label: n.code, sub: `Meter: ${n.lastMeterReading}`, to: '/equipment', type: 'Nozzle' });
      }
    }
    for (const c of creditAccounts) {
      if (c.alias.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) {
        results.push({ label: c.alias, sub: c.code, to: '/payments', type: 'Fleet' });
      }
    }
    for (const r of nozzleReadings) {
      if (r.refNo.toLowerCase().includes(q)) {
        results.push({ label: r.refNo, sub: `${r.recordedLitres} L`, to: '/sales', type: 'Reading' });
      }
    }
    return results.slice(0, 10);
  }, [searchQuery, shifts, deliveries, tanks, nozzles, creditAccounts, nozzleReadings]);

  const currentPageTitle =
    navItems.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)))?.label ??
    'LEO FuelMax';

  return (
    <div className="min-h-screen flex bg-graphite-50 dark:bg-graphite-950 text-graphite-900 dark:text-graphite-50">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 lg:z-20 h-screen bg-graphite-900 text-graphite-200 border-r border-graphite-800 flex flex-col transition-all duration-200 ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-[244px]'
        } ${mobileOpen ? 'translate-x-0 w-[244px]' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-graphite-800 shrink-0">
          <BrandLogo collapsed={collapsed} darkSurface />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 rounded hover:bg-graphite-800 text-graphite-400"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
          {groups.map((group) => (
            <div key={group}>
              {!collapsed && (
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-graphite-500">
                  {group}
                </div>
              )}
              <div className="space-y-0.5">
                {navItems
                  .filter((i) => i.group === group)
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors relative ${
                            isActive
                              ? 'bg-amberfuel-500/15 text-amberfuel-400 ring-1 ring-inset ring-amberfuel-500/30'
                              : 'text-graphite-300 hover:bg-graphite-800 hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                        {!collapsed && item.badgeCount ? (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-amberfuel-500 text-graphite-950 leading-none">
                            {item.badgeCount}
                          </span>
                        ) : collapsed && item.badgeCount ? (
                          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amberfuel-500" />
                        ) : null}
                      </NavLink>
                    );
                  })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-2.5 border-t border-graphite-800 shrink-0 space-y-2">
          {!collapsed && (
            <div className="px-2 py-1.5 rounded-lg bg-graphite-800/70 text-[10px] text-graphite-400 leading-snug">
              <div className="flex items-center gap-1.5 text-amberfuel-400 font-medium mb-0.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                Local Demo Session
              </div>
              Data stored in browser only. No live bank or sensor connections.
            </div>
          )}
          <div className="flex items-center justify-between px-1">
            {!collapsed && (
              <span className="text-[10px] text-graphite-500 truncate">
                Powered by Legendary One
              </span>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex p-1.5 rounded-md text-graphite-400 hover:bg-graphite-800 hover:text-white"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="no-print sticky top-0 z-10 h-14 bg-white/95 dark:bg-graphite-900/95 backdrop-blur border-b border-graphite-200 dark:border-graphite-800 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-graphite-100 dark:hover:bg-graphite-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-graphite-900 dark:text-white truncate">
                {currentPageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block">
              <Search className="h-3.5 w-3.5 text-graphite-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search refs, tanks, nozzles..."
                className="w-52 xl:w-64 pl-8 pr-3 py-1.5 text-xs rounded-lg bg-graphite-100 dark:bg-graphite-800 border border-transparent focus:border-amberfuel-500 focus:bg-white dark:focus:bg-graphite-900 outline-none transition-colors"
              />
              {searchOpen && searchQuery.trim() && (
                <div className="absolute right-0 mt-1.5 w-80 bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-700 rounded-xl shadow-xl overflow-hidden z-30">
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-graphite-500">No matching records found.</div>
                  ) : (
                    searchResults.map((r, idx) => (
                      <button
                        key={`${r.type}-${idx}`}
                        type="button"
                        onMouseDown={() => {
                          navigate(r.to);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-graphite-50 dark:hover:bg-graphite-800 flex items-center justify-between gap-2 border-b last:border-b-0 border-graphite-100 dark:border-graphite-800"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{r.label}</div>
                          <div className="text-[11px] text-graphite-500 truncate">{r.sub}</div>
                        </div>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-graphite-100 dark:bg-graphite-800 text-graphite-600 dark:text-graphite-300">
                          {r.type}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Station filter */}
            <select
              value={activeStationId}
              onChange={(e) => setActiveStationId(e.target.value)}
              aria-label="Filter by station"
              className="hidden sm:block text-xs px-2.5 py-1.5 rounded-lg bg-graphite-100 dark:bg-graphite-800 border border-graphite-200 dark:border-graphite-700 text-graphite-800 dark:text-graphite-200 outline-none focus:border-amberfuel-500 max-w-[165px]"
            >
              <option value="all">All Stations ({stations.length})</option>
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.code} · {st.city}
                </option>
              ))}
            </select>

            {/* Simulated Role Switcher */}
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as RoleKey)}
              aria-label="Switch simulated role"
              title="Simulated frontend role switcher (not production security)"
              className="text-xs px-2.5 py-1.5 rounded-lg bg-amberfuel-50 dark:bg-amberfuel-950/40 border border-amberfuel-200 dark:border-amberfuel-800/60 text-amberfuel-800 dark:text-amberfuel-300 font-medium outline-none"
            >
              {(Object.keys(ROLE_LABELS) as RoleKey[]).map((rk) => (
                <option key={rk} value={rk}>
                  {ROLE_LABELS[rk]}
                </option>
              ))}
            </select>

            {/* Alerts Queue */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="View pending alerts"
                className="relative p-1.5 rounded-lg hover:bg-graphite-100 dark:hover:bg-graphite-800 text-graphite-600 dark:text-graphite-300"
              >
                <Bell className="h-4.5 w-4.5" />
                {totalAlerts > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amberfuel-500 text-graphite-950 text-[10px] font-bold flex items-center justify-center">
                    {totalAlerts}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-72 bg-white dark:bg-graphite-900 border border-graphite-200 dark:border-graphite-700 rounded-xl shadow-xl p-3 z-30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold">Pending Action Queue</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-graphite-400 hover:text-graphite-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/deliveries');
                      }}
                      className="w-full flex justify-between px-2.5 py-2 rounded-lg hover:bg-graphite-50 dark:hover:bg-graphite-800"
                    >
                      <span>Deliveries awaiting approval</span>
                      <span className="font-semibold text-amberfuel-600">{pendingDeliveries}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/tanks');
                      }}
                      className="w-full flex justify-between px-2.5 py-2 rounded-lg hover:bg-graphite-50 dark:hover:bg-graphite-800"
                    >
                      <span>Tank dip variance flags</span>
                      <span className="font-semibold text-amberfuel-600">{pendingJournal}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/sales');
                      }}
                      className="w-full flex justify-between px-2.5 py-2 rounded-lg hover:bg-graphite-50 dark:hover:bg-graphite-800"
                    >
                      <span>Nozzle reset anomalies</span>
                      <span className="font-semibold text-rose-600">{anomalies}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/shifts');
                      }}
                      className="w-full flex justify-between px-2.5 py-2 rounded-lg hover:bg-graphite-50 dark:hover:bg-graphite-800"
                    >
                      <span>Shifts awaiting close approval</span>
                      <span className="font-semibold text-amberfuel-600">{pendingShifts}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-1.5 rounded-lg hover:bg-graphite-100 dark:hover:bg-graphite-800 text-graphite-600 dark:text-graphite-300"
            >
              {settings.theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-5 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="no-print px-5 py-3 border-t border-graphite-200 dark:border-graphite-800/80 text-[11px] text-graphite-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            {settings.companyName} · Demo Environment (Simulated Roles &amp; Local Browser Storage)
          </span>
          <span>Powered by Legendary One · {settings.brandTagline}</span>
        </footer>
      </div>

      <ToastContainer />
    </div>
  );
};
