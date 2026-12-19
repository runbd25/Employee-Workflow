import { EmployeeApplication } from '../types';
import {
  formatApplicationDateRange,
  formatDisplayDate,
  getApplicationTypeLabel,
  getLeaveSubtypeLabel,
} from './applicationUtils';

function loadImageSafe(src: string, timeoutMs: number = 1500): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);
    img.onload = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function buildApplicationLetterFileName(app: EmployeeApplication): string {
  const safeRef = (app.referenceNo || app.id).replace(/[^0-9a-zA-Z_-]/g, '-');
  const safeName = (app.employeeName || 'employee')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'staff';
  return `runbd_${safeName}_${safeRef}.png`;
}

export async function generateApplicationLetterPngBlob(
  app: EmployeeApplication,
  companyName: string = 'RunBD'
): Promise<{ blob: Blob; dataUrl: string; fileName: string }> {
  const scale = 2;
  const width = 920;
  const padding = 56;
  const contentWidth = width - padding * 2;
  const isBn = app.language === 'bn';
  const safeCompany = (companyName || '').trim() || 'RunBD';

  // Measure body lines using temporary canvas
  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) {
    throw new Error('Unable to create 2D canvas context for application letter.');
  }
  const fontFamily = '"Plus Jakarta Sans", "Noto Sans Bengali", system-ui, sans-serif';
  measureCtx.font = `400 15px ${fontFamily}`;
  const bodyLines = wrapTextLines(measureCtx, app.body, contentWidth);
  measureCtx.font = `600 16px ${fontFamily}`;
  const subjectLines = wrapTextLines(
    measureCtx,
    `${isBn ? 'বিষয়:' : 'Subject:'} ${app.subject}`,
    contentWidth - 28
  );
  const extraLines: string[] = [];
  if (app.handoverNote?.trim()) {
    extraLines.push(`${isBn ? 'দায়িত্ব হস্তান্তর' : 'Handover Note'}: ${app.handoverNote.trim()}`);
  }
  if (app.emergencyContact?.trim()) {
    extraLines.push(`${isBn ? 'জরুরি যোগাযোগ' : 'Emergency Contact'}: ${app.emergencyContact.trim()}`);
  }
  measureCtx.font = `400 13px ${fontFamily}`;
  const extraWrapped = extraLines.flatMap((line) => wrapTextLines(measureCtx, line, contentWidth - 24));
  const adminNoteWrapped = app.adminNote?.trim()
    ? wrapTextLines(measureCtx, `${isBn ? 'কর্তৃপক্ষের মন্তব্য' : 'Management Remark'}: ${app.adminNote.trim()}`, contentWidth - 24)
    : [];

  const bodyLineHeight = 26;
  const headerH = 104;
  const metaH = 108;
  const subjectBoxH = subjectLines.length * 24 + 28;
  const bodyH = Math.max(120, bodyLines.length * bodyLineHeight);
  const extraH = extraWrapped.length > 0 ? extraWrapped.length * 20 + 28 : 0;
  const adminBoxH = adminNoteWrapped.length > 0 ? adminNoteWrapped.length * 20 + 30 : 0;
  const signatureH = 148;
  const height = padding + headerH + metaH + subjectBoxH + 28 + bodyH + extraH + adminBoxH + signatureH + padding;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to create 2D canvas context for application letter.');
  }
  ctx.scale(scale, scale);

  const logoImg = await loadImageSafe('/assets/aistudio/logo_24b51984.png', 1500);

  // Page Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, width - 1.5, height - 1.5);

  // Top Accent Bar
  ctx.fillStyle = '#4F46E5';
  ctx.fillRect(0, 0, width, 6);

  // Letterhead
  let y = padding;
  drawRoundedRect(ctx, padding, y, 64, 52, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  if (logoImg && logoImg.naturalWidth > 0) {
    const ratio = Math.min(50 / logoImg.naturalWidth, 38 / logoImg.naturalHeight);
    const dw = logoImg.naturalWidth * ratio;
    const dh = logoImg.naturalHeight * ratio;
    ctx.drawImage(logoImg, padding + (64 - dw) / 2, y + (52 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#4F46E5';
    ctx.font = `700 22px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(safeCompany.slice(0, 1).toUpperCase(), padding + 32, y + 26);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 24px ${fontFamily}`;
  ctx.fillText(safeCompany, padding + 78, y + 26);
  ctx.fillStyle = '#64748B';
  ctx.font = `600 12px ${fontFamily}`;
  ctx.fillText(
    isBn ? 'অফিসিয়াল এমপ্লয়ি আবেদনপত্র' : 'OFFICIAL EMPLOYEE APPLICATION',
    padding + 78,
    y + 46
  );

  // Status Stamp (Top Right)
  const statusPalette =
    app.status === 'Approved'
      ? { bg: '#ECFDF5', border: '#6EE7B7', text: '#065F46', label: isBn ? 'অনুমোদিত (APPROVED)' : 'APPROVED' }
      : app.status === 'Rejected'
        ? { bg: '#FFF1F2', border: '#FDA4AF', text: '#9F1239', label: isBn ? 'বাতিল (REJECTED)' : 'REJECTED' }
        : { bg: '#FFFBEB', border: '#FCD34D', text: '#92400E', label: isBn ? 'বিবেচনাধীন (PENDING)' : 'PENDING' };

  ctx.font = `700 11px ${fontFamily}`;
  const pillW = Math.max(108, ctx.measureText(statusPalette.label).width + 28);
  const pillX = width - padding - pillW;
  drawRoundedRect(ctx, pillX, y + 4, pillW, 28, 7);
  ctx.fillStyle = statusPalette.bg;
  ctx.fill();
  ctx.strokeStyle = statusPalette.border;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.fillStyle = statusPalette.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(statusPalette.label, pillX + pillW / 2, y + 18);

  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#475569';
  ctx.font = `600 12px "JetBrains Mono", monospace`;
  ctx.fillText(`Ref: ${app.referenceNo}`, width - padding, y + 52);

  y += headerH - 22;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  y += 26;

  // Date & To Block + Type Badge
  const submittedLabel = formatDisplayDate(app.submittedAt.slice(0, 10), app.language);
  const rangeLabel = formatApplicationDateRange(app.fromDate, app.toDate, app.language);
  const typeLabel = getApplicationTypeLabel(app.type, app.language);
  const subtypeLabel =
    app.type === 'leave' && app.leaveSubtype
      ? ` · ${getLeaveSubtypeLabel(app.leaveSubtype, app.language)}`
      : '';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = `500 13px ${fontFamily}`;
  ctx.fillText(`${isBn ? 'তারিখ:' : 'Date:'} ${submittedLabel}`, padding, y);
  y += 24;
  ctx.fillStyle = '#0F172A';
  ctx.font = `600 14px ${fontFamily}`;
  ctx.fillText(`${isBn ? 'বরাবর,' : 'To,'}`, padding, y);
  y += 20;
  ctx.fillStyle = '#334155';
  ctx.font = `500 14px ${fontFamily}`;
  ctx.fillText(`${isBn ? 'ব্যবস্থাপনা কর্তৃপক্ষ' : 'Management / HR Department'}, ${safeCompany}`, padding, y);

  // Right side quick meta card
  const metaBoxW = 290;
  const metaBoxX = width - padding - metaBoxW;
  const metaBoxY = y - 50;
  drawRoundedRect(ctx, metaBoxX, metaBoxY, metaBoxW, 66, 8);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#4F46E5';
  ctx.font = `700 12px ${fontFamily}`;
  ctx.fillText(`${typeLabel}${subtypeLabel}`, metaBoxX + 14, metaBoxY + 24);
  ctx.fillStyle = '#334155';
  ctx.font = `500 12px ${fontFamily}`;
  ctx.fillText(
    `${rangeLabel} (${app.totalDays} ${isBn ? 'দিন' : app.totalDays === 1 ? 'day' : 'days'})`,
    metaBoxX + 14,
    metaBoxY + 46
  );

  y += 32;

  // Subject Box
  drawRoundedRect(ctx, padding, y, contentWidth, subjectBoxH, 8);
  ctx.fillStyle = '#EEF2FF';
  ctx.fill();
  ctx.strokeStyle = '#C7D2FE';
  ctx.stroke();

  ctx.fillStyle = '#1E1B4B';
  ctx.font = `600 15px ${fontFamily}`;
  subjectLines.forEach((line, i) => {
    ctx.fillText(line, padding + 14, y + 26 + i * 24);
  });

  y += subjectBoxH + 28;

  // Body Text
  ctx.fillStyle = '#1E293B';
  ctx.font = `400 15px ${fontFamily}`;
  bodyLines.forEach((line) => {
    if (line) ctx.fillText(line, padding, y);
    y += bodyLineHeight;
  });

  // Extra Info Box (Handover / Emergency)
  if (extraWrapped.length > 0) {
    y += 12;
    drawRoundedRect(ctx, padding, y, contentWidth, extraH - 12, 8);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.font = `500 13px ${fontFamily}`;
    extraWrapped.forEach((line, i) => {
      ctx.fillText(line, padding + 14, y + 24 + i * 20);
    });
    y += extraH;
  }

  // Management Note
  if (adminNoteWrapped.length > 0) {
    y += 10;
    drawRoundedRect(ctx, padding, y, contentWidth, adminBoxH - 12, 8);
    ctx.fillStyle = statusPalette.bg;
    ctx.fill();
    ctx.strokeStyle = statusPalette.border;
    ctx.stroke();
    ctx.fillStyle = statusPalette.text;
    ctx.font = `600 13px ${fontFamily}`;
    adminNoteWrapped.forEach((line, i) => {
      ctx.fillText(line, padding + 14, y + 24 + i * 20);
    });
    y += adminBoxH;
  }

  // Signature Footer
  const sigTopY = height - padding - 110;
  ctx.fillStyle = '#475569';
  ctx.font = `500 13px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillText(isBn ? 'বিনীত নিবেদক,' : 'Sincerely,', padding, sigTopY);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 16px ${fontFamily}`;
  ctx.fillText(app.employeeName, padding, sigTopY + 30);

  ctx.fillStyle = '#475569';
  ctx.font = `500 13px ${fontFamily}`;
  ctx.fillText(`${app.employeeRole} · ${app.employeeDepartment}`, padding, sigTopY + 50);
  if (app.employeePhone) {
    ctx.fillText(`${isBn ? 'ফোন:' : 'Phone:'} ${app.employeePhone}`, padding, sigTopY + 70);
  }

  // Admin Authorization Line on Right
  const lineRightX = width - padding;
  const lineLeftX = lineRightX - 240;
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(lineLeftX, sigTopY + 46);
  ctx.lineTo(lineRightX, sigTopY + 46);
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 12px ${fontFamily}`;
  ctx.fillText(isBn ? 'অনুমোদনকারীর স্বাক্ষর' : 'Authorized Signature', lineRightX, sigTopY + 66);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 11px ${fontFamily}`;
  ctx.fillText(
    app.reviewedBy ? `${app.reviewedBy} (${safeCompany})` : `${safeCompany} HR / Management`,
    lineRightX,
    sigTopY + 84
  );

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((res) => {
      if (res) resolve(res);
      else reject(new Error('Failed to encode application letter image.'));
    }, 'image/png');
  });

  return {
    blob,
    dataUrl,
    fileName: buildApplicationLetterFileName(app),
  };
}
