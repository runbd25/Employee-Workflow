import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_OFFER_SIGNATORY_NAME_BN,
  DEFAULT_OFFER_SIGNATORY_TITLE_BN,
  buildDefaultOfferLetter,
  buildDefaultOfferSerial,
  buildOfferLetterWhatsAppUrl,
  buildShortOfferLetterUrl,
  formatBanglaCurrency,
  formatBanglaDate,
  formatOfferLetterWhatsAppMessage,
  getDepartmentOfferProfile,
  normalizeBangladeshWhatsAppNumber,
  parseOfferOverridesFromSearch,
  toBanglaDigits,
} from './offerLetterUtils.ts';

test('Bangla digit, currency, and date formatters match reference PDF formatting', () => {
  assert.equal(toBanglaDigits('2026-001'), '২০২৬-০০১');
  assert.equal(formatBanglaCurrency(13000), '১৩,০০০');
  assert.equal(formatBanglaCurrency(20000), '২০,০০০');
  assert.equal(formatBanglaCurrency(0), '০');
  assert.equal(formatBanglaDate('2026-12-23'), '২৩ ডিসেম্বর ২০২৬');
  assert.equal(formatBanglaDate('2027-01-05'), '৫ জানুয়ারি ২০২৭');
});

test('getDepartmentOfferProfile matches exact PDF wording for Manager and adapts per department', () => {
  const manager = getDepartmentOfferProfile('Management', 'Manager');
  assert.equal(manager.roleTitleBn, 'ম্যানেজার');
  assert.equal(
    manager.responsibilitiesBn,
    'টিম ব্যবস্থাপনা, রিপোর্টিং, কর্মদক্ষতা মূল্যায়ন, অনুমোদন এবং অন্যান্য বিষয় পরিচালনা।'
  );

  const dataCollect = getDepartmentOfferProfile('Data Collect', 'Data Collector');
  assert.match(dataCollect.responsibilitiesBn, /তথ্য সংগ্রহ/);

  const marketing = getDepartmentOfferProfile('Digital Marketing', 'Executive');
  assert.match(marketing.responsibilitiesBn, /মার্কেটিং ক্যাম্পেইন/);

  const sales = getDepartmentOfferProfile('Sales', 'Sales Executive');
  assert.match(sales.responsibilitiesBn, /বিক্রয় কার্যক্রম/);

  const custom = getDepartmentOfferProfile('Logistics', 'Dispatcher');
  assert.equal(custom.roleTitleBn, 'Dispatcher');
  assert.match(custom.responsibilitiesBn, /Logistics বিভাগের দৈনন্দিন কার্যক্রম পরিচালনা/);
});

test('buildDefaultOfferLetter applies exact RunBD signatory defaults and serial number', () => {
  const emp = {
    id: 'emp-123456',
    name: 'Rahim Uddin',
    role: 'Manager',
    department: 'Operations',
    hiredDate: '2026-12-01',
    salary: 13000,
    address: 'Uttara, Dhaka',
    phone: '01712345678',
  };

  assert.equal(buildDefaultOfferSerial(emp.id, emp.hiredDate), '26-3456');

  const offer = buildDefaultOfferLetter(emp, { confirmedSalary: 20000 });
  assert.equal(offer.employeeName, 'Rahim Uddin');
  assert.equal(offer.roleTitleBn, 'ম্যানেজার');
  assert.equal(offer.initialSalary, 13000);
  assert.equal(offer.confirmedSalary, 20000);
  assert.equal(offer.signatoryNameBn, DEFAULT_OFFER_SIGNATORY_NAME_BN);
  assert.equal(offer.signatoryTitleBn, DEFAULT_OFFER_SIGNATORY_TITLE_BN);
});

test('buildShortOfferLetterUrl stays compact for defaults and round-trips custom overrides', () => {
  const emp = {
    id: 'emp-ab12',
    role: 'Manager',
    department: 'Operations',
    hiredDate: '2026-12-01',
    salary: 13000,
    address: 'Nikunja-2, Dhaka',
  };

  const defaultOffer = buildDefaultOfferLetter({ ...emp, name: 'Test User' });
  const shortDefaultUrl = buildShortOfferLetterUrl(emp, defaultOffer, 'https://staff.runbd.org');
  assert.equal(shortDefaultUrl, 'https://staff.runbd.org/o/emp-ab12');

  const customOffer = buildDefaultOfferLetter(
    { ...emp, name: 'Test User' },
    {
      serialNo: '26-009',
      confirmedSalary: 20000,
      joiningDate: '2027-01-01',
      roleTitleBn: 'অপারেশনস ম্যানেজার',
    }
  );
  const customUrl = buildShortOfferLetterUrl(emp, customOffer, 'https://staff.runbd.org');
  const parsedUrl = new URL(customUrl);
  assert.equal(parsedUrl.pathname, '/o/emp-ab12');
  const roundTripped = parseOfferOverridesFromSearch(parsedUrl.search);
  assert.equal(roundTripped.serialNo, '26-009');
  assert.equal(roundTripped.confirmedSalary, 20000);
  assert.equal(roundTripped.joiningDate, '2027-01-01');
  assert.equal(roundTripped.roleTitleBn, 'অপারেশনস ম্যানেজার');
});

