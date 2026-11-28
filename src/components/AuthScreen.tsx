import React, { useState, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { AdminAccount } from '../types';
import {
  validateSetupInput,
  setupAdminAccount,
  authenticateAdmin,
} from '../services/auth';

interface AuthScreenProps {
  mode: 'setup' | 'login';
  storedEmailHint?: string;
  companyName?: string;
  onAuthenticated: (account: AdminAccount) => void;
  onResetApp: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  mode,
  storedEmailHint,
  companyName = 'RunBD',
  onAuthenticated,
  onResetApp,
}) => {
  // Setup state
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>(mode === 'login' && storedEmailHint ? storedEmailHint : '');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [rememberMe, setRememberMe] = useState<boolean>(false);

  // Visibility toggles
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  // Feedback & modal states
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showResetWarning, setShowResetWarning] = useState<boolean>(false);

  useEffect(() => {
    setError('');
    setPassword('');
    setConfirmPassword('');
    if (mode === 'setup') {
      setName('');
      setEmail('');
      setRememberMe(false);
    } else if (storedEmailHint) {
      setEmail(storedEmailHint);
    }
  }, [mode, storedEmailHint]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validation = validateSetupInput({
      name,
      email,
      password,
      confirmPassword,
    });

    if (!validation.valid) {
      setError(validation.error || 'Please check your input.');
      return;
    }

    setIsSubmitting(true);
    try {
      const account = await setupAdminAccount({ name, email, password });
      onAuthenticated(account);
    } catch {
      setError('Unable to create admin account in browser storage.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const result = await authenticateAdmin(email, password, rememberMe);
      if (!result.success || !result.account) {
        setError(result.error || 'Incorrect email/username or password.');
        return;
      }
      onAuthenticated(result.account);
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
            <span>Protected local administrator workspace</span>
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
          {mode === 'setup' ? (
            <div className="max-w-sm w-full mx-auto space-y-6">
              <div className="space-y-1.5">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-[#5B32E5]">
                  First-Time Setup
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#5B32E5] tracking-tight pt-1">
                  Setup Admin Account
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Create your administrator login to secure your workforce dashboard.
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

              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="setup-name" className="block text-xs font-bold text-slate-700">
                    Admin Name
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    required
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-white border border-slate-300 focus:border-[#5B32E5] focus:ring-2 focus:ring-purple-100 text-sm text-slate-900 rounded-full px-5 py-3 outline-none transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="setup-email" className="block text-xs font-bold text-slate-700">
                    Email / Username
                  </label>
                  <input
                    id="setup-email"
                    type="text"
                    required
                    placeholder="admin@runbd.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white border border-slate-300 focus:border-[#5B32E5] focus:ring-2 focus:ring-purple-100 text-sm text-slate-900 rounded-full px-5 py-3 outline-none transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="setup-password" className="block text-xs font-bold text-slate-700">
                    Create Password
                  </label>
                  <div className="relative">
                    <input
                      id="setup-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Minimum 6 characters"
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

                <div className="space-y-1.5">
                  <label htmlFor="setup-confirm-password" className="block text-xs font-bold text-slate-700">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="setup-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-white border border-slate-300 focus:border-[#5B32E5] focus:ring-2 focus:ring-purple-100 text-sm text-slate-900 rounded-full pl-5 pr-12 py-3 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B32E5] transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2 bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-60 text-white py-3.5 rounded-full font-bold text-sm shadow-lg shadow-indigo-500/25 transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Creating Account...' : 'Create Admin Account'}
                </button>
              </form>
            </div>
          ) : (
            <div className="max-w-sm w-full mx-auto space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#5B32E5] tracking-tight">
                  Welcome Back!
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Sign in to your {companyName} administrator account.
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
                  <label htmlFor="login-email" className="block text-xs font-bold text-slate-700">
                    Email / Username
                  </label>
                  <input
                    id="login-email"
                    type="text"
                    required
                    placeholder="Enter your email or username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white border border-slate-300 focus:border-[#5B32E5] focus:ring-2 focus:ring-purple-100 text-sm text-slate-900 rounded-full px-5 py-3 outline-none transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Enter your password"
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

                <div className="flex items-center justify-between pt-1">
                  <label htmlFor="remember-me" className="inline-flex items-center space-x-2.5 cursor-pointer select-none">
                    <input
                      id="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded-full accent-[#5B32E5] border-slate-300 cursor-pointer"
                    />
                    <span className="text-xs font-medium text-slate-500">Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowResetWarning(true)}
                    className="text-xs font-semibold text-[#5B32E5] hover:underline cursor-pointer"
                  >
                    Forgot Password? Reset App
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2 bg-[#5B32E5] hover:bg-[#4C24C9] disabled:opacity-60 text-white py-3.5 rounded-full font-bold text-sm shadow-lg shadow-indigo-500/25 transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Signing In...' : 'Login'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Reset App Confirmation Modal */}
      {showResetWarning && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-warning-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-md w-full p-6 space-y-5 animate-scale-up">
            <div className="flex items-start space-x-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="reset-warning-title" className="text-base font-bold text-slate-900">
                  Reset App & Admin Account?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  This will remove your current admin credentials and restore the workspace to its default sample data so you can set up a new admin account. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowResetWarning(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetWarning(false);
                  setPassword('');
                  setConfirmPassword('');
                  setError('');
                  onResetApp();
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-colors flex items-center space-x-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Confirm Reset App</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
