import React from 'react';
import {
  LayoutDashboard,
  CalendarCheck,
  FileSpreadsheet,
  FileText,
  Users,
  BarChart3,
  Settings,
  LogOut,
  X,
  Wallet,
} from 'lucide-react';
import { getInitials } from '../services/auth';
import { AppTab, buildRoutePath } from '../utils/routing';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  employeeCount: number;
  attendanceEligibleCount?: number;
  todayPresentCount: number;
  pendingApplicationsCount?: number;
  companyName?: string;
  adminName?: string;
  adminEmail?: string;
  onLogout: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  employeeCount,
  attendanceEligibleCount,
  todayPresentCount,
  pendingApplicationsCount = 0,
  companyName = 'RunBD',
  adminName = 'RunBD Admin',
  adminEmail = 'admin@runbd',
  onLogout,
  isMobileOpen,
  onCloseMobile,
}) => {
  const dailyTotal = attendanceEligibleCount ?? employeeCount;
  const mainNav: Array<{
    id: AppTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: string;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'attendance',
      label: 'Daily Attendance',
      icon: CalendarCheck,
      badge: `${todayPresentCount}/${dailyTotal}`,
    },
    {
      id: 'applications',
      label: 'Applications',
      icon: FileText,
      count: pendingApplicationsCount > 0 ? pendingApplicationsCount : undefined,
    },
    { id: 'employee-sheets', label: 'Employee Sheets', icon: FileSpreadsheet },
    { id: 'salary', label: 'Salary & Payouts', icon: Wallet },
    { id: 'employees', label: 'Employee List', icon: Users, count: employeeCount },
  ];

  const systemNav: Array<{ id: AppTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSelectTab = (tabId: AppTab) => {
    setActiveTab(tabId);
    onCloseMobile();
  };

  const navContent = (
    <>
      {/* Brand Header */}
      <div className="h-14 px-4 border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 px-1.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
            <img
              src="/assets/aistudio/logo_24b51984.png"
              alt={`${companyName} logo`}
              className="h-5 w-auto object-contain"
            />
          </div>
          <div className="min-w-0">
            <span className="font-semibold text-slate-900 tracking-tight text-sm block truncate leading-tight">
              {companyName}
            </span>
            <span className="text-[11px] text-slate-500 font-medium block truncate">
              HR &amp; Attendance
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 py-4 px-3 space-y-6 overflow-y-auto">
        <div>
          <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Workspace
          </p>
          <nav className="space-y-0.5" aria-label="Main navigation">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const href = buildRoutePath(item.id);
              return (
                <a
                  key={item.id}
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      handleSelectTab(item.id);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-indigo-600' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                        isActive
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.count !== undefined && item.badge === undefined && (
                    <span
                      className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md font-medium ${
                        isActive
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>
        </div>

        <div>
          <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            System
          </p>
          <nav className="space-y-0.5" aria-label="System navigation">
            {systemNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const href = buildRoutePath(item.id);
              return (
                <a
                  key={item.id}
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      handleSelectTab(item.id);
                    }
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-indigo-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Clean Workspace User & Logout Footer */}
      <div className="p-3 border-t border-slate-200/80 space-y-2 shrink-0">
        <div className="px-2 py-1.5 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
            {getInitials(adminName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate leading-tight">
              {adminName}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{adminEmail}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex w-60 bg-white border-r border-slate-200/80 flex-col h-screen sticky top-0 shrink-0 select-none print:hidden">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-white border-r border-slate-200 flex flex-col select-none">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