test('WhatsApp normalization and share link include Bangla summary and short printable link', () => {
  assert.equal(normalizeBangladeshWhatsAppNumber('01712-345678'), '8801712345678');
  assert.equal(normalizeBangladeshWhatsAppNumber('+8801712345678'), '8801712345678');
  assert.equal(normalizeBangladeshWhatsAppNumber('1712345678'), '8801712345678');

  const offer = buildDefaultOfferLetter(
    {
      id: 'emp-77',
      name: 'Karim',
      role: 'Manager',
      department: 'Operations',
      hiredDate: '2026-12-20',
      salary: 13000,
      address: 'Mirpur, Dhaka',
      phone: '01712345678',
    },
    { confirmedSalary: 20000 }
  );
  const url = 'https://staff.runbd.org/o/emp-77?cs=20000';
  const message = formatOfferLetterWhatsAppMessage(offer, url);
  assert.match(message, /প্রিয় Karim/);
  assert.match(message, /১৩,০০০ টাকা/);
  assert.match(message, /২০,০০০ টাকা/);
  assert.match(message, /https:\/\/staff\.runbd\.org\/o\/emp-77\?cs=20000/);

  const waUrl = buildOfferLetterWhatsAppUrl('01712345678', offer, url);
  assert.ok(waUrl.startsWith('https://wa.me/8801712345678?text='));
});

test('custom terms encode cleanly into short URL only when edited and round-trip Bangla text', async () => {
  const {
    buildDefaultOfferTerms,
    decodeOfferTermsParam,
    encodeOfferTermsParam,
  } = await import('./offerLetterUtils.ts');

  const emp = {
    id: 'emp-99',
    role: 'Manager',
    department: 'Operations',
    hiredDate: '2026-12-20',
    salary: 13000,
    address: 'Nikunja-2, Dhaka',
  };

  const baseOffer = buildDefaultOfferLetter({ ...emp, name: 'Test' });
  const defaults = buildDefaultOfferTerms(baseOffer);
  assert.equal(defaults.length, 9);
  assert.match(defaults[3], /শুক্রবার ছুটি/);
  assert.match(defaults[7], /ন্যূনতম চাকরিকাল:/);

  // Passing unchanged default terms should NOT add tc query param
  const unchangedOffer = buildDefaultOfferLetter(
    { ...emp, name: 'Test' },
    { customTerms: defaults }
  );
  assert.equal(unchangedOffer.customTerms, undefined);
  assert.equal(
    buildShortOfferLetterUrl(emp, unchangedOffer, 'https://staff.runbd.org'),
    'https://staff.runbd.org/o/emp-99'
  );

  // Editing a term & adding a 10th clause round-trips accurately
  const editedTerms = [...defaults];
  editedTerms[2] = 'প্রবেশন কাল: প্রথম ৬ মাস প্রবেশন কাল হিসেবে গণ্য হবে।';
  editedTerms.push('অফিস সময়: সকাল ১০টা থেকে সন্ধ্যা ৭টা পর্যন্ত।');

  const encoded = encodeOfferTermsParam(editedTerms);
  assert.deepEqual(decodeOfferTermsParam(encoded), editedTerms);
  assert.equal(decodeOfferTermsParam('not-valid-base64!!!'), undefined);

  const diffEncoded = encodeOfferTermsParam(editedTerms, defaults);
  assert.ok(diffEncoded.startsWith('d.'));
  assert.ok(diffEncoded.length < encoded.length / 2);
  assert.deepEqual(decodeOfferTermsParam(diffEncoded, defaults), editedTerms);

  const customOffer = buildDefaultOfferLetter(
    { ...emp, name: 'Test' },
    { customTerms: editedTerms }
  );
  const customUrl = buildShortOfferLetterUrl(emp, customOffer, 'https://staff.runbd.org');
  const parsed = new URL(customUrl);
  assert.equal(parsed.pathname, '/o/emp-99');
  const roundTripped = parseOfferOverridesFromSearch(parsed.search, customOffer);
  assert.deepEqual(roundTripped.customTerms, editedTerms);
});
