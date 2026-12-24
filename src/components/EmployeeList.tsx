import React, { useState } from 'react';
import { Employee, Department } from '../types';
import {
  Users,
  UserPlus,
  Search,
  MoreVertical,
  Mail,
  Phone,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Trash2,
  Download,
  FileSpreadsheet,
  Wallet,
  ScrollText,
} from 'lucide-react';
import { formatBDT } from '../utils/attendanceUtils';
import {
  getEmployeeAccountForMethod,
  getEmployeePreferredMethod,
  getPaymentMethodMeta,
} from '../utils/salaryUtils';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeListProps {
  employees: Employee[];
  departments: Department[];
  globalSearchQuery?: string;
  onOpenAddModal: () => void;
  onOpenEditModal: (emp: Employee) => void;
  onOpenDetailModal: (emp: Employee) => void;
  onOpenEmployeeSheet?: (emp: Employee) => void;
  onOpenOfferLetter?: (emp: Employee) => void;
  onDeleteEmployee: (id: string) => void;
  onExportCsv: () => void;
}

export const EmployeeList: React.FC<EmployeeListProps> = ({
  employees,
  departments,
  globalSearchQuery = '',
  onOpenAddModal,
  onOpenEditModal,
  onOpenDetailModal,
  onOpenEmployeeSheet,
  onOpenOfferLetter,
  onDeleteEmployee,
  onExportCsv,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 6;
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const effectiveSearch = (searchQuery || globalSearchQuery).trim().toLowerCase();

  const activeCount = employees.filter((e) => e.status === 'Active').length;
  const inactiveCount = employees.filter(
    (e) => e.status === 'Inactive' || e.status === 'On Leave'
  ).length;

  const filtered = employees.filter((emp) => {
    const matchesSearch =
      !effectiveSearch ||
      emp.name.toLowerCase().includes(effectiveSearch) ||
      emp.role.toLowerCase().includes(effectiveSearch) ||
      emp.email.toLowerCase().includes(effectiveSearch) ||
      emp.department.toLowerCase().includes(effectiveSearch);
    const matchesDept = selectedDept === 'All' || emp.department === selectedDept;
    const matchesStatus = selectedStatus === 'All' || emp.status === selectedStatus;
    return matchesSearch && matchesDept && matchesStatus;
  });

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = filtered.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="space-y-1 min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
            Employee Directory
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 tabular-nums">
            <span className="text-emerald-700 font-semibold">{activeCount} Active</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>{inactiveCount} Inactive / On Leave</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>{employees.length} Total</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>+ Add Employee</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search employees"
            placeholder="Search by name, role, email..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 outline-none transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full md:w-auto">
          <select
            aria-label="Filter by department"
            value={selectedDept}
            onChange={(e) => {
              setSelectedDept(e.target.value);
              setCurrentPage(1);
            }}
            className="h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 text-xs sm:text-sm font-medium text-slate-700 rounded-lg px-3 outline-none"
          >
            <option value="All">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="h-9 bg-slate-50 border border-slate-200 focus:border-indigo-500 text-xs sm:text-sm font-medium text-slate-700 rounded-lg px-3 outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="On Leave">On Leave</option>
          </select>
        </div>
      </div>

      {/* Employee Cards Grid */}
      {paginatedEmployees.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/80 p-10 sm:p-14 text-center space-y-3">
          <Users className="w-8 h-8 text-slate-400 mx-auto" />
          <h4 className="text-base font-semibold text-slate-900">
            {employees.length === 0 ? 'No employees added yet' : 'No matching employees found'}
          </h4>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            {employees.length === 0
              ? "No employees added yet. Click '+ Add Employee' to get started."
              : 'Try adjusting your search query or filter settings.'}
          </p>
          {employees.length === 0 && (
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Add Employee</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginatedEmployees.map((emp) => {
            const isMenuOpen = activeMenuId === emp.id;

            let statusClass = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
            if (emp.status === 'Inactive') {
              statusClass = 'bg-slate-100 text-slate-600 border-slate-200';
            }
            if (emp.status === 'On Leave') {
              statusClass = 'bg-amber-50 text-amber-700 border-amber-200/80';
            }

            return (
              <div
                key={emp.id}
                className="bg-white rounded-xl border border-slate-200/80 p-5 flex flex-col justify-between relative hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <EmployeeAvatar
                        name={emp.name}
                        avatarUrl={emp.avatarUrl}
                        sizeClass="w-11 h-11"
                        textSizeClass="text-sm"
                        className="border border-slate-200"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenDetailModal(emp)}
                          className="font-semibold text-slate-900 text-sm hover:text-indigo-600 cursor-pointer transition-colors text-left truncate block max-w-full"
                        >
                          {emp.name}
                        </button>
                        <p className="text-xs text-slate-500 truncate">{emp.role}</p>
                      </div>
                    </div>

                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveMenuId(isMenuOpen ? null : emp.id)}
                        aria-label={`Actions for ${emp.name}`}
                        className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-9 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-30">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null);
                              onOpenDetailModal(emp);
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            <span>View Details</span>
                          </button>
                          {onOpenEmployeeSheet && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                onOpenEmployeeSheet(emp);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Attendance Sheet</span>
                            </button>
                          )}
                          {onOpenOfferLetter && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null);
                                onOpenOfferLetter(emp);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                              <ScrollText className="w-3.5 h-3.5 text-violet-600" />
                              <span>Offer / Joining Letter</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null);
                              onOpenEditModal(emp);
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
                            <span>Edit Profile</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null);
                              onDeleteEmployee(emp.id);
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Clean Metadata Row */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-medium text-slate-700 truncate">{emp.department}</span>
                    <span className="font-mono text-[11px] shrink-0">Hired {emp.hiredDate}</span>
                  </div>

                  {/* Contact Details */}
                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2 min-w-0">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{emp.email}</span>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-mono tabular-nums">
                        {emp.phone || '—'}
                      </span>
                    </div>
                    {(() => {
                      const hasSavedPayout =
                        Boolean(emp.preferredPaymentMethod) ||
                        Boolean((emp.bkashNumber || '').trim()) ||
                        Boolean((emp.nagadNumber || '').trim()) ||
                        Boolean((emp.rocketNumber || '').trim()) ||
                        Boolean((emp.bankAccount || '').trim());
                      if (!hasSavedPayout) return null;
                      const prefMethod = getEmployeePreferredMethod(emp);
                      const prefMeta = getPaymentMethodMeta(prefMethod);
                      const prefAccount = getEmployeeAccountForMethod(emp, prefMethod);
                      return (
                        <div className="flex items-center gap-2 min-w-0 pt-0.5">
                          <Wallet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span
                            className={`text-[11px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${prefMeta.chipClass}`}
                          >
                            {prefMeta.label}
                          </span>
                          {prefAccount && (
                            <span className="truncate font-mono text-[11px] text-slate-600 tabular-nums">
                              {prefAccount}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-md font-medium border ${statusClass}`}
                    >
                      {emp.status}
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums truncate">
                      {formatBDT(emp.salary)}/mo
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {onOpenOfferLetter && (
                      <button
                        type="button"
                        onClick={() => onOpenOfferLetter(emp)}
                        className="text-xs font-medium text-violet-700 hover:text-violet-800 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Offer
                      </button>
                    )}
                    {onOpenEmployeeSheet && (
                      <button
                        type="button"
                        onClick={() => onOpenEmployeeSheet(emp)}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Sheet
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenDetailModal(emp)}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      View Profile &rarr;
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white px-4 py-3 rounded-xl border border-slate-200/80 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500 tabular-nums">
            Page <span className="font-semibold text-slate-900">{safePage}</span> of{' '}
            <span className="font-semibold text-slate-900">{totalPages}</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={safePage === 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={safePage === totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
