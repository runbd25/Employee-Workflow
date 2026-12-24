import { Employee } from '../types';
import { DEFAULT_PUBLIC_PORTAL_ORIGIN, normalizePublicPortalOrigin } from '../services/auth';

export const DEFAULT_OFFER_COMPANY_NAME_BN = 'গ্লোবাল রানবিডি লিমিটেড';
export const DEFAULT_OFFER_SHORT_NAME_BN = 'রানবিডি';
export const DEFAULT_OFFER_OFFICE_ADDRESS_BN = 'নিকুঞ্জ-২, ঢাকায় অবস্থিত';
export const DEFAULT_OFFER_SIGNATORY_NAME_BN = 'শাকিলুজ্জামান';
export const DEFAULT_OFFER_SIGNATORY_TITLE_BN = 'ব্যবস্থাপনা পরিচালক, গ্লোবাল রানবিডি';

export const OFFER_LETTERS_STORAGE_KEY = 'workforce_offer_letters_v1';

export interface OfferLetterData {
  employeeId: string;
  serialNo: string;
  issueDate: string; // YYYY-MM-DD
  joiningDate: string; // YYYY-MM-DD
  employeeName: string;
  employeeAddress: string;
  employeePhone?: string;
  department: string;
  roleTitleBn: string;
  responsibilitiesBn: string;
  initialSalary: number;
  confirmedSalary?: number;
  signatoryNameBn: string;
  signatoryTitleBn: string;
}

export interface OfferLetterCustomOverrides {
  serialNo?: string;
  issueDate?: string;
  joiningDate?: string;
  employeeAddress?: string;
  roleTitleBn?: string;
  responsibilitiesBn?: string;
  initialSalary?: number;
  confirmedSalary?: number;
  signatoryNameBn?: string;
  signatoryTitleBn?: string;
}

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

const BANGLA_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

export function formatBanglaCurrency(amount: number): string {
  const safe = Number.isFinite(amount) && amount >= 0 ? Math.round(amount) : 0;
  // Standard South-Asian/EN grouping matching the PDF (e.g., 13,000 -> ১৩,০০০)
  const formatted = safe.toLocaleString('en-US');
  return toBanglaDigits(formatted);
}

