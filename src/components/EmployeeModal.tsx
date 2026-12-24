import React, { useState, useEffect, useRef } from 'react';
import { Employee, Department, EmploymentStatus, PaymentMethod } from '../types';
import { X, User, Mail, Phone, Calendar, MapPin, Upload, Link2, Trash2, Loader2, IdCard, Wallet } from 'lucide-react';
import { EmployeeAvatar } from './EmployeeAvatar';
import { compressImageFileToDataUrl } from '../utils/imageUtils';
import { PAYMENT_METHODS } from '../utils/salaryUtils';
import { getLocalDateString } from '../utils/dateUtils';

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
    fatherName: '',
    motherName: '',
    nid: '',
    role: '',
    department: departments[0]?.name || 'Engineering',
    email: '',
    phone: '',
    hiredDate: getLocalDateString(0),
    salary: 25000,
    address: '',
    status: 'Active',
    avatarUrl: '',
    preferredPaymentMethod: 'bKash',
    bkashNumber: '',
    nagadNumber: '',
    rocketNumber: '',
    bankAccount: '',
  });

  useEffect(() => {
    setPhotoError('');
    if (employeeToEdit) {
      setFormData({
        ...employeeToEdit,
        fatherName: employeeToEdit.fatherName || '',
        motherName: employeeToEdit.motherName || '',
        nid: employeeToEdit.nid || '',
        preferredPaymentMethod: employeeToEdit.preferredPaymentMethod || 'bKash',
        bkashNumber: employeeToEdit.bkashNumber || '',
        nagadNumber: employeeToEdit.nagadNumber || '',
        rocketNumber: employeeToEdit.rocketNumber || '',
        bankAccount: employeeToEdit.bankAccount || '',
      });
      const url = (employeeToEdit.avatarUrl || '').trim();
      setShowUrlInput(Boolean(url && !url.startsWith('data:')));
    } else {
      setFormData({
        name: '',
        fatherName: '',
        motherName: '',
        nid: '',
        role: '',
        department: departments[0]?.name || 'Engineering',
        email: '',
        phone: '',
        hiredDate: getLocalDateString(0),
        salary: 25000,
        address: '',
        status: 'Active',
        avatarUrl: '',
        preferredPaymentMethod: 'bKash',
        bkashNumber: '',
        nagadNumber: '',
        rocketNumber: '',
        bankAccount: '',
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
      fatherName: (formData.fatherName || '').trim(),
      motherName: (formData.motherName || '').trim(),
      nid: (formData.nid || '').trim(),
      role: (formData.role || 'Staff').trim(),
      department: formData.department || departments[0]?.name || 'Engineering',
      email: formData.email.trim(),
      phone: (formData.phone || '').trim() || '+880 1700-000000',
      hiredDate: formData.hiredDate || getLocalDateString(0),
      salary: Number(formData.salary) || 0,
      address: (formData.address || '').trim() || 'Dhaka, Bangladesh',
      status: (formData.status as EmploymentStatus) || 'Active',
      avatarUrl: (formData.avatarUrl || '').trim(),
      preferredPaymentMethod: (formData.preferredPaymentMethod as PaymentMethod) || 'bKash',
      bkashNumber: (formData.bkashNumber || '').trim(),
      nagadNumber: (formData.nagadNumber || '').trim(),
      rocketNumber: (formData.rocketNumber || '').trim(),
      bankAccount: (formData.bankAccount || '').trim(),
    };

    onSave(employeeObj);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="employee-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-center items-start p-3 sm:p-6 overflow-y-auto"
    >
      <div className="bg-white rounded-xl shadow-xl border border-slate-200/80 max-w-2xl w-full max-h-[90vh] my-auto flex flex-col overflow-hidden animate-scale-up">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-slate-50/70 border-b border-slate-200/80 flex items-center justify-between shrink-0">
          <div>
            <h3 id="employee-modal-title" className="text-base font-semibold text-slate-900">
              {employeeToEdit ? 'Edit Employee Profile' : 'Add New Employee'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Personnel details and monthly BDT compensation</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Profile Photo Section */}
          <div className="p-4 sm:p-4 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center space-x-3.5">
                <EmployeeAvatar
                  name={formData.name || 'Employee'}
                  avatarUrl={formData.avatarUrl}
                  sizeClass="w-16 h-16"
                  textSizeClass="text-lg"
                  className="ring-2 ring-white shadow-xs"
                />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Profile Photo</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    JPG, PNG, or WEBP (auto-resized to 300px)
                  </p>
                  {!formData.avatarUrl && (
                    <p className="text-[11px] text-indigo-600 font-medium mt-0.5">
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
                  className="inline-flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-3 py-1.5 rounded-lg text-xs font-medium shadow-xs transition-colors cursor-pointer whitespace-nowrap"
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
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    showUrlInput
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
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
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Photo</span>
                </button>
              </div>
            </div>

            {photoError && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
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
                  className="w-full bg-white border border-slate-200 focus:border-indigo-500 text-slate-900 rounded-lg px-3 py-2 outline-none transition-all font-mono text-xs"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div className="space-y-1.5">
              <label htmlFor="emp-name" className="text-xs font-medium text-slate-600">Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-name"
                  type="text"
                  required
                  placeholder="e.g. Tariq Rahman"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all"
                />
              </div>
            </div>

            {/* Role / Designation */}
            <div className="space-y-1.5">
              <label htmlFor="emp-role" className="text-xs font-medium text-slate-600">Job Role / Designation *</label>
              <input
                id="emp-role"
                type="text"
                required
                placeholder="e.g. Software Engineer"
                value={formData.role || ''}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg px-3 py-2 outline-none transition-all"
              />
            </div>

            {/* Father's Name */}
            <div className="space-y-1.5">
              <label htmlFor="emp-father-name" className="text-xs font-medium text-slate-600">Father&apos;s Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-father-name"
                  type="text"
                  placeholder="e.g. Md. Abdur Rahman"
                  value={formData.fatherName || ''}
                  onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all"
                />
              </div>
            </div>

            {/* Mother's Name */}
            <div className="space-y-1.5">
              <label htmlFor="emp-mother-name" className="text-xs font-medium text-slate-600">Mother&apos;s Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-mother-name"
                  type="text"
                  placeholder="e.g. Mrs. Fatema Begum"
                  value={formData.motherName || ''}
                  onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all"
                />
              </div>
            </div>

            {/* NID Number */}
            <div className="space-y-1.5">
              <label htmlFor="emp-nid" className="text-xs font-medium text-slate-600">NID Number</label>
              <div className="relative">
                <IdCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-nid"
                  type="text"
                  inputMode="numeric"
                  placeholder="10 or 17 digit NID number"
                  value={formData.nid || ''}
                  onChange={(e) => setFormData({ ...formData, nid: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all tabular-nums"
                />
              </div>
            </div>

            {/* Department */}
            <div className="space-y-1.5">
              <label htmlFor="emp-department" className="text-xs font-medium text-slate-600">Department *</label>
              <select
                id="emp-department"
                value={formData.department || departments[0]?.name}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg px-3 py-2 outline-none transition-all"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
                {formData.department &&
                  !departments.some((d) => d.name === formData.department) && (
                    <option value={formData.department}>{formData.department}</option>
                  )}
              </select>
            </div>

            {/* Status */}
            <div className="space-y-1.5">
              <label htmlFor="emp-status" className="text-xs font-medium text-slate-600">Employment Status *</label>
              <select
                id="emp-status"
                value={formData.status || 'Active'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as EmploymentStatus })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg px-3 py-2 outline-none transition-all"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="emp-email" className="text-xs font-medium text-slate-600">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={formData.email || ''}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all"
                />
              </div>
            </div>

            {/* Phone */}
            <div className="space-y-1.5">
              <label htmlFor="emp-phone" className="text-xs font-medium text-slate-600">Phone Number *</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-phone"
                  type="text"
                  required
                  placeholder="+880 1700-000000"
                  value={formData.phone || ''}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all tabular-nums"
                />
              </div>
            </div>

            {/* Hired Date */}
            <div className="space-y-1.5">
              <label htmlFor="emp-hired-date" className="text-xs font-medium text-slate-600">Hired Date *</label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="emp-hired-date"
                  type="date"
                  required
                  value={formData.hiredDate || ''}
                  onChange={(e) => setFormData({ ...formData, hiredDate: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all tabular-nums"
                />
              </div>
            </div>

            {/* Monthly Salary (BDT) */}
            <div className="space-y-1.5">
              <label htmlFor="emp-salary" className="text-xs font-medium text-slate-600">Monthly Salary (BDT) *</label>
              <div className="relative">
                <span className="text-sm font-semibold text-slate-500 absolute left-3 top-1/2 -translate-y-1/2">৳</span>
                <input
                  id="emp-salary"
                  type="number"
                  required
                  min="0"
                  step="500"
                  placeholder="e.g. 25000"
                  value={formData.salary ?? ''}
                  onChange={(e) => setFormData({ ...formData, salary: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-8 pr-3 py-2 outline-none transition-all tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Address */}
          <div className="space-y-1.5">
            <label htmlFor="emp-address" className="text-xs font-medium text-slate-600">Home Address</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="emp-address"
                type="text"
                placeholder="House, Road, Area, Dhaka"
                value={formData.address || ''}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white text-sm text-slate-900 rounded-lg pl-9 pr-3 py-2 outline-none transition-all"
              />
            </div>
          </div>

          {/* Payout Method & Numbers */}
          <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-3.5">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-indigo-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  Payout Method &amp; Account Numbers
                </p>
                <p className="text-[11px] text-slate-500">
                  Auto-fills when recording salary installments for this employee
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-slate-600 block">
                Preferred Method
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {PAYMENT_METHODS.map((pm) => {
                  const active = (formData.preferredPaymentMethod || 'bKash') === pm.value;
                  return (
                    <button
                      key={pm.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          preferredPaymentMethod: pm.value,
                        }))
                      }
                      className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? pm.activeButtonClass
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {pm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="emp-bkash" className="text-[11px] font-medium text-pink-700">
                  bKash Number (বিকাশ)
                </label>
                <input
                  id="emp-bkash"
                  type="text"
                  inputMode="tel"
                  placeholder="e.g. 017XXXXXXXX"
                  value={formData.bkashNumber || ''}
                  onChange={(e) => setFormData({ ...formData, bkashNumber: e.target.value })}
                  className="w-full bg-white border border-slate-200 focus:border-pink-500 text-xs sm:text-sm font-mono tabular-nums text-slate-900 rounded-lg px-3 py-2 outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="emp-nagad" className="text-[11px] font-medium text-orange-700">
                  Nagad Number (নগদ)
                </label>
                <input
                  id="emp-nagad"
                  type="text"
                  inputMode="tel"
                  placeholder="e.g. 019XXXXXXXX"
                  value={formData.nagadNumber || ''}
                  onChange={(e) => setFormData({ ...formData, nagadNumber: e.target.value })}
                  className="w-full bg-white border border-slate-200 focus:border-orange-500 text-xs sm:text-sm font-mono tabular-nums text-slate-900 rounded-lg px-3 py-2 outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="emp-rocket" className="text-[11px] font-medium text-purple-700">
                  Rocket Number (রকেট)
                </label>
                <input
                  id="emp-rocket"
                  type="text"
                  inputMode="tel"
                  placeholder="e.g. 017XXXXXXXX-X"
                  value={formData.rocketNumber || ''}
                  onChange={(e) => setFormData({ ...formData, rocketNumber: e.target.value })}
                  className="w-full bg-white border border-slate-200 focus:border-purple-500 text-xs sm:text-sm font-mono tabular-nums text-slate-900 rounded-lg px-3 py-2 outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="emp-bank" className="text-[11px] font-medium text-sky-700">
                  Bank Account No. (ব্যাংক)
                </label>
                <input
                  id="emp-bank"
                  type="text"
                  placeholder="Bank name & account no."
                  value={formData.bankAccount || ''}
                  onChange={(e) => setFormData({ ...formData, bankAccount: e.target.value })}
                  className="w-full bg-white border border-slate-200 focus:border-sky-500 text-xs sm:text-sm font-mono tabular-nums text-slate-900 rounded-lg px-3 py-2 outline-none transition-all"
                />
              </div>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end space-x-2.5 pt-4 border-t border-slate-200/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer"
            >
              {employeeToEdit ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
