import { AttendanceStatus } from '../types';
import { PrintableAttendanceSummary, PrintableAttendanceRow, formatTime12Hour } from './attendanceUtils';

export interface DailyReportImageOptions {
  companyName: string;
  selectedDate: string;
  workStartTime: string;
  workEndTime: string;
  adminName?: string;
  printedAt: string;
}

export interface ReportImageRowLayout {
  row: PrintableAttendanceRow;
  y: number;
  height: number;
}

export interface ReportImageLayoutSpec {
  width: number;
  height: number;
  padding: number;
  headerHeight: number;
  kpiY: number;
  kpiHeight: number;
  tableY: number;
  tableHeaderHeight: number;
  rowHeight: number;
  rows: ReportImageRowLayout[];
  footerY: number;
  safeCompany: string;
  formattedDate: string;
  shiftLabel: string;
  fileName: string;
}

export function formatReportReadableDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getReportAvatarInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function buildDailyReportImageFileName(selectedDate: string): string {
  const safeDate = (selectedDate || 'report').replace(/[^0-9a-zA-Z_-]/g, '-');
  return `runbd_daily_attendance_${safeDate}.png`;
}

export function buildDailyReportImageLayout(
  summary: PrintableAttendanceSummary,
  options: DailyReportImageOptions
): ReportImageLayoutSpec {
  const width = 1120;
  const padding = 36;
  const headerHeight = 82;
  const kpiY = padding + headerHeight + 18;
  const kpiHeight = 66;
  const tableY = kpiY + kpiHeight + 20;
  const tableHeaderHeight = 38;
  const rowHeight = 42;
  const emptyRowHeight = 76;

  const rows: ReportImageRowLayout[] = summary.rows.map((row, idx) => ({
    row,
    y: tableY + tableHeaderHeight + idx * rowHeight,
    height: rowHeight,
  }));

  const bodyHeight =
    summary.rows.length > 0 ? summary.rows.length * rowHeight : emptyRowHeight;
  const footerY = tableY + tableHeaderHeight + bodyHeight + 34;
  const height = footerY + 72 + padding;

  const safeCompany = (options.companyName || '').trim() || 'RunBD';
  const formattedDate = `${options.selectedDate} (${formatReportReadableDate(options.selectedDate)})`;
  const shiftLabel = `${formatTime12Hour(options.workStartTime)} – ${formatTime12Hour(options.workEndTime)}`;

  return {
    width,
    height,
    padding,
    headerHeight,
    kpiY,
    kpiHeight,
    tableY,
    tableHeaderHeight,
    rowHeight,
    rows,
    footerY,
    safeCompany,
    formattedDate,
    shiftLabel,
    fileName: buildDailyReportImageFileName(options.selectedDate),
  };
}