export function formatBanglaDate(isoDate?: string): string {
  const trimmed = (isoDate || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed ? toBanglaDigits(trimmed) : '';
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = BANGLA_MONTHS[monthIdx];
  if (!monthName || day < 1 || day > 31) return toBanglaDigits(trimmed);
  return `${toBanglaDigits(day)} ${monthName} ${toBanglaDigits(year)}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface DepartmentOfferProfile {
  keywords: string[];
  defaultRoleBn: string;
  responsibilitiesBn: string;
}

const DEPARTMENT_OFFER_PROFILES: DepartmentOfferProfile[] = [
  {
    keywords: ['manager', 'management', 'lead', 'head', 'ম্যানেজার'],
    defaultRoleBn: 'ম্যানেজার',
    responsibilitiesBn:
      'টিম ব্যবস্থাপনা, রিপোর্টিং, কর্মদক্ষতা মূল্যায়ন, অনুমোদন এবং অন্যান্য বিষয় পরিচালনা।',
  },
  {
    keywords: ['marketing', 'digital marketing', 'brand', 'seo', 'social media', 'মার্কেটিং'],
    defaultRoleBn: 'মার্কেটিং এক্সিকিউটিভ',
    responsibilitiesBn:
      'মার্কেটিং ক্যাম্পেইন পরিচালনা, ব্র্যান্ড প্রচারণা, সোশ্যাল মিডিয়া ও লিড ব্যবস্থাপনা এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['sales', 'business development', 'bd', 'সেলস'],
    defaultRoleBn: 'সেলস এক্সিকিউটিভ',
    responsibilitiesBn:
      'বিক্রয় কার্যক্রম পরিচালনা, ক্লায়েন্ট যোগাযোগ ও ফলো-আপ, লক্ষ্যমাত্রা অর্জন এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['data collect', 'data entry', 'data', 'research', 'ডেটা'],
    defaultRoleBn: 'ডেটা কালেকশন অফিসার',
    responsibilitiesBn:
      'তথ্য সংগ্রহ, যাচাইকরণ, নির্ভুল ডেটা এন্ট্রি, নথি সংরক্ষণ এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['engineering', 'software', 'developer', 'web', 'tech', 'it', 'qa', 'ইঞ্জিনিয়ার'],
    defaultRoleBn: 'সফটওয়্যার ইঞ্জিনিয়ার',
    responsibilitiesBn:
      'সফটওয়্যার ও ওয়েব সিস্টেম উন্নয়ন, বাগ ফিক্সিং, কারিগরি সহায়তা এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['hr', 'human resource', 'admin', 'administration', 'এইচআর'],
    defaultRoleBn: 'এইচআর ও অ্যাডমিন অফিসার',
    responsibilitiesBn:
      'কর্মী ব্যবস্থাপনা, নিয়োগ সমন্বয়, উপস্থিতি ও অফিসিয়াল নথি পরিচালনা এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['operations', 'operation', 'ops', 'coordinator', 'অপারেশন'],
    defaultRoleBn: 'অপারেশনস এক্সিকিউটিভ',
    responsibilitiesBn:
      'দৈনন্দিন অপারেশন পরিচালনা, টিম সমন্বয়, কাজের অগ্রগতি পর্যবেক্ষণ এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['support', 'customer', 'service', 'call center', 'সাপোর্ট'],
    defaultRoleBn: 'কাস্টমার সাপোর্ট এক্সিকিউটিভ',
    responsibilitiesBn:
      'গ্রাহক সেবা প্রদান, অনুসন্ধান ও সমস্যা সমাধান, ক্লায়েন্ট ফলো-আপ এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['account', 'finance', 'billing', 'audit', 'হিসাব'],
    defaultRoleBn: 'অ্যাকাউন্টস অফিসার',
    responsibilitiesBn:
      'দৈনন্দিন হিসাবরক্ষণ, পেমেন্ট ও ভাউচার সমন্বয়, আর্থিক নথি সংরক্ষণ এবং নিয়মিত রিপোর্টিং।',
  },
  {
    keywords: ['design', 'graphic', 'ui', 'ux', 'video', 'content', 'creative', 'ডিজাইন'],
    defaultRoleBn: 'ডিজাইনার',
    responsibilitiesBn:
      'ভিজ্যুয়াল ও ডিজাইন কনটেন্ট তৈরি, ব্র্যান্ড মানদণ্ড বজায় রাখা, টিমের সাথে সমন্বয় এবং নিয়মিত রিপোর্টিং।',
  },
];

export function getDepartmentOfferProfile(
  department?: string,
  role?: string
): { roleTitleBn: string; responsibilitiesBn: string } {
  const combined = `${role || ''} ${department || ''}`.toLowerCase();
  const roleLower = (role || '').toLowerCase();

  // Prioritize explicit role match first (e.g. "Manager" in any department)
  const roleMatch = DEPARTMENT_OFFER_PROFILES.find((p) =>
    p.keywords.some((kw) => roleLower.includes(kw))
  );
  const deptMatch =
    roleMatch ||
    DEPARTMENT_OFFER_PROFILES.find((p) =>
      p.keywords.some((kw) => combined.includes(kw))
    );

  if (deptMatch) {
    const cleanRole = (role || '').trim();
    const hasBanglaChars = /[\u0980-\u09FF]/.test(cleanRole);
    const roleTitleBn = hasBanglaChars
      ? cleanRole
      : roleMatch
        ? deptMatch.defaultRoleBn
        : cleanRole || deptMatch.defaultRoleBn;

    return {
      roleTitleBn,
      responsibilitiesBn: deptMatch.responsibilitiesBn,
    };
  }

  const fallbackRole = (role || '').trim() || (department || '').trim() || 'কর্মী';
  const deptLabel = (department || '').trim();
  return {
    roleTitleBn: fallbackRole,
    responsibilitiesBn: deptLabel
      ? `${deptLabel} বিভাগের দৈনন্দিন কার্যক্রম পরিচালনা, টিম সমন্বয়, নির্ধারিত লক্ষ্যমাত্রা অর্জন এবং নিয়মিত রিপোর্টিং।`
      : 'দৈনন্দিন কার্যক্রম পরিচালনা, টিম সমন্বয়, নির্ধারিত দায়িত্ব পালন এবং নিয়মিত রিপোর্টিং।',
  };
}

export function buildDefaultOfferSerial(employeeId: string, joiningDate?: string): string {
  const cleanId = (employeeId || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const tail = cleanId.slice(-4) || '0001';
  const yearPart =
    joiningDate && /^\d{4}-/.test(joiningDate) ? joiningDate.slice(2, 4) : String(new Date().getFullYear()).slice(2, 4);
  return `${yearPart}-${tail}`;
}

export function buildDefaultOfferLetter(
  employee: Pick<Employee, 'id' | 'name' | 'role' | 'department' | 'hiredDate' | 'salary' | 'address'> & {
    phone?: string;
  },
  overrides?: OfferLetterCustomOverrides | null
): OfferLetterData {
  const profile = getDepartmentOfferProfile(employee.department, employee.role);
  const today = getTodayIsoDate();
  const baseJoining = (employee.hiredDate || '').trim() || today;
  const baseSalary = Number.isFinite(Number(employee.salary)) && Number(employee.salary) > 0
    ? Math.round(Number(employee.salary))
    : 0;

  const initialSalary =
    typeof overrides?.initialSalary === 'number' && Number.isFinite(overrides.initialSalary) && overrides.initialSalary >= 0
      ? Math.round(overrides.initialSalary)
      : baseSalary;

  const confirmedSalary =
    typeof overrides?.confirmedSalary === 'number' &&
    Number.isFinite(overrides.confirmedSalary) &&
    overrides.confirmedSalary > 0
      ? Math.round(overrides.confirmedSalary)
      : undefined;

  return {
    employeeId: employee.id,
    serialNo: (overrides?.serialNo || '').trim() || buildDefaultOfferSerial(employee.id, baseJoining),
    issueDate: (overrides?.issueDate || '').trim() || today,
    joiningDate: (overrides?.joiningDate || '').trim() || baseJoining,
    employeeName: (employee.name || '').trim() || 'কর্মী',
    employeeAddress: (overrides?.employeeAddress ?? employee.address ?? '').trim(),
    employeePhone: (employee.phone || '').trim() || undefined,
    department: (employee.department || '').trim(),
    roleTitleBn: (overrides?.roleTitleBn || '').trim() || profile.roleTitleBn,
    responsibilitiesBn: (overrides?.responsibilitiesBn || '').trim() || profile.responsibilitiesBn,
    initialSalary,
    ...(confirmedSalary ? { confirmedSalary } : {}),
    signatoryNameBn:
      (overrides?.signatoryNameBn || '').trim() || DEFAULT_OFFER_SIGNATORY_NAME_BN,
    signatoryTitleBn:
      (overrides?.signatoryTitleBn || '').trim() || DEFAULT_OFFER_SIGNATORY_TITLE_BN,
  };
}

/**
 * Parses compact optional URL query params so customized offer letter terms
 * (serial number, confirmed salary, dates, department role/responsibilities)
 * work across devices without making the WhatsApp URL bloated or requiring a DB migration.
 */
export function parseOfferOverridesFromSearch(search: string): OfferLetterCustomOverrides {
  const params = new URLSearchParams(search || '');
  const overrides: OfferLetterCustomOverrides = {};

  const sn = params.get('sn')?.trim();
  if (sn) overrides.serialNo = sn;

  const dt = params.get('dt')?.trim();
  if (dt && /^\d{4}-\d{2}-\d{2}$/.test(dt)) overrides.issueDate = dt;

  const jd = params.get('jd')?.trim();
  if (jd && /^\d{4}-\d{2}-\d{2}$/.test(jd)) overrides.joiningDate = jd;

  const isVal = params.get('is');
  if (isVal !== null && isVal.trim() !== '') {
    const parsed = Number(isVal);
    if (Number.isFinite(parsed) && parsed >= 0) overrides.initialSalary = Math.round(parsed);
  }

  const csVal = params.get('cs');
  if (csVal !== null && csVal.trim() !== '') {
    const parsed = Number(csVal);
    if (Number.isFinite(parsed) && parsed > 0) overrides.confirmedSalary = Math.round(parsed);
  }

  const ad = params.get('ad')?.trim();
  if (ad) overrides.employeeAddress = ad;

  const rl = params.get('rl')?.trim();
  if (rl) overrides.roleTitleBn = rl;

  const rp = params.get('rp')?.trim();
  if (rp) overrides.responsibilitiesBn = rp;

  const sg = params.get('sg')?.trim();
  if (sg) overrides.signatoryNameBn = sg;

  const st = params.get('st')?.trim();
  if (st) overrides.signatoryTitleBn = st;

  return overrides;
}

export function buildShortOfferLetterUrl(
  employee: Pick<Employee, 'id' | 'role' | 'department' | 'hiredDate' | 'salary' | 'address'>,
  offer: OfferLetterData,
  publicPortalUrl?: string
): string {
  const origin = normalizePublicPortalOrigin(publicPortalUrl || DEFAULT_PUBLIC_PORTAL_ORIGIN);
  const path = `/o/${encodeURIComponent(employee.id.trim())}`;
  const defaults = buildDefaultOfferLetter({
    ...employee,
    name: '',
  });

  const params = new URLSearchParams();
  if (offer.serialNo && offer.serialNo !== defaults.serialNo) {
    params.set('sn', offer.serialNo);
  }
  if (offer.issueDate && offer.issueDate !== defaults.issueDate) {
    params.set('dt', offer.issueDate);
  }
  if (offer.joiningDate && offer.joiningDate !== defaults.joiningDate) {
    params.set('jd', offer.joiningDate);
  }
  if (offer.initialSalary !== defaults.initialSalary) {
    params.set('is', String(Math.round(offer.initialSalary)));
  }
  if (offer.confirmedSalary && offer.confirmedSalary > 0) {
    params.set('cs', String(Math.round(offer.confirmedSalary)));
  }
  if (offer.employeeAddress.trim() && offer.employeeAddress.trim() !== (employee.address || '').trim()) {
    params.set('ad', offer.employeeAddress.trim());
  }
  if (offer.roleTitleBn.trim() && offer.roleTitleBn.trim() !== defaults.roleTitleBn.trim()) {
    params.set('rl', offer.roleTitleBn.trim());
  }
  if (
    offer.responsibilitiesBn.trim() &&
    offer.responsibilitiesBn.trim() !== defaults.responsibilitiesBn.trim()
  ) {
    params.set('rp', offer.responsibilitiesBn.trim());
  }
  if (offer.signatoryNameBn.trim() && offer.signatoryNameBn.trim() !== DEFAULT_OFFER_SIGNATORY_NAME_BN) {
    params.set('sg', offer.signatoryNameBn.trim());
  }
  if (offer.signatoryTitleBn.trim() && offer.signatoryTitleBn.trim() !== DEFAULT_OFFER_SIGNATORY_TITLE_BN) {
    params.set('st', offer.signatoryTitleBn.trim());
  }

  const qs = params.toString();
  return qs ? `${origin}${path}?${qs}` : `${origin}${path}`;
}

export function formatOfferLetterWhatsAppMessage(
  offer: OfferLetterData,
  offerUrl: string
): string {
  const lines = [
    `প্রিয় ${offer.employeeName},`,
    '',
    `${DEFAULT_OFFER_COMPANY_NAME_BN}-এ ${offer.roleTitleBn} পদে আপনাকে চাকরির প্রস্তাব (Joining / Offer Letter) পাঠানো হলো।`,
    `যোগদানের তারিখ: ${formatBanglaDate(offer.joiningDate)}`,
    `মাসিক প্রারম্ভিক বেতন: ${formatBanglaCurrency(offer.initialSalary)} টাকা`,
    ...(offer.confirmedSalary && offer.confirmedSalary > 0
      ? [`প্রবেশন শেষে স্থায়ী বেতন: ${formatBanglaCurrency(offer.confirmedSalary)} টাকা`]
      : []),
    '',
    'আপনার অফার লেটারটি দেখতে ও প্রিন্ট করতে নিচের লিঙ্কে ক্লিক করুন:',
    offerUrl,
    '',
    'ধন্যবাদান্তে,',
    `${offer.signatoryNameBn}`,
    `${offer.signatoryTitleBn}`,
  ];
  return lines.join('\n');
}

export function normalizeBangladeshWhatsAppNumber(rawPhone?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length >= 13) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

export function buildOfferLetterWhatsAppUrl(
  rawPhone: string | undefined,
  offer: OfferLetterData,
  offerUrl: string
): string {
  const phone = normalizeBangladeshWhatsAppNumber(rawPhone);
  const text = encodeURIComponent(formatOfferLetterWhatsAppMessage(offer, offerUrl));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function readSavedOfferOverrides(employeeId: string): OfferLetterCustomOverrides | null {
  try {
    if (typeof localStorage === 'undefined' || !employeeId) return null;
    const raw = localStorage.getItem(OFFER_LETTERS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, OfferLetterCustomOverrides>;
    return parsed && typeof parsed === 'object' ? (parsed[employeeId] ?? null) : null;
  } catch {
    return null;
  }
}

export function saveOfferOverrides(
  employeeId: string,
  overrides: OfferLetterCustomOverrides
): void {
  try {
    if (typeof localStorage === 'undefined' || !employeeId) return;
    const raw = localStorage.getItem(OFFER_LETTERS_STORAGE_KEY);
    const map: Record<string, OfferLetterCustomOverrides> =
      raw ? (JSON.parse(raw) as Record<string, OfferLetterCustomOverrides>) : {};
    map[employeeId] = overrides;
    localStorage.setItem(OFFER_LETTERS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors safely
  }
}
