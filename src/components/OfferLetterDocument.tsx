import React from 'react';
import {
  DEFAULT_OFFER_COMPANY_NAME_BN,
  DEFAULT_OFFER_OFFICE_ADDRESS_BN,
  OfferLetterData,
  formatBanglaCurrency,
  formatBanglaDate,
  toBanglaDigits,
} from '../utils/offerLetterUtils';

export interface OfferCompanyRecordMeta {
  employeeId: string;
  phone?: string;
  email?: string;
  nid?: string;
  fatherName?: string;
  motherName?: string;
  department?: string;
  status?: string;
}

interface OfferLetterDocumentProps {
  offer: OfferLetterData;
  copyType?: 'employee' | 'company';
  companyRecord?: OfferCompanyRecordMeta;
  pageBreakAfter?: boolean;
  className?: string;
}

const RUNBD_LOGO_SRC = '/assets/aistudio/logo_24b51984.png';

function renderCustomClauseContent(text: string) {
  const colonIdx = text.indexOf(':');
  // Bold short clause labels such as "ন্যূনতম চাকরিকাল:" just like the reference PDF
  if (colonIdx > 0 && colonIdx <= 32) {
    const label = text.slice(0, colonIdx + 1);
    const rest = text.slice(colonIdx + 1);
    return (
      <>
        <strong className="font-bold">{label}</strong>
        {rest}
      </>
    );
  }
  return text;
}