function getStatusCanvasColors(status: AttendanceStatus): {
  rowBg: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  label: string;
} {
  switch (status) {
    case 'Present':
      return {
        rowBg: '#FFFFFF',
        pillBg: '#ECFDF5',
        pillBorder: '#A7F3D0',
        pillText: '#065F46',
        label: 'Present',
      };
    case 'Late':
      return {
        rowBg: '#FFFBEB',
        pillBg: '#FEF3C7',
        pillBorder: '#FCD34D',
        pillText: '#78350F',
        label: 'Late',
      };
    case 'Absent':
      return {
        rowBg: '#FFF1F2',
        pillBg: '#FFE4E6',
        pillBorder: '#FDA4AF',
        pillText: '#9F1239',
        label: 'Absent',
      };
    case 'Leave':
      return {
        rowBg: '#EEF2FF',
        pillBg: '#E0E7FF',
        pillBorder: '#A5B4FC',
        pillText: '#3730A3',
        label: 'Leave',
      };
  }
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

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const raw = String(text ?? '');
  if (ctx.measureText(raw).width <= maxWidth) return raw;
  let trimmed = raw;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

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

export async function renderDailyReportCanvas(
  summary: PrintableAttendanceSummary,
  options: DailyReportImageOptions
): Promise<{ canvas: HTMLCanvasElement; layout: ReportImageLayoutSpec }> {
  const layout = buildDailyReportImageLayout(summary, options);
  const scale = 2; // Retina crisp 2x export
  const canvas = document.createElement('canvas');
  canvas.width = layout.width * scale;
  canvas.height = layout.height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to create 2D canvas context for report image.');
  }

  ctx.scale(scale, scale);

  // Preload logo + employee avatars in parallel (graceful fallback on errors/CORS)
  const [logoImg, ...avatarImages] = await Promise.all([
    loadImageSafe('/assets/aistudio/logo_24b51984.png', 1500),
    ...summary.rows.map((r) => loadImageSafe(r.avatarUrl, 1200)),
  ]);

  const contentWidth = layout.width - layout.padding * 2;
  const x0 = layout.padding;

  // Clean White Page Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Outer Frame Border
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, layout.width - 1, layout.height - 1);

  // Header Logo Box
  const logoBoxX = x0;
  const logoBoxY = layout.padding + 4;
  drawRoundedRect(ctx, logoBoxX, logoBoxY, 56, 48, 8);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  if (logoImg && logoImg.naturalWidth > 0) {
    const ratio = Math.min(44 / logoImg.naturalWidth, 34 / logoImg.naturalHeight);
    const dw = logoImg.naturalWidth * ratio;
    const dh = logoImg.naturalHeight * ratio;
    ctx.drawImage(logoImg, logoBoxX + (56 - dw) / 2, logoBoxY + (48 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#4F46E5';
    ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layout.safeCompany.slice(0, 1).toUpperCase(), logoBoxX + 28, logoBoxY + 24);
  }

  // Left Title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(layout.safeCompany, logoBoxX + 68, layout.padding + 26);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('OFFICIAL ATTENDANCE REGISTER', logoBoxX + 68, layout.padding + 46);

  // Right Header Metadata
  const rightX = x0 + contentWidth;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('DAILY OFFICE ATTENDANCE REPORT', rightX, layout.padding + 20);

  ctx.fillStyle = '#334155';
  ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Date: ${layout.formattedDate}`, rightX, layout.padding + 40);

  ctx.fillStyle = '#475569';
  ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Official Shift: ${layout.shiftLabel}`, rightX, layout.padding + 58);

  // Header Bottom Divider
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, layout.padding + layout.headerHeight);
  ctx.lineTo(x0 + contentWidth, layout.padding + layout.headerHeight);
  ctx.stroke();

  // 5 Summary KPI Cards
  const kpiCards = [
    {
      label: 'TOTAL STAFF',
      value: summary.totalStaff,
      bg: '#F8FAFC',
      border: '#CBD5E1',
      labelColor: '#64748B',
      valueColor: '#0F172A',
    },
    {
      label: 'PRESENT',
      value: summary.presentCount,
      bg: '#ECFDF5',
      border: '#6EE7B7',
      labelColor: '#047857',
      valueColor: '#065F46',
    },
    {
      label: 'LATE',
      value: summary.lateCount,
      bg: '#FFFBEB',
      border: '#FCD34D',
      labelColor: '#B45309',
      valueColor: '#92400E',
    },
    {
      label: 'ABSENT',
      value: summary.absentCount,
      bg: '#FFF1F2',
      border: '#FDA4AF',
      labelColor: '#BE123C',
      valueColor: '#9F1239',
    },
    {
      label: 'ON LEAVE',
      value: summary.leaveCount,
      bg: '#EEF2FF',
      border: '#A5B4FC',
      labelColor: '#4338CA',
      valueColor: '#3730A3',
    },
  ];

  const kpiGap = 12;
  const kpiCardWidth = (contentWidth - kpiGap * 4) / 5;
  kpiCards.forEach((card, idx) => {
    const cx = x0 + idx * (kpiCardWidth + kpiGap);
    const cy = layout.kpiY;
    drawRoundedRect(ctx, cx, cy, kpiCardWidth, layout.kpiHeight, 8);
    ctx.fillStyle = card.bg;
    ctx.fill();
    ctx.strokeStyle = card.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = card.labelColor;
    ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(card.label, cx + kpiCardWidth / 2, cy + 23);

    ctx.fillStyle = card.valueColor;
    ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(String(card.value), cx + kpiCardWidth / 2, cy + 50);
  });

  // Table Column Definitions (Sum = 1048px = contentWidth)
  const cols = [
    { key: 'sl', label: 'SL', width: 46, align: 'center' as const },
    { key: 'name', label: 'EMPLOYEE NAME', width: 232, align: 'left' as const },
    { key: 'role', label: 'ROLE / DEPARTMENT', width: 215, align: 'left' as const },
    { key: 'status', label: 'STATUS', width: 98, align: 'center' as const },
    { key: 'in', label: 'CHECK-IN', width: 112, align: 'center' as const },
    { key: 'out', label: 'CHECK-OUT', width: 112, align: 'center' as const },
    { key: 'remarks', label: 'REMARKS / NOTE', width: 233, align: 'left' as const },
  ];

  const colX: number[] = [];
  let runningX = x0;
  cols.forEach((c) => {
    colX.push(runningX);
    runningX += c.width;
  });

  // Table Header Background
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(x0, layout.tableY, contentWidth, layout.tableHeaderHeight);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  cols.forEach((col, i) => {
    const midY = layout.tableY + layout.tableHeaderHeight / 2;
    if (col.align === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(col.label, colX[i] + col.width / 2, midY);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(col.label, colX[i] + 12, midY);
    }
  });

  // Table Rows
  if (layout.rows.length === 0) {
    const emptyY = layout.tableY + layout.tableHeaderHeight;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x0, emptyY, contentWidth, 76);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, emptyY, contentWidth, 76);

    ctx.fillStyle = '#64748B';
    ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `No employee attendance records found for ${options.selectedDate}.`,
      x0 + contentWidth / 2,
      emptyY + 38
    );
  } else {
    layout.rows.forEach((item, idx) => {
      const { row, y, height } = item;
      const colors = getStatusCanvasColors(row.status);
      const midY = y + height / 2;

      // Row Background & Border
      ctx.fillStyle = colors.rowBg;
      ctx.fillRect(x0, y, contentWidth, height);

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y + height);
      ctx.lineTo(x0 + contentWidth, y + height);
      ctx.stroke();

      // Column vertical dividers
      cols.forEach((_, cIdx) => {
        if (cIdx === 0) return;
        ctx.beginPath();
        ctx.moveTo(colX[cIdx], y);
        ctx.lineTo(colX[cIdx], y + height);
        ctx.stroke();
      });
      ctx.strokeRect(x0, y, contentWidth, height);

      // 0: SL
      ctx.fillStyle = '#475569';
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(row.sl), colX[0] + cols[0].width / 2, midY);

      // 1: Employee Avatar + Name
      const avatarX = colX[1] + 12;
      const avatarSize = 24;
      const avatarY = midY - avatarSize / 2;
      const avatarImg = avatarImages[idx];

      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, midY, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      if (avatarImg && avatarImg.naturalWidth > 0) {
        ctx.drawImage(avatarImg, avatarX, avatarY, avatarSize, avatarSize);
      } else {
        ctx.fillStyle = '#E0E7FF';
        ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
        ctx.fillStyle = '#4338CA';
        ctx.font = '700 9px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(getReportAvatarInitials(row.employeeName), avatarX + avatarSize / 2, midY);
      }
      ctx.restore();

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, midY, avatarSize / 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        fitText(ctx, row.employeeName, cols[1].width - 48),
        avatarX + avatarSize + 8,
        midY
      );

      // 2: Role / Dept
      ctx.fillStyle = '#334155';
      ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        fitText(ctx, `${row.role} • ${row.department}`, cols[2].width - 20),
        colX[2] + 10,
        midY
      );

      // 3: Status Pill
      const pillW = 70;
      const pillH = 22;
      const pillX = colX[3] + (cols[3].width - pillW) / 2;
      const pillY = midY - pillH / 2;
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 5);
      ctx.fillStyle = colors.pillBg;
      ctx.fill();
      ctx.strokeStyle = colors.pillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = colors.pillText;
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(colors.label, colX[3] + cols[3].width / 2, midY);

      // 4: Check-In
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(row.checkInDisplay, colX[4] + cols[4].width / 2, midY);

      // 5: Check-Out
      ctx.fillStyle = '#334155';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(row.checkOutDisplay, colX[5] + cols[5].width / 2, midY);

      // 6: Remarks
      ctx.fillStyle = '#334155';
      ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, row.remarks, cols[6].width - 20), colX[6] + 10, midY);
    });
  }

  // Footer Divider & Signatures
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, layout.footerY);
  ctx.lineTo(x0 + contentWidth, layout.footerY);
  ctx.stroke();

  const sigLineY = layout.footerY + 34;
  ctx.strokeStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(x0, sigLineY);
  ctx.lineTo(x0 + 190, sigLineY);
  ctx.moveTo(x0 + contentWidth - 220, sigLineY);
  ctx.lineTo(x0 + contentWidth, sigLineY);
  ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Prepared By', x0, sigLineY + 16);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(options.adminName || 'Administrator', x0, sigLineY + 31);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 10px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Generated on', x0 + contentWidth / 2, sigLineY + 14);
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText(options.printedAt, x0 + contentWidth / 2, sigLineY + 30);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Authorized Signature (${layout.safeCompany} Admin)`, x0 + contentWidth, sigLineY + 16);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Approved & Verified', x0 + contentWidth, sigLineY + 31);

  return { canvas, layout };
}

export async function generateDailyReportPngBlob(
  summary: PrintableAttendanceSummary,
  options: DailyReportImageOptions
): Promise<{ blob: Blob; dataUrl: string; fileName: string }> {
  const { canvas, layout } = await renderDailyReportCanvas(summary, options);
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error('Failed to encode report image as PNG.'));
      }
    }, 'image/png');
  });

  return {
    blob,
    dataUrl,
    fileName: layout.fileName,
  };
}

export async function copyPngBlobToClipboard(
  blob: Blob
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.write !== 'function' ||
      typeof ClipboardItem === 'undefined'
    ) {
      return {
        ok: false,
        error: 'Clipboard image copy is not supported in this browser.',
      };
    }

    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to copy image to clipboard.',
    };
  }
}

export function downloadDataUrlFile(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
