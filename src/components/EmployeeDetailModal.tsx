import React from 'react';
import { Employee, AttendanceRecord } from '../types';
import { X, Mail, Phone, Calendar, Briefcase, MapPin } from 'lucide-react';
import { formatBDT } from '../utils/attendanceUtils';
import { EmployeeAvatar } from './EmployeeAvatar';

interface EmployeeDetailModalProps {
  employee: Employee | null;
  isOpen: boolean;
  onClose: () => void;
  attendanceRecords: AttendanceRecord[];
}

export const EmployeeDetailModal: React.FC<EmployeeDetailModalProps> = ({
  employee,
  isOpen,
  onClose,
  attendanceRecords,
}) => {
  if (!isOpen || !employee) return null;

  // Get recent attendance for this employee
  const empAttendance = attendanceRecords
    .filter((r) => r.employeeId === employee.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  let badgeColor = 'bg-emerald-50 text-emerald-600 border-emerald-200';
  if (employee.status === 'Inactive') badgeColor = 'bg-slate-100 text-slate-500 border-slate-200';
  if (employee.status === 'On Leave') badgeColor = 'bg-amber-50 text-amber-600 border-amber-200';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-2xl w-full overflow-hidden animate-scale-up">
        {/* Header Cover */}
        <div className="bg-gradient-to-r from-[#5B32E5] to-[#7C53F5] h-32 relative p-6 flex justify-between items-start">
          <button
            onClick={onClose}
            aria-label="Close profile"
            className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/40 text-white flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ml-auto"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card Body */}
        <div className="px-8 pb-8 pt-0 relative">
          {/* Avatar */}
          <div className="-mt-14 flex items-end justify-between">
            <EmployeeAvatar
              name={employee.name}
              avatarUrl={employee.avatarUrl}
              sizeClass="w-24 h-24"
              textSizeClass="text-2xl"
              className="ring-4 ring-white shadow-lg bg-white"
            />
            <span className={`text-xs px-4 py-1.5 rounded-full font-bold border ${badgeColor} shadow-xs`}>
              {employee.status}
            </span>
          </div>

          <div className="mt-4 space-y-1">
            <h3 className="text-2xl font-bold text-slate-900">{employee.name}</h3>
            <p className="text-sm font-semibold text-[#5B32E5]">{employee.role}</p>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-[#5B32E5] flex items-center justify-center">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase">Department</p>
                <p className="text-sm font-bold text-slate-900">{employee.department}</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-lg">
                ৳
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase">Monthly Salary (BDT)</p>
                <p className="text-sm font-bold text-slate-900">{formatBDT(employee.salary)}</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <div className="overflow-hidden">
                <p className="text-xs text-slate-400 font-bold uppercase">Email Address</p>
                <p className="text-sm font-bold text-slate-900 truncate">{employee.email}</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                <Phone className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase">Phone Number</p>
                <p className="text-sm font-bold text-slate-900">{employee.phone}</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase">Hired Date</p>
                <p className="text-sm font-bold text-slate-900">{employee.hiredDate}</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-100 text-cyan-600 flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="overflow-hidden">
                <p className="text-xs text-slate-400 font-bold uppercase">Address</p>
                <p className="text-sm font-bold text-slate-900 truncate">{employee.address}</p>
              </div>
            </div>
          </div>

          {/* Recent Attendance History */}
          <div className="mt-8 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Recent Attendance Records</h4>
            <div className="bg-slate-50 rounded-2xl border border-slate-100 overflow-hidden divide-y divide-slate-100">
              {empAttendance.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400 font-medium">No recent attendance recorded.</div>
              ) : (
                empAttendance.map((rec) => (
                  <div key={rec.id} className="p-3.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">{rec.date}</span>
                    <span className={`px-2.5 py-0.5 rounded-full font-bold ${
                      rec.status === 'Present' ? 'bg-emerald-100 text-emerald-700' :
                      rec.status === 'Late' ? 'bg-amber-100 text-amber-700' :
                      rec.status === 'Absent' ? 'bg-rose-100 text-rose-700' : 'bg-purple-100 text-[#5B32E5]'
                    }`}>
                      {rec.status}
                    </span>
                    <span className="font-mono text-slate-500">{rec.checkInTime || '--'} ~ {rec.checkOutTime || '--'}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-8 flex justify-end">
            <button
              onClick={onClose}
              className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer"
            >
              Close Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
