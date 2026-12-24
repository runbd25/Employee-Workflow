import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { AdminAccount, Employee, UserRole } from '../types';
import { authenticateUser } from '../services/auth';

interface AuthScreenProps {
  companyName?: string;
  employees?: Employee[];
  onAuthenticated: (account: AdminAccount, role: UserRole) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  companyName = 'RunBD',
  employees = [],
  onAuthenticated,
}) => {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const result = authenticateUser(username, password, undefined, employees);
      if (!result.success || !result.account || !result.role) {
        setError(result.error || 'Invalid credentials. Please try again.');
        return;
      }
      onAuthenticated(result.account, result.role);
    } catch {
      setError('Authentication failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-4 sm:p-8 font-sans antialiased selection:bg-purple-100 selection:text-[#5B32E5]">
      <div className="max-w-5xl w-full bg-white rounded-3xl shadow-2xl shadow-indigo-950/10 border border-slate-200/80 overflow-hidden grid grid-cols-1 md:grid-cols-2 relative">
        {/* Left Promotional Panel (Matches reference mockup with #5B32E5 palette) */}
        <div className="relative bg-gradient-to-br from-[#5B32E5] via-[#532CE0] to-[#421EC2] text-white p-8 sm:p-12 flex flex-col justify-between min-h-[320px] md:min-h-[600px] overflow-hidden select-none">
          {/* Geometric background accents */}
          <div className="absolute -left-16 top-16 w-72 h-72 rounded-full bg-white/10 blur-xs pointer-events-none" />
          <div className="absolute right-10 -top-10 w-28 h-28 rounded-full bg-white/95 pointer-events-none" />
          <div className="absolute left-1/2 -top-6 -translate-x-1/2 w-12 h-36 rounded-full bg-gradient-to-b from-white/40 to-transparent pointer-events-none" />
          <div className="absolute right-28 top-28 w-4 h-4 rounded-full border-2 border-white/70 pointer-events-none" />

          {/* Dot grid top right */}
          <div className="hidden sm:grid grid-cols-5 gap-2 absolute right-8 top-36 opacity-60 pointer-events-none">
            {Array.from({ length: 15 }).map((_, i) => (
              <span key={`tr-${i}`} className="w-1 h-1 rounded-full bg-white" />
            ))}
          </div>

          {/* Bottom left geometric shapes */}
          <div className="absolute left-6 bottom-36 w-12 h-12 rounded-full bg-gradient-to-tr from-[#5B32E5] to-cyan-300 opacity-85 pointer-events-none" />
          <div className="hidden sm:grid grid-cols-5 gap-2 absolute left-10 bottom-20 opacity-50 pointer-events-none">
            {Array.from({ length: 15 }).map((_, i) => (
              <span key={`bl-${i}`} className="w-1 h-1 rounded-full bg-white" />
            ))}
          </div>
          <div className="absolute left-28 bottom-28 text-white/80 text-lg font-light rotate-45 pointer-events-none">+</div>

          {/* Bottom orbital ring */}
          <div className="absolute -bottom-24 left-1/2 -translate-x-1/4 w-64 h-64 rounded-full border border-white/40 flex items-center justify-center pointer-events-none">
            <div className="w-40 h-40 rounded-full bg-gradient-to-tr from-indigo-500 to-cyan-300/90" />
          </div>
          <div className="absolute bottom-24 right-20 w-5 h-5 rounded-full bg-gradient-to-tr from-indigo-400 to-cyan-300 pointer-events-none" />

          {/* Top Brand Logo */}
          <div className="relative z-10 flex items-center space-x-3">
            <div className="h-11 px-3 rounded-2xl bg-white/95 shadow-md flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/logo_24b51984.png"
                alt={`${companyName} logo`}
                className="h-7 w-auto object-contain"
              />
            </div>
            <div>
              <span className="font-bold tracking-tight text-lg block leading-tight">{companyName}</span>
              <span className="text-[11px] text-purple-100/90 font-medium">HR & Attendance Hub</span>
            </div>
          </div>

          {/* Center Messaging */}
          <div className="relative z-10 my-8 md:my-auto space-y-5 max-w-sm">
            <p className="text-sm font-medium text-purple-100 tracking-wide">
              Access Made Effortless
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold leading-snug tracking-tight">
              Smart attendance and workforce management in one place
            </h1>
            <div className="w-36 h-0.5 bg-white/60 rounded-full" />
            <p className="text-3xl sm:text-4xl font-light tracking-tight text-white/95">
              Smarter Control.
            </p>
          </div>

          <div className="relative z-10 flex items-center space-x-2 text-xs text-purple-100/90 font-medium">
            <ShieldCheck className="w-4 h-4 text-cyan-300" />
            <span>Role-scoped local workforce &amp; attendance workspace</span>
          </div>
        </div>

        {/* Center Seam Arrow Badge (Desktop) */}
        <div
          aria-hidden="true"
          className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-14 h-14 rounded-full bg-gradient-to-br from-[#6B48F5] to-cyan-400 border-4 border-white shadow-xl items-center justify-center text-white"
        >
          <ArrowRight className="w-6 h-6" />
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-12 md:pl-14 flex flex-col justify-center bg-white relative">
          <div className="max-w-sm w-full mx-auto space-y-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-[#5B32E5]">
                Workforce &amp; Attendance Access
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#5B32E5] tracking-tight pt-1">
                Workspace Login
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Sign in as Admin, Attendance Officer, Salary Manager, or Staff (using Phone / Email &amp; 6-digit PIN).
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start space-x-2.5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-username" className="block text-xs font-bold text-slate-700">
                  Email, Phone, or Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="admin@runbd, phone, or email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white border border-slate-300 focus:border-[#5B32E5] focus:ring-2 focus:ring-purple-100 text-sm text-slate-900 rounded-full px-5 py-3 outline-none transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
                  Password or 6-digit PIN
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter password or 6-digit PIN"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-white border border-slate-300 focus:border-[#5B32E5] focus:ring-2 focus:ring-purple-100 text-sm text-slate-900 rounded-full pl-5 pr-12 py-3 outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B32E5] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-60 text-white py-3.5 rounded-full font-bold text-sm shadow-lg shadow-indigo-500/25 transition-all cursor-pointer"
              >
                {isSubmitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
