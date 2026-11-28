import React from 'react';
import { LayoutDashboard, CalendarCheck, Users, BarChart3, Settings, ShieldCheck, LogOut } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  employeeCount: number;
  todayPresentCount: number;
  companyName?: string;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  employeeCount,
  todayPresentCount,
  companyName = 'RunBD',
  onLogout,
}) => {
  const mainNav = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Daily Attendance', icon: CalendarCheck, badge: `${todayPresentCount}/${employeeCount}` },
    { id: 'employees', label: 'Employee List', icon: Users, count: employeeCount },
  ];

  const otherNav = [
    { id: 'analytics', label: 'Analytics / Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-screen sticky top-0 shrink-0 select-none shadow-xs print:hidden">
      {/* App Logo */}
      <div className="px-4 py-4 border-b border-slate-100 flex items-center space-x-2.5">
        <div className="h-9 px-1.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
          <img
            src="/assets/aistudio/logo_24b51984.png"
            alt={`${companyName} logo`}
            className="h-6 w-auto object-contain"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-extrabold text-slate-900 tracking-tight text-base truncate leading-tight">
            {companyName}
          </h1>
          <p className="text-[11px] text-slate-400 font-medium whitespace-nowrap truncate">HR & Attendance Hub</p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 py-6 px-4 space-y-8 overflow-y-auto">
        {/* MAIN Section */}
        <div>
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Main Menu</p>
          <nav className="space-y-1">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-medium text-sm transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-purple-50 text-[#5B32E5] shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#5B32E5]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${isActive ? 'bg-[#5B32E5] text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {item.badge}
                    </span>
                  )}
                  {item.count !== undefined && !item.badge && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${isActive ? 'bg-[#5B32E5] text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* OTHER Section */}
        <div>
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">System</p>
          <nav className="space-y-1">
            {otherNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-medium text-sm transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-purple-50 text-[#5B32E5] shadow-xs'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#5B32E5]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Admin Quick Status & Logout Footer */}
      <div className="p-3 border-t border-slate-100 space-y-2">
        <div className="p-3.5 bg-slate-50 rounded-2xl flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-bold text-slate-800 truncate">Session Protected</p>
            <p className="text-[11px] text-slate-500 truncate">Admin Authenticated</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-semibold text-sm text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};
