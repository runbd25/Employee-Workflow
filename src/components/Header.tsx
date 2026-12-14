import React, { useState } from 'react';
import { Search, Bell, Download, Menu, X } from 'lucide-react';
import { getInitials } from '../services/auth';

interface HeaderProps {
  title: string;
  companyName?: string;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onExportCsv: () => void;
  onOpenNotifications: () => void;
  unreadNotificationsCount: number;
  adminName?: string;
  adminEmail?: string;
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  companyName = 'RunBD',
  searchQuery,
  setSearchQuery,
  onExportCsv,
  onOpenNotifications,
  unreadNotificationsCount,
  adminName = 'RunBD Admin',
  adminEmail,
  onOpenMobileMenu,
}) => {
  const [mobileSearchOpen, setMobileSearchOpen] = useState<boolean>(false);
  const initials = getInitials(adminName);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 print:hidden">
      <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: Mobile Drawer Trigger & Page Breadcrumb/Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="lg:hidden h-8 px-1.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
            <img
              src="/assets/aistudio/logo_24b51984.png"
              alt={`${companyName} logo`}
              className="h-5 w-auto object-contain"
            />
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-400 whitespace-nowrap">
              {companyName}
            </span>
            <span className="hidden sm:inline text-slate-300 text-xs" aria-hidden="true">
              /
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight truncate">
              {title}
            </h1>
          </div>
        </div>

        {/* Right: Search, Export, Notifications, Profile */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop Global Search */}
          <div className="relative hidden md:block w-52 lg:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Global search"
              placeholder="Search employees, roles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 bg-slate-50 border border-slate-200/90 focus:border-indigo-500 focus:bg-white text-xs sm:text-sm text-slate-900 rounded-lg pl-8 pr-7 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Toggle search"
            aria-expanded={mobileSearchOpen}
            className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer shrink-0 ${
              mobileSearchOpen || searchQuery
                ? 'border-indigo-200 bg-indigo-50 text-indigo-600'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Export CSV */}
          <button
            type="button"
            onClick={onExportCsv}
            title="Export directory to CSV"
            className="h-9 px-2.5 sm:px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          {/* Notifications */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            title="Notifications"
            className="relative w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-600 transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-semibold tabular-nums rounded-full flex items-center justify-center ring-2 ring-white">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          {/* Compact Admin Profile */}
          <div className="hidden sm:flex items-center gap-2 pl-2 ml-0.5 border-l border-slate-200">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="hidden xl:block text-left min-w-0 max-w-[140px]">
              <p className="text-xs font-semibold text-slate-900 leading-tight truncate">
                {adminName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{adminEmail || 'Admin'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Expandable Search Row */}
      {mobileSearchOpen && (
        <div className="md:hidden px-4 pb-3 pt-1 border-t border-slate-100 bg-white">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Mobile global search"
              placeholder="Search employees, roles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
              className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-8 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear mobile search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
