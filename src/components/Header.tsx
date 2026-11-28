import React from 'react';
import { Search, Bell, Download } from 'lucide-react';
import { getInitials } from '../services/auth';

interface HeaderProps {
  title: string;
  subtitle: string;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onExportCsv: () => void;
  onOpenNotifications: () => void;
  unreadNotificationsCount: number;
  adminName?: string;
  adminEmail?: string;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  searchQuery,
  setSearchQuery,
  onExportCsv,
  onOpenNotifications,
  unreadNotificationsCount,
  adminName = 'Admin User',
  adminEmail,
}) => {
  const initials = getInitials(adminName);

  return (
    <header className="min-h-20 bg-white border-b border-slate-200 px-6 lg:px-8 pt-5 pb-4 flex items-center justify-between gap-4 sticky top-0 z-20 shadow-2xs print:hidden">
      {/* Title & Subtitle */}
      <div className="min-w-0 flex-1">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight whitespace-nowrap truncate">{title}</h2>
        <p className="text-xs text-slate-500 font-medium truncate mt-0.5">{subtitle}</p>
      </div>

      {/* Right Actions */}
      <div className="flex items-center space-x-3 shrink-0">
        {/* Global Search */}
        <div className="relative hidden md:block w-52 lg:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Global search"
            placeholder="Search employees, roles..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-100/80 border border-transparent focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 transition-all outline-none"
          />
        </div>

        {/* Export CSV button */}
        <button
          type="button"
          onClick={onExportCsv}
          className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Export current data to CSV"
        >
          <Download className="w-4 h-4 text-slate-500 shrink-0" />
          <span className="hidden sm:inline">Export CSV</span>
        </button>

        {/* Notification Bell */}
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label="Notifications"
          className="relative w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors cursor-pointer shrink-0"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
              {unreadNotificationsCount}
            </span>
          )}
        </button>

        {/* Divider */}
        <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />

        {/* Admin Profile */}
        <div className="flex items-center space-x-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-[#5B32E5] font-bold flex items-center justify-center text-sm ring-2 ring-purple-200 shrink-0">
            {initials}
          </div>
          <div className="hidden lg:block text-left min-w-0 max-w-[175px]">
            <p className="text-sm font-bold text-slate-900 leading-tight truncate">{adminName}</p>
            <p className="text-xs text-slate-400 font-medium flex items-center space-x-1 truncate">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block mr-1 shrink-0"></span>
              <span className="truncate">{adminEmail || 'Online'}</span>
            </p>
          </div>
        </div>
      </div>
    </header>
  );
};
