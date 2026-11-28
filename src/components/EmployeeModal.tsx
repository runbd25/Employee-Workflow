import React, { useState, useEffect, useRef } from 'react';
import { Employee, Department, EmploymentStatus } from '../types';
import { X, User, Mail, Phone, Calendar, MapPin, Upload, Link2, Trash2, Loader2 } from 'lucide-react';
import { EmployeeAvatar } from './EmployeeAvatar';
import { compressImageFileToDataUrl } from '../utils/imageUtils';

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showUrlInput, setShowUrlInput] = useState<boolean>(false);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState<boolean>(false);
  const [photoError, setPhotoError] = useState<string>('');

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
    avatarUrl: '',
  });

  useEffect(() => {
    setPhotoError('');
    if (employeeToEdit) {
      setFormData(employeeToEdit);
      const url = (employeeToEdit.avatarUrl || '').trim();
      setShowUrlInput(Boolean(url && !url.startsWith('data:')));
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
        avatarUrl: '',
      });
      setShowUrlInput(false);
    }
  }, [employeeToEdit, departments, isOpen]);

  if (!isOpen) return null;

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError('');
    setIsProcessingPhoto(true);
    try {
      const compressedDataUrl = await compressImageFileToDataUrl(file);
      setFormData((prev) => ({ ...prev, avatarUrl: compressedDataUrl }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Failed to process image file.');
    } finally {
      setIsProcessingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = () => {
    setPhotoError('');
    setFormData((prev) => ({ ...prev, avatarUrl: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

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
      avatarUrl: (formData.avatarUrl || '').trim(),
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
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-scale-up">
        {/* Modal Header */}
        <div className="px-8 py-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between shrink-0">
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
        <form onSubmit={handleSubmit} className="p-8 space-y-6 overflow-y-auto">
          {/* Profile Photo Section */}
          <div className="p-4 bg-slate-50/90 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <EmployeeAvatar
                  name={formData.name || 'Employee'}
                  avatarUrl={formData.avatarUrl}
                  sizeClass="w-20 h-20"
                  textSizeClass="text-xl"
                  className="ring-4 ring-white shadow-md"
                />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">Profile Photo</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Upload JPG, PNG, or WEBP (auto-resized to 300px)
                  </p>
                  {!formData.avatarUrl && (
                    <p className="text-[11px] text-[#5B32E5] font-semibold mt-0.5">
                      Using initials avatar by default
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Upload profile photo file"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isProcessingPhoto}
                  className="inline-flex items-center space-x-1.5 bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-60 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isProcessingPhoto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{isProcessingPhoto ? 'Resizing...' : 'Upload Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowUrlInput((prev) => !prev)}
                  className={`inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    showUrlInput
                      ? 'bg-purple-50 text-[#5B32E5] border-purple-200'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{showUrlInput ? 'Hide URL' : 'Use Image URL'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  disabled={!formData.avatarUrl}
                  className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Photo</span>
                </button>
              </div>
            </div>

            {photoError && (
              <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {photoError}
              </p>
            )}

            {showUrlInput && (
              <div className="pt-1">
                <label htmlFor="emp-avatar" className="sr-only">Profile Photo URL</label>
                <input
                  id="emp-avatar"
                  type="url"
                  placeholder="Paste optional image URL (https://...)"
                  value={formData.avatarUrl?.startsWith('data:') ? '' : formData.avatarUrl || ''}
                  onChange={(e) => {
                    setPhotoError('');
                    setFormData({ ...formData, avatarUrl: e.target.value });
                  }}
                  className="w-full bg-white border border-slate-200 focus:border-[#5B32E5] text-slate-900 rounded-xl px-3.5 py-2 outline-none transition-all font-mono text-xs"
                />
              </div>
            )}
          </div>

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
