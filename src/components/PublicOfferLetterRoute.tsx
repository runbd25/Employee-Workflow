import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileText, Loader2, Printer } from 'lucide-react';
import { Employee, IntegrationConfig } from '../types';
import {
  PublicOfferLetterEmployee,
  fetchPublicOfferLetterEmployee,
} from '../services/supabaseClient';
import {
  buildDefaultOfferLetter,
  parseOfferOverridesFromSearch,
} from '../utils/offerLetterUtils';
import { OfferLetterDocument } from './OfferLetterDocument';

interface PublicOfferLetterRouteProps {
  parsedOffer: { employeeId: string } | null;
  search: string;
  offerUrl: string;
  companyName: string;
  integrationConfig: IntegrationConfig;
  employees: Employee[];
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

export const PublicOfferLetterRoute: React.FC<PublicOfferLetterRouteProps> = ({
  parsedOffer,
  search,
  offerUrl,
  companyName,
  integrationConfig,
  employees,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  const syncEmployee = useMemo<PublicOfferLetterEmployee | null>(() => {
    if (!parsedOffer?.employeeId) return null;
    const found = employees.find((e) => e.id === parsedOffer.employeeId);
    if (!found) return null;
    return {
      id: found.id,
      name: found.name,
      role: found.role,
      department: found.department,
      hiredDate: found.hiredDate,
      salary: found.salary,
      address: found.address,
    };
  }, [employees, parsedOffer?.employeeId]);

  const [asyncEmployee, setAsyncEmployee] = useState<PublicOfferLetterEmployee | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(
    !syncEmployee && Boolean(parsedOffer?.employeeId)
  );

  useEffect(() => {
    if (syncEmployee || !parsedOffer?.employeeId) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    const load = async () => {
      try {
        const fetched = await fetchPublicOfferLetterEmployee(
          parsedOffer.employeeId,
          integrationConfig
        );
        if (!cancelled) {
          setAsyncEmployee(fetched);
        }
      } catch {
        if (!cancelled) {
          setAsyncEmployee(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [
    syncEmployee,
    parsedOffer?.employeeId,
    integrationConfig.supabaseUrl,
    integrationConfig.supabaseAnonKey,
  ]);

  const employee = syncEmployee || asyncEmployee;

  const offer = useMemo(() => {
    if (!employee) return null;
    const overrides = parseOfferOverridesFromSearch(search);
    const baseOffer = buildDefaultOfferLetter(employee, { ...overrides, customTerms: undefined });
    const resolvedOverrides = parseOfferOverridesFromSearch(search, baseOffer);
    return buildDefaultOfferLetter(employee, resolvedOverrides);
  }, [employee, search]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(offerUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
      onNotify?.('Offer letter link copied!', 'success');
    } catch {
      onNotify?.('Could not copy link.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (isLoading && !employee) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-bengali">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-6 py-5 flex items-center gap-3 text-sm font-medium text-slate-700">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600 shrink-0" />
          <span>অফার লেটার লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  if (!offer || !employee) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-bengali">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 max-w-md w-full text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">
            অফার লেটার খুঁজে পাওয়া যায়নি
          </h1>
          <p className="text-sm text-slate-500">
            এই লিঙ্কটি সঠিক নয় অথবা কর্মীর তথ্য পাওয়া যায়নি। অনুগ্রহ করে এইচআর/অ্যাডমিনের সাথে
            যোগাযোগ করুন।
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white print:min-h-0">
      {/* Compact Sticky Action Bar (Hidden when printing) */}
      <header className="print:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[850px] mx-auto px-3.5 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/logo_24b51984.png"
              alt={companyName || 'RunBD'}
              className="h-7 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate font-bengali">
                {offer.employeeName} — অফার লেটার
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                A4 · 1-Page Print / Save PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                copied
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Centered A4 Sheet Preview */}
      <main className="px-2.5 sm:px-6 py-4 sm:py-8 print:p-0 print:m-0">
        <div className="max-w-[820px] mx-auto print:max-w-none">
          <OfferLetterDocument offer={offer} />
        </div>
        <p className="print:hidden text-center text-[11px] text-slate-500 mt-4 font-bengali">
          প্রিন্ট বা সেভ করার সময় পেপার সাইজ <strong>A4</strong> এবং স্কেল{' '}
          <strong>100% (Default)</strong> সিলেক্ট করুন — পুরো লেটারটি সুন্দরভাবে ১ পেজে প্রিন্ট হবে।
        </p>
      </main>
    </div>
  );
};
