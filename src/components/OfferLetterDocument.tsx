import React from 'react';
import {
  DEFAULT_OFFER_COMPANY_NAME_BN,
  DEFAULT_OFFER_OFFICE_ADDRESS_BN,
  OfferLetterData,
  formatBanglaCurrency,
  formatBanglaDate,
  toBanglaDigits,
} from '../utils/offerLetterUtils';

interface OfferLetterDocumentProps {
  offer: OfferLetterData;
  className?: string;
}

const RUNBD_LOGO_SRC = '/assets/aistudio/logo_24b51984.png';

export const OfferLetterDocument: React.FC<OfferLetterDocumentProps> = ({
  offer,
  className = '',
}) => {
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

  return (
    <article
      className={`offer-letter-print-sheet font-bengali bg-white text-slate-950 w-full max-w-[794px] mx-auto shadow-sm border border-slate-200/90 px-6 py-7 sm:px-14 sm:py-11 print:px-0 print:py-0 print:max-w-none print:border-0 print:shadow-none text-[13px] sm:text-[13.5px] print:text-[12.5px] leading-[1.6] print:leading-[1.54] ${className}`}
    >
      {/* Top-left brand logo matching reference PDF */}
      <div className="mb-3 print:mb-2.5">
        <img
          src={RUNBD_LOGO_SRC}
          alt="Global RunBD Limited"
          className="h-12 sm:h-14 print:h-[52px] w-auto object-contain select-none"
        />
      </div>

      {/* Serial & Date */}
      <div className="space-y-1.5 mb-5 print:mb-4 text-[13px] sm:text-[13.5px] print:text-[12.5px]">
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

      {/* Recipient Block */}
      <div className="space-y-0.5 mb-4 print:mb-3.5">
        <p>প্রাপক: {displayName}</p>
        <p className="whitespace-pre-line">{displayAddress}</p>
      </div>

      {/* Subject Line (Bold + Underlined exactly like PDF) */}
      <p className="font-bold underline underline-offset-4 decoration-[1.2px] mb-4 print:mb-3.5 text-[13.5px] sm:text-[14px] print:text-[13px]">
        বিষয়: {DEFAULT_OFFER_COMPANY_NAME_BN}-এ {displayRole} পদে চাকরির প্রস্তাব
      </p>

      {/* Salutation */}
      <p className="mb-3 print:mb-2.5">প্রিয় {displayName},</p>

      {/* Opening Paragraph */}
      <p className="mb-3.5 print:mb-3 text-left sm:text-justify print:text-justify">
        আনন্দের সাথে জানাচ্ছি যে, আমরা আপনাকে {DEFAULT_OFFER_OFFICE_ADDRESS_BN}{' '}
        <strong className="font-bold">{DEFAULT_OFFER_COMPANY_NAME_BN}</strong> অফিসে{' '}
        <strong className="font-bold">{displayRole}</strong> পদে নিয়োগের প্রস্তাব দিচ্ছি। আপনার
        যোগদানের তারিখ হবে <strong className="font-bold">{displayJoiningDate}</strong>। আপনাকে
        রানবিডি-র নিচের শর্তাবলিসহ অন্যান্য প্রযোজ্য শর্ত মেনে চলতে হবে:
      </p>

      {/* 9 Numbered Terms — Exact replica of Offer_Letter_Bangla (1) (1).pdf */}
      <ol className="list-decimal pl-8 sm:pl-9 print:pl-8 space-y-1.5 print:space-y-1 text-left sm:text-justify print:text-justify mb-6 print:mb-5">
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

      {/* Closing Statement */}
      <div className="space-y-1.5 print:space-y-1 mb-10 print:mb-10">
        <p className="font-bold">{DEFAULT_OFFER_COMPANY_NAME_BN} পরিবারে আপনাকে স্বাগতম।</p>
        <p className="font-bold">ধন্যবাদান্তে,</p>
      </div>

      {/* 2-Column Signature Block matching reference PDF */}
      <div className="grid grid-cols-2 gap-8 sm:gap-14 print:gap-14 items-end pt-2">
        {/* Left: Managing Director */}
        <div className="min-w-0">
          <div className="border-t-[1.5px] border-slate-950 w-full max-w-[230px] pt-2">
            <p className="font-bold text-[13.5px] sm:text-[14px] print:text-[13px] leading-snug">
              {offer.signatoryNameBn}
            </p>
            <p className="font-bold text-[12.5px] sm:text-[13px] print:text-[12px] leading-snug">
              {offer.signatoryTitleBn}
            </p>
          </div>
        </div>

        {/* Right: Employee Acceptance */}
        <div className="min-w-0">
          <p className="font-bold text-[13.5px] sm:text-[14px] print:text-[13px] mb-10 print:mb-9">
            গ্রহণ করলাম:
          </p>
          <div className="border-t-[1.5px] border-slate-950 w-full max-w-[230px] pt-2">
            <p className="font-bold text-[13px] sm:text-[13.5px] print:text-[12.5px] leading-snug">
              {displayName}
            </p>
            <p className="font-bold text-[12px] sm:text-[12.5px] print:text-[11.5px] leading-snug whitespace-pre-line break-words">
              {displayAddress}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
};