export const OfferLetterDocument: React.FC<OfferLetterDocumentProps> = ({
  offer,
  copyType = 'employee',
  companyRecord,
  pageBreakAfter = false,
  className = '',
}) => {
  const isCompanyCopy = copyType === 'company';
  const displaySerial = offer.serialNo.trim()
    ? toBanglaDigits(offer.serialNo.trim())
    : '';
  const displayIssueDate = formatBanglaDate(offer.issueDate);
  const displayJoiningDate = formatBanglaDate(offer.joiningDate) || '____________';
  const displayName = offer.employeeName.trim() || '[কর্মীর নাম]';
  const displayAddress = offer.employeeAddress.trim() || '[কর্মীর ঠিকানা]';
  const displayRole = offer.roleTitleBn.trim() || 'কর্মী';
  const displayResponsibilities = offer.responsibilitiesBn.trim();
  const displayInitialSalary = formatBanglaCurrency(offer.initialSalary);
  const hasConfirmedSalary =
    typeof offer.confirmedSalary === 'number' && offer.confirmedSalary > 0;
  const displayConfirmedSalary = hasConfirmedSalary
    ? formatBanglaCurrency(offer.confirmedSalary!)
    : '';

  const hasCustomTerms = Array.isArray(offer.customTerms) && offer.customTerms.length > 0;

  // Slightly tighten vertical spacing on the Company Copy so the extra proof box + thumbprint/witness section ALWAYS fits on 1 single A4 page
  const compact = isCompanyCopy || (hasCustomTerms && offer.customTerms!.length > 9);

  return (
    <article
      data-copy-type={copyType}
      className={`offer-letter-print-sheet ${pageBreakAfter ? 'offer-copy-break' : ''} font-bengali bg-white text-slate-950 w-full max-w-[794px] mx-auto shadow-sm border border-slate-200/90 px-6 py-6 sm:px-14 sm:py-10 print:px-0 print:py-0 print:max-w-none print:border-0 print:shadow-none ${
        compact
          ? 'text-[12.2px] sm:text-[12.6px] print:text-[11.6px] leading-[1.5] print:leading-[1.45]'
          : 'text-[13px] sm:text-[13.5px] print:text-[12.3px] leading-[1.6] print:leading-[1.52]'
      } ${className}`}
    >
      {/* Top bar: brand logo + subtle Copy Label */}
      <div className={`flex items-start justify-between gap-4 ${compact ? 'mb-2 print:mb-1.5' : 'mb-3 print:mb-2.5'}`}>
        <img
          src={RUNBD_LOGO_SRC}
          alt="Global RunBD Limited"
          className={`${compact ? 'h-10 sm:h-12 print:h-[44px]' : 'h-12 sm:h-14 print:h-[52px]'} w-auto object-contain select-none`}
        />

        <div className="text-right shrink-0 pt-1">
          <span
            className={`inline-block text-[10.5px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded border tracking-wide ${
              isCompanyCopy
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-300'
            }`}
          >
            {isCompanyCopy ? 'অফিস সংরক্ষণ কপি' : 'কর্মী কপি'}
          </span>
          <p className="text-[9.5px] text-slate-500 mt-0.5 font-sans">
            {isCompanyCopy ? 'Company Proof / Record Copy' : 'Employee Copy'}
          </p>
        </div>
      </div>

      {/* Serial & Date */}
      <div className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-1 ${compact ? 'mb-2.5 print:mb-2' : 'mb-4 print:mb-3.5'}`}>
        <div className="space-y-1">
          <p className="flex flex-wrap items-baseline gap-1.5">
            <span>ক্রমিক নং -</span>
            {displaySerial ? (
              <span className="font-semibold border-b border-slate-900/80 min-w-[72px] inline-block px-1 leading-tight pb-0.5">
                {displaySerial}
              </span>
            ) : (
              <span className="border-b border-slate-900/80 min-w-[64px] inline-block leading-tight pb-0.5">
                &nbsp;
              </span>
            )}
          </p>
          <p className="flex flex-wrap items-baseline gap-1.5">
            <strong className="font-bold">তারিখ:</strong>
            {displayIssueDate ? (
              <span className="font-medium border-b border-slate-900/80 min-w-[110px] inline-block px-1 leading-tight pb-0.5">
                {displayIssueDate}
              </span>
            ) : (
              <span className="border-b border-slate-900/80 min-w-[96px] inline-block leading-tight pb-0.5">
                &nbsp;
              </span>
            )}
          </p>
        </div>

        {isCompanyCopy && companyRecord?.employeeId && (
          <div className="text-right text-[10.5px] print:text-[10px] text-slate-600 leading-tight font-mono">
            <p className="font-semibold text-slate-900">ID: {companyRecord.employeeId}</p>
            <p className="font-bengali">{companyRecord.department || offer.department}</p>
          </div>
        )}
      </div>

      {/* Recipient Block */}
      <div className={`space-y-0.5 ${compact ? 'mb-2.5 print:mb-2' : 'mb-4 print:mb-3'}`}>
        <p>প্রাপক: {displayName}</p>
        <p className="whitespace-pre-line">{displayAddress}</p>
      </div>

      {/* Company Proof Record Box — ONLY on Company Record Copy */}
      {isCompanyCopy && companyRecord && (
        <div className="mb-3 print:mb-2.5 rounded-md border border-slate-300 bg-slate-50/70 print:bg-white px-3 py-2 text-[11px] print:text-[10.2px] leading-snug">
          <p className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-1.5">
            কর্মীর পরিচয় ও সংরক্ষণ তথ্য (Official Employee Verification Record)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 print:grid-cols-3 gap-x-4 gap-y-1">
            <div>
              <span className="text-slate-500">কর্মী আইডি: </span>
              <span className="font-semibold font-mono text-slate-900">
                {companyRecord.employeeId}
              </span>
            </div>
            <div>
              <span className="text-slate-500">মোবাইল: </span>
              <span className="font-semibold font-mono text-slate-900">
                {companyRecord.phone || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">এনআইডি (NID): </span>
              <span className="font-semibold font-mono text-slate-900">
                {companyRecord.nid || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">পিতার নাম: </span>
              <span className="font-semibold text-slate-900">
                {companyRecord.fatherName || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">মাতার নাম: </span>
              <span className="font-semibold text-slate-900">
                {companyRecord.motherName || '—'}
              </span>
            </div>
            <div className="truncate">
              <span className="text-slate-500">ইমেইল: </span>
              <span className="font-semibold font-mono text-slate-900 text-[10px]">
                {companyRecord.email || '—'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Subject Line (Bold + Underlined exactly like PDF) */}
      <p
        className={`font-bold underline underline-offset-4 decoration-[1.2px] ${
          compact
            ? 'mb-2.5 print:mb-2 text-[12.8px] sm:text-[13.2px] print:text-[12px]'
            : 'mb-3.5 print:mb-3 text-[13.5px] sm:text-[14px] print:text-[13px]'
        }`}
      >
        বিষয়: {DEFAULT_OFFER_COMPANY_NAME_BN}-এ {displayRole} পদে চাকরির প্রস্তাব
      </p>

      {/* Salutation */}
      <p className={compact ? 'mb-2 print:mb-1.5' : 'mb-3 print:mb-2.5'}>
        প্রিয় {displayName},
      </p>

      {/* Opening Paragraph */}
      <p
        className={`text-left sm:text-justify print:text-justify ${
          compact ? 'mb-2.5 print:mb-2' : 'mb-3.5 print:mb-3'
        }`}
      >
        আনন্দের সাথে জানাচ্ছি যে, আমরা আপনাকে {DEFAULT_OFFER_OFFICE_ADDRESS_BN}{' '}
        <strong className="font-bold">{DEFAULT_OFFER_COMPANY_NAME_BN}</strong> অফিসে{' '}
        <strong className="font-bold">{displayRole}</strong> পদে নিয়োগের প্রস্তাব দিচ্ছি। আপনার
        যোগদানের তারিখ হবে <strong className="font-bold">{displayJoiningDate}</strong>। আপনাকে
        রানবিডি-র নিচের শর্তাবলিসহ অন্যান্য প্রযোজ্য শর্ত মেনে চলতে হবে:
      </p>

      {/* Numbered Terms — Custom edited clauses OR exact replica of Offer_Letter_Bangla (1) (1).pdf */}
      {hasCustomTerms ? (
        <ol
          className={`list-decimal pl-8 sm:pl-9 print:pl-8 text-left sm:text-justify print:text-justify ${
            compact ? 'space-y-1 print:space-y-0.5 mb-4 print:mb-3' : 'space-y-1.5 print:space-y-1 mb-6 print:mb-5'
          }`}
        >
          {offer.customTerms!.map((term, idx) => (
            <li key={idx} className="pl-1 whitespace-pre-line">
              {renderCustomClauseContent(term)}
            </li>
          ))}
        </ol>
      ) : (
        <ol
          className={`list-decimal pl-8 sm:pl-9 print:pl-8 text-left sm:text-justify print:text-justify ${
            compact ? 'space-y-1 print:space-y-0.5 mb-4 print:mb-3' : 'space-y-1.5 print:space-y-1 mb-6 print:mb-5'
          }`}
        >
          <li className="pl-1">
            {displayRole} হিসেবে আপনি রানবিডি টিমের সাথে কাজ করবেন। আপনার প্রধান দায়িত্ব হবে{' '}
            {displayResponsibilities}
          </li>
          <li className="pl-1">
            আপনি রানবিডি টিমের সাথে ঘনিষ্ঠভাবে কাজ করবেন এবং আমার কাছে রিপোর্ট করবেন।
          </li>
          <li className="pl-1">
            কোম্পানির নীতি অনুযায়ী প্রথম ৩ মাস প্রবেশন কাল হিসেবে গণ্য হবে। ৩ মাস পর আপনার কাজ
            মূল্যায়ন করা হবে এবং সন্তোষজনক হলে চাকরি স্থায়ী করা হবে।
          </li>
          <li className="pl-1">
            আপনি প্রতি দুই সপ্তাহে একটি <strong className="font-bold">শুক্রবার ছুটি</strong> পাবেন।
            চাকরি স্থায়ী হলে বছরে ২ সপ্তাহের অবকাশ ছুটি পাবেন।
          </li>
          <li className="pl-1">
            {hasConfirmedSalary ? (
              <>
                আপনার প্রারম্ভিক বেতন হবে মাসিক{' '}
                <strong className="font-bold">{displayInitialSalary} টাকা।</strong> প্রবেশন শেষে
                চাকরি স্থায়ী হলে মাসিক {displayConfirmedSalary} টাকা হবে।
              </>
            ) : (
              <>
                আপনার মাসিক বেতন হবে{' '}
                <strong className="font-bold">{displayInitialSalary} টাকা।</strong>
              </>
            )}
          </li>
          <li className="pl-1">
            কোম্পানির নীতি অনুযায়ী আপনি ব্যবসায়িক গোপন তথ্য, সফটওয়্যার প্রোগ্রাম বা সম্পদ অন্য
            কারও কাছে প্রকাশ করবেন না।
          </li>
          <li className="pl-1">আপনাকে প্রতিদিন রিপোর্ট জমা দিতে হবে।</li>
          <li className="pl-1">
            <strong className="font-bold">ন্যূনতম চাকরিকাল:</strong> আপনি যোগদানের তারিখ থেকে
            কমপক্ষে ৬ মাস কোম্পানিতে চাকরি করতে সম্মত হচ্ছেন। ৩ মাসের প্রবেশন কাল এই ৬ মাসের
            অন্তর্ভুক্ত। ৬ মাস পূর্ণ হওয়ার পর নিচের নোটিশ দিয়ে আপনি পদত্যাগ করতে পারবেন।
          </li>
          <li className="pl-1">
            পদত্যাগ করতে চাইলে ৩০ দিন আগে নোটিশ দিতে হবে। অনিবার্য কারণে ৬ মাসের আগে চাকরি ছাড়তে
            হলে কর্তৃপক্ষের সাথে আলোচনা করবেন এবং প্রযোজ্য আইন অনুযায়ী নোটিশ দেবেন।
          </li>
        </ol>
      )}

      {/* Company Copy Confirmation Statement */}
      {isCompanyCopy && (
        <p className="text-[11px] print:text-[10.4px] bg-slate-50 print:bg-white border-l-2 border-slate-900 pl-2.5 py-1 mb-4 print:mb-3 text-slate-800">
          <strong>অঙ্গীকারনামা:</strong> আমি উপরোক্ত সকল শর্তাবলি মনোযোগসহকারে পড়েছি, বুঝেছি এবং
          স্বেচ্ছায় সম্মত হয়ে স্বাক্ষর প্রদান করলাম। এই কপিটি প্রমাণ হিসেবে কোম্পানির রেকর্ডে সংরক্ষিত থাকবে।
        </p>
      )}

      {/* Closing Statement */}
      <div className={compact ? 'space-y-0.5 mb-6 print:mb-5' : 'space-y-1.5 print:space-y-1 mb-10 print:mb-9'}>
        <p className="font-bold">{DEFAULT_OFFER_COMPANY_NAME_BN} পরিবারে আপনাকে স্বাগতম।</p>
        <p className="font-bold">ধন্যবাদান্তে,</p>
      </div>

      {/* 2-Column Signature Block */}
      <div className="grid grid-cols-2 gap-8 sm:gap-12 print:gap-12 items-end">
        {/* Left: Managing Director */}
        <div className="min-w-0">
          <div className="border-t-[1.5px] border-slate-950 w-full max-w-[235px] pt-1.5">
            <p className="font-bold text-[12.8px] sm:text-[13.5px] print:text-[12.2px] leading-snug">
              {offer.signatoryNameBn}
            </p>
            <p className="font-bold text-[11.8px] sm:text-[12.5px] print:text-[11.3px] leading-snug">
              {offer.signatoryTitleBn}
            </p>
            {isCompanyCopy && (
              <p className="text-[10.5px] print:text-[10px] text-slate-600 mt-1.5">
                তারিখ ও অফিস সিল: ________________
              </p>
            )}
          </div>
        </div>

        {/* Right: Employee Acceptance */}
        <div className="min-w-0">
          <div className="flex items-end justify-between gap-3 mb-2">
            <p className="font-bold text-[12.5px] sm:text-[13.5px] print:text-[12.2px] pb-4 print:pb-3">
              {isCompanyCopy ? 'গ্রহণ করলাম ও সম্মত:' : 'গ্রহণ করলাম:'}
            </p>
            {isCompanyCopy && (
              <div className="w-[62px] h-[54px] border border-dashed border-slate-500 rounded-sm flex items-end justify-center pb-1 shrink-0">
                <span className="text-[8.5px] text-slate-500 leading-none">টিপসই / সিল</span>
              </div>
            )}
          </div>
          <div className="border-t-[1.5px] border-slate-950 w-full max-w-[250px] pt-1.5">
            <p className="font-bold text-[12.5px] sm:text-[13px] print:text-[12px] leading-snug">
              {displayName}
            </p>
            <p className="font-bold text-[11.5px] sm:text-[12px] print:text-[11px] leading-snug whitespace-pre-line break-words">
              {displayAddress}
            </p>
            {isCompanyCopy && (
              <p className="text-[10.5px] print:text-[10px] text-slate-600 mt-1">
                তারিখ: _____________________
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Witness / HR Verification Footer on Company Copy */}
      {isCompanyCopy && (
        <div className="mt-4 pt-2.5 border-t border-slate-200 grid grid-cols-2 gap-8 sm:gap-12 print:gap-12 text-[10.5px] print:text-[9.8px] text-slate-600">
          <div>
            সাক্ষী / এইচআর যাচাইকরণ: ________________________
          </div>
          <div className="text-right">
            নথি সংরক্ষণ নং: <span className="font-mono text-slate-900">{companyRecord?.employeeId || offer.employeeId}</span> · কপি ২/২
          </div>
        </div>
      )}
    </article>
  );
};
