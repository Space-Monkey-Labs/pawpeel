/**
 * Composes a true 300 DPI US Letter (8.5" x 11" = 2550 x 3300 px) print-ready
 * kiss-cut sticker sheet PNG from an order's generated transparent artwork.
 */

export interface PrintSheetSpec {
  orderId: string;
  customerName: string;
  sizeId: string;
  sheetCount: number;
  styleId?: string;
}

const SHEET_W = 2550; // 8.5 in * 300 DPI
const SHEET_H = 3300; // 11.0 in * 300 DPI
const MARGIN_X = 165; // 0.55 in margin
const MARGIN_TOP = 180;
const MARGIN_BOTTOM = 240;

function getGridForSize(sizeId: string): { cols: number; rows: number; inches: number } {
  const normalized = (sizeId || 'medium').toLowerCase();
  if (normalized === 'small' || normalized === '2' || normalized === '2"') {
    return { cols: 4, rows: 5, inches: 2 };
  }
  if (normalized === 'large' || normalized === '4' || normalized === '4"') {
    return { cols: 2, rows: 2, inches: 4 };
  }
  return { cols: 3, rows: 3, inches: 3 };
}

export async function generatePrintReadySheet(
  artworkBlob: Blob,
  spec: PrintSheetSpec
): Promise<void> {
  const objectUrl = URL.createObjectURL(artworkBlob);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode sticker artwork.'));
      img.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = SHEET_W;
    canvas.height = SHEET_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable.');

    // Crisp pure white vinyl printable canvas
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, SHEET_W, SHEET_H);

    // Subtle corner registration marks for vinyl cutter alignment
    ctx.strokeStyle = '#1F1815';
    ctx.lineWidth = 5;
    const markLen = 65;
    const markPad = 75;
    const corners: [number, number, number, number][] = [
      [markPad, markPad, 1, 1],
      [SHEET_W - markPad, markPad, -1, 1],
      [markPad, SHEET_H - markPad, 1, -1],
      [SHEET_W - markPad, SHEET_H - markPad, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * markLen);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * markLen, cy);
      ctx.stroke();
    }

    const { cols, rows, inches } = getGridForSize(spec.sizeId);
    const usableW = SHEET_W - MARGIN_X * 2;
    const usableH = SHEET_H - MARGIN_TOP - MARGIN_BOTTOM;
    const cellW = usableW / cols;
    const cellH = usableH / rows;

    // Target physical pixel dimension at 300 DPI, clamped cleanly inside cell with cut gutter
    const targetPx = Math.min(inches * 300, cellW - 42, cellH - 42);
    const scale = Math.min(targetPx / img.width, targetPx / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cellCenterX = MARGIN_X + c * cellW + cellW / 2;
        const cellCenterY = MARGIN_TOP + r * cellH + cellH / 2;
        ctx.drawImage(img, cellCenterX - drawW / 2, cellCenterY - drawH / 2, drawW, drawH);
      }
    }

    // Bottom fulfillment metadata footer (outside cut zone)
    ctx.fillStyle = '#4A403A';
    ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const footerLine = `PAWPEEL PRINT SHEET · ${spec.orderId} · ${spec.customerName} · ${cols * rows} × ${inches}" (${spec.sheetCount} sheet${spec.sheetCount > 1 ? 's' : ''} ordered)`;
    ctx.fillText(footerLine, SHEET_W / 2, SHEET_H - 95);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))), 'image/png');
    });

    const dlUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    const safeId = spec.orderId.replace(/[^a-zA-Z0-9_-]/g, '');
    link.href = dlUrl;
    link.download = `pawpeel-${safeId}-${inches}in-300dpi-sheet.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
