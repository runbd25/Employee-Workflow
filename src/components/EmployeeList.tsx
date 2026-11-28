import React, { useState } from 'react';
import { Employee, Department } from '../types';
import { Users, UserPlus, Search, MoreVertical, Mail, Phone, Calendar, Briefcase, ChevronLeft, ChevronRight, Edit3, Eye, Trash2, Download } from 'lucide-react';
import { formatBDT } from '../utils/attendanceUtils';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeListProps {
  employees: Employee[];
  departments: Department[];
  onOpenAddModal: () => void;
  onOpenEditModal: (emp: Employee) => void;
  onOpenDetailModal: (emp: Employee) => void;
  onDeleteEmployee: (id: string) => void;
  onExportCsv: () => void;
}

export const EmployeeList: React.FC<EmployeeListProps> = ({
  employees,
  departments,
  onOpenAddModal,
  onOpenEditModal,
  onOpenDetailModal,
  onDeleteEmployee,
  onExportCsv,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 6;

  // Active dropdown state for 3-dot menu
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const activeCount = employees.filter((e) => e.status === 'Active').length;
  const inactiveCount = employees.filter((e) => e.status === 'Inactive' || e.status === 'On Leave').length;

  // Filter employees
  const filtered = employees.filter((emp) => {
    const matchesSearch = emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDept === 'All' || emp.department === selectedDept;
    const matchesStatus = selectedStatus === 'All' || emp.status === selectedStatus;
    return matchesSearch && matchesDept && matchesStatus;
  });

  // Pagination
  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const paginatedEmployees = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Top Summary Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-[#5B32E5] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-3">
              <h3 className="text-lg font-bold text-slate-900">Employee Directory</h3>
              <div className="flex items-center space-x-2 bg-slate-100 px-3 py-1 rounded-full text-xs font-semibold text-slate-700">
                <span className="flex items-center">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block mr-1.5" />
                  {activeCount} Active
                </span>
                <span className="text-slate-300">|</span>
                <span className="flex items-center text-slate-500">
                  <span className="w-2 h-2 rounded-full bg-slate-400 inline-block mr-1.5" />
                  {inactiveCount} Other
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Manage personnel, designations, monthly BDT salary, and employment status</p>
          </div>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <button
            onClick={onExportCsv}
            className="flex-1 md:flex-none flex items-center justify-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-3 rounded-xl font-bold text-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={onOpenAddModal}
            className="flex-1 md:flex-none bg-[#5B32E5] hover:bg-[#4C24C9] text-white px-5 py-3 rounded-xl font-bold text-sm shadow-md shadow-indigo-500/20 transition-all flex items-center justify-center space-x-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Add Employee</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row justify-between items-center gap-4">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search employees"
            placeholder="Search by name, role, email..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-slate-100 border border-transparent focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2 outline-none transition-all"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex items-center space-x-3 w-full md:w-auto">
          <select
            aria-label="Filter by department"
            value={selectedDept}
            onChange={(e) => {
              setSelectedDept(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-100 border border-transparent focus:border-[#5B32E5] text-sm font-semibold text-slate-700 rounded-xl px-4 py-2 outline-none flex-1 md:flex-none"
          >
            <option value="All">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>{d.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-slate-100 border border-transparent focus:border-[#5B32E5] text-sm font-semibold text-slate-700 rounded-xl px-4 py-2 outline-none flex-1 md:flex-none"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="On Leave">On Leave</option>
          </select>
        </div>
      </div>

      {/* Employee Cards 3-Column Grid */}
      {paginatedEmployees.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-16 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-purple-50 text-[#5B32E5] flex items-center justify-center mx-auto">
            <Users className="w-8 h-8" />
          </div>
          <h4 className="text-lg font-bold text-slate-900">
            {employees.length === 0 ? 'No employees added yet' : 'No matching employees found'}
          </h4>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {employees.length === 0
              ? "No employees added yet. Click '+ Add Employee' to get started."
              : 'Try adjusting your search query or filter settings to find what you are looking for.'}
          </p>
          {employees.length === 0 && (
            <button
              onClick={onOpenAddModal}
              className="inline-flex items-center space-x-2 bg-[#5B32E5] hover:bg-[#4C24C9] text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-md transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Add Employee</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginatedEmployees.map((emp) => {
            const isMenuOpen = activeMenuId === emp.id;

            let badgeColor = 'bg-emerald-50 text-emerald-600 border-emerald-200';
            if (emp.status === 'Inactive') badgeColor = 'bg-slate-100 text-slate-500 border-slate-200';
            if (emp.status === 'On Leave') badgeColor = 'bg-amber-50 text-amber-600 border-amber-200';

            return (
              <div
                key={emp.id}
                className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex flex-col justify-between relative hover:shadow-md transition-all group"
              >
                {/* Top card header */}
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <EmployeeAvatar
                        name={emp.name}
                        avatarUrl={emp.avatarUrl}
                        sizeClass="w-14 h-14"
                        textSizeClass="text-base"
                        className="ring-2 ring-purple-100 shadow-sm"
                      />
                      <div>
                        <h4
                          onClick={() => onOpenDetailModal(emp)}
                          className="font-bold text-slate-900 text-base hover:text-[#5B32E5] cursor-pointer transition-colors"
                        >
                          {emp.name}
                        </h4>
                        <p className="text-xs text-slate-500 font-medium">{emp.role}</p>
                      </div>
                    </div>

                    {/* Three-dot action menu */}
                    <div className="relative">
                      <button
                        onClick={() => setActiveMenuId(isMenuOpen ? null : emp.id)}
                        aria-label={`Actions for ${emp.name}`}
                        className="w-8 h-8 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute right-0 top-10 w-40 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-30 animate-scale-up">
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              onOpenDetailModal(emp);
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                            <span>View Details</span>
                          </button>
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              onOpenEditModal(emp);
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-indigo-500" />
                            <span>Edit Profile</span>
                          </button>
                          <button
                            onClick={() => {
                              setActiveMenuId(null);
                              onDeleteEmployee(emp.id);
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center space-x-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Subtle inner box showing Department & Hired Date */}
                  <div className="mt-5 p-3.5 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between text-xs font-medium">
                    <div className="flex items-center space-x-2 text-slate-700">
                      <Briefcase className="w-3.5 h-3.5 text-[#5B32E5]" />
                      <span className="font-bold">{emp.department}</span>
                    </div>
                    <div className="flex items-center space-x-1.5 text-slate-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Hired: {emp.hiredDate}</span>
                    </div>
                  </div>

                  {/* Contact Info & Salary */}
                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center space-x-2.5 truncate">
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 text-[#5B32E5] flex items-center justify-center shrink-0">
                        <Mail className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate font-medium">{emp.email}</span>
                    </div>
                    <div className="flex items-center space-x-2.5 truncate">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate font-medium">{emp.phone}</span>
                    </div>
                  </div>
                </div>

                {/* Card footer status & BDT salary badge */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className={`text-xs px-3 py-1 rounded-full font-bold border ${badgeColor}`}>
                      {emp.status}
                    </span>
                    <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-full">
                      {formatBDT(emp.salary)}/mo
                    </span>
                  </div>
                  <button
                    onClick={() => onOpenDetailModal(emp)}
                    className="text-xs font-bold text-[#5B32E5] hover:underline cursor-pointer"
                  >
                    View Profile &rarr;
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <p className="text-xs text-slate-500 font-medium">
            Showing page <span className="font-bold text-slate-800">{currentPage}</span> of <span className="font-bold text-slate-800">{totalPages}</span>
          </p>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="flex items-center space-x-1 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="flex items-center space-x-1 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
