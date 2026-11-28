import React, { useState, useEffect } from 'react';
import { Employee, Department, EmploymentStatus } from '../types';
import { X, User, Mail, Phone, Calendar, MapPin } from 'lucide-react';

interface EmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employee: Employee) => void;
  employeeToEdit?: Employee | null;
  departments: Department[];
}

export const EmployeeModal: React.FC<EmployeeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  employeeToEdit,
  departments,
}) => {
  const [formData, setFormData] = useState<Partial<Employee>>({
    name: '',
    role: '',
    department: departments[0]?.name || 'Engineering',
    email: '',
    phone: '',
    hiredDate: new Date().toISOString().split('T')[0],
    salary: 25000,
    address: '',
    status: 'Active',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  });

  useEffect(() => {
    if (employeeToEdit) {
      setFormData(employeeToEdit);
    } else {
      setFormData({
        name: '',
        role: '',
        department: departments[0]?.name || 'Engineering',
        email: '',
        phone: '',
        hiredDate: new Date().toISOString().split('T')[0],
        salary: 25000,
        address: '',
        status: 'Active',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      });
    }
  }, [employeeToEdit, departments, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) {
      return;
    }

    const employeeObj: Employee = {
      id: employeeToEdit ? employeeToEdit.id : `emp-${Date.now()}`,
      name: formData.name.trim(),
      role: (formData.role || 'Staff').trim(),
      department: formData.department || departments[0]?.name || 'Engineering',
      email: formData.email.trim(),
      phone: (formData.phone || '').trim() || '+880 1700-000000',
      hiredDate: formData.hiredDate || new Date().toISOString().split('T')[0],
      salary: Number(formData.salary) || 0,
      address: (formData.address || '').trim() || 'Dhaka, Bangladesh',
      status: (formData.status as EmploymentStatus) || 'Active',
      avatarUrl: formData.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    };

    onSave(employeeObj);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="employee-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-2xl w-full overflow-hidden animate-scale-up">
        {/* Modal Header */}
        <div className="px-8 py-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 id="employee-modal-title" className="text-lg font-bold text-slate-900">
              {employeeToEdit ? 'Edit Employee Profile' : 'Add New Employee'}
            </h3>
            <p className="text-xs text-slate-500 font-medium">Enter personnel information and monthly BDT compensation</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl bg-white hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Full Name */}
            <div className="space-y-1.5">
              <label htmlFor="emp-name" className="text-xs font-bold uppercase tracking-wider text-slate-500">Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-name"
                  type="text"
                  required
                  placeholder="e.g. Tariq Rahman"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                />
              </div>
            </div>

            {/* Role / Designation */}
            <div className="space-y-1.5">
              <label htmlFor="emp-role" className="text-xs font-bold uppercase tracking-wider text-slate-500">Job Role / Designation *</label>
              <input
                id="emp-role"
                type="text"
                required
                placeholder="e.g. Software Engineer"
                value={formData.role || ''}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all"
              />
            </div>

            {/* Department */}
            <div className="space-y-1.5">
              <label htmlFor="emp-department" className="text-xs font-bold uppercase tracking-wider text-slate-500">Department *</label>
              <select
                id="emp-department"
                value={formData.department || departments[0]?.name}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div className="space-y-1.5">
              <label htmlFor="emp-status" className="text-xs font-bold uppercase tracking-wider text-slate-500">Employment Status *</label>
              <select
                id="emp-status"
                value={formData.status || 'Active'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as EmploymentStatus })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="emp-email" className="text-xs font-bold uppercase tracking-wider text-slate-500">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={formData.email || ''}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                />
              </div>
            </div>

            {/* Phone */}
            <div className="space-y-1.5">
              <label htmlFor="emp-phone" className="text-xs font-bold uppercase tracking-wider text-slate-500">Phone Number *</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-phone"
                  type="text"
                  required
                  placeholder="+880 1700-000000"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                />
              </div>
            </div>

            {/* Hired Date */}
            <div className="space-y-1.5">
              <label htmlFor="emp-hired-date" className="text-xs font-bold uppercase tracking-wider text-slate-500">Hired Date *</label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-hired-date"
                  type="date"
                  required
                  value={formData.hiredDate || ''}
                  onChange={(e) => setFormData({ ...formData, hiredDate: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                />
              </div>
            </div>

            {/* Monthly Salary (BDT) */}
            <div className="space-y-1.5">
              <label htmlFor="emp-salary" className="text-xs font-bold uppercase tracking-wider text-slate-500">Monthly Salary (BDT) *</label>
              <div className="relative">
                <span className="text-sm font-bold text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2">৳</span>
                <input
                  id="emp-salary"
                  type="number"
                  required
                  min="0"
                  step="500"
                  placeholder="e.g. 25000"
                  value={formData.salary ?? ''}
                  onChange={(e) => setFormData({ ...formData, salary: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
                />
              </div>
            </div>
          </div>

          {/* Address */}
          <div className="space-y-1.5">
            <label htmlFor="emp-address" className="text-xs font-bold uppercase tracking-wider text-slate-500">Home Address</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                id="emp-address"
                type="text"
                placeholder="House, Road, Area, Dhaka"
                value={formData.address || ''}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl pl-10 pr-4 py-2.5 outline-none transition-all"
              />
            </div>
          </div>

          {/* Avatar URL */}
          <div className="space-y-1.5">
            <label htmlFor="emp-avatar" className="text-xs font-bold uppercase tracking-wider text-slate-500">Profile Photo URL</label>
            <input
              id="emp-avatar"
              type="text"
              placeholder="https://images.unsplash.com/..."
              value={formData.avatarUrl || ''}
              onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 focus:border-[#5B32E5] focus:bg-white text-sm text-slate-900 rounded-xl px-4 py-2.5 outline-none transition-all font-mono text-xs"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#5B32E5] hover:bg-[#4C24C9] text-white text-sm font-bold shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
            >
              {employeeToEdit ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
