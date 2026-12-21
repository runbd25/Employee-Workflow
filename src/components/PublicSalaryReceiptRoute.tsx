import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Employee, IntegrationConfig, SalaryPayment } from '../types';
import {
  DecodedReceiptData,
  buildDigitalSalaryReceiptPayload,
  buildDigitalSalaryStatementPayload,
  decodeReceiptToken,
} from '../utils/salaryReceiptUtils';
import { computeEmployeeSalarySummary } from '../utils/salaryUtils';
import {
  fetchPublicSalaryReceiptData,
  fetchPublicSalaryStatementData,
} from '../services/salary';
import { SalaryReceiptPage } from './SalaryReceiptPage';

interface PublicSalaryReceiptRouteProps {
  parsedReceipt: { kind: 'payment' | 'statement'; targetId: string; salaryMonth?: string } | null;
  search: string;
  receiptUrl: string;
  companyName: string;
  integrationConfig: IntegrationConfig;
  salaryPayments: SalaryPayment[];
  employees: Employee[];
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

export const PublicSalaryReceiptRoute: React.FC<PublicSalaryReceiptRouteProps> = ({
  parsedReceipt,
  search,
  receiptUrl,
  companyName,
  integrationConfig,
  salaryPayments,
  employees,
  onNotify,
}) => {
  const params = new URLSearchParams(search);
  const tokenParam = params.get('d');
  const monthParam = parsedReceipt?.salaryMonth || params.get('month') || '';

  // Fast synchronous resolution: legacy ?d= token or in-memory workspace state
  const resolveSync = (): DecodedReceiptData | null => {
    const decoded = decodeReceiptToken(tokenParam);
    if (decoded) return decoded;
    if (!parsedReceipt) return null;

    if (parsedReceipt.kind === 'payment') {
      const matchedPay = salaryPayments.find((p) => p.id === parsedReceipt.targetId);
      const matchedEmp = matchedPay
        ? employees.find((e) => e.id === matchedPay.employeeId)
        : null;
      if (matchedPay && matchedEmp) {
        const summary = computeEmployeeSalarySummary(
          matchedEmp,
          salaryPayments,
          matchedPay.salaryMonth
        );
        return buildDigitalSalaryReceiptPayload(matchedPay, summary, companyName);
      }
    } else if (parsedReceipt.kind === 'statement' && /^\d{4}-\d{2}$/.test(monthParam)) {
      const matchedEmp = employees.find((e) => e.id === parsedReceipt.targetId);
      if (matchedEmp) {
        const summary = computeEmployeeSalarySummary(matchedEmp, salaryPayments, monthParam);
        return buildDigitalSalaryStatementPayload(summary, companyName);
      }
    }

    return null;
  };

  const syncData = resolveSync();
  const [asyncData, setAsyncData] = useState<DecodedReceiptData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!syncData && Boolean(parsedReceipt));

  useEffect(() => {
    if (syncData || !parsedReceipt) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    const load = async () => {
      try {
        let fetched: DecodedReceiptData | null = null;
        if (parsedReceipt.kind === 'payment') {
          fetched = await fetchPublicSalaryReceiptData(
            parsedReceipt.targetId,
            integrationConfig,
            companyName
          );
        } else if (
          parsedReceipt.kind === 'statement' &&
          /^\d{4}-\d{2}$/.test(monthParam)
        ) {
          fetched = await fetchPublicSalaryStatementData(
            parsedReceipt.targetId,
            monthParam,
            integrationConfig,
            companyName
          );
        }
        if (!cancelled) {
          setAsyncData(fetched);
        }
      } catch {
        if (!cancelled) {
          setAsyncData(null);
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
    Boolean(syncData),
    parsedReceipt?.kind,
    parsedReceipt?.targetId,
    monthParam,
    companyName,
    integrationConfig.supabaseUrl,
    integrationConfig.supabaseAnonKey,
  ]);

  if (isLoading && !syncData) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-6 py-5 flex items-center gap-3 text-sm font-medium text-slate-700">
          <Loader2 className="w-5 h-5 animate-spin text-[#E2136E]" />
          <span>ডিজিটাল রসিদ লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  return (
    <SalaryReceiptPage
      data={syncData || asyncData}
      receiptUrl={receiptUrl}
      onNotify={onNotify}
    />
  );
};
