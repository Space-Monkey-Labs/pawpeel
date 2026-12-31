import type { PersistedOrderRecord } from './firebaseService.ts';
import { SIZES } from '../utils/catalog.ts';

export const NOTIFICATION_FETCH_TIMEOUT_MS = 5000;
// Existing public contact address (Footer/support pages) — also the sender.
export const PAWPEEL_CONTACT_EMAIL = 'official@updates.pawpeel.com';

export function maskEmail(email: string): string {
  const raw = String(email || '').trim().toLowerCase();
  const at = raw.indexOf('@');
  if (at <= 0) return '***';
  return `${raw[0]}***@${raw.slice(at + 1)}`;
}

export function logEmailOutcome(
  template: 'order-confirmation' | 'order-shipped' | 'preview-recovery',
  referenceId: string,
  ok: boolean,
  status?: number
): void {
  // Template/reference/status only — never recipient PII or tokens.
  const line = JSON.stringify({
    scope: 'pawpeel-email',
    template,
    referenceId,
    ok,
    ...(status ? { status } : {}),
  });
  if (ok) console.info(line);
  else console.warn(line);
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function describeOrderItem(item: {
  size?: string;
  quantity?: number;
  stickerSizeInches?: number;
  stickerCount?: number;
}): string {
  const sizeObj = SIZES.find((s) => s.id === item.size || s.size === item.size);
  const qty = Number(item.quantity || 1);
  if (sizeObj) {
    const totalStickers = item.stickerCount || sizeObj.stickersPerSheet * qty;
    return `${qty} sheet${qty === 1 ? '' : 's'} of ${sizeObj.size} stickers (${totalStickers} stickers)`;
  }
  return `${qty}× ${item.size || 'custom'} vinyl sheet`;
}

export function isTelegramConfigured(): boolean {
  return Boolean(
    (process.env.TELEGRAM_BOT_TOKEN || '').trim() &&
      (process.env.TELEGRAM_CHAT_ID || '').trim()
  );
}

export function isResendConfigured(): boolean {
  const key = (process.env.RESEND_API_KEY || '').trim();
  return Boolean(key && key !== 'YOUR_RESEND_API_KEY_HERE');
}

export async function sendTelegramMessage(text: string): Promise<{ ok: boolean; error?: string }> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
    return { ok: false, error: 'Telegram credentials are not configured.' };
  }

  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
      signal: AbortSignal.timeout(NOTIFICATION_FETCH_TIMEOUT_MS),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => `HTTP ${resp.status}`);
      return { ok: false, error: detail.slice(0, 200) };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Telegram request failed.',
    };
  }
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  template: 'order-confirmation' | 'order-shipped' | 'preview-recovery';
  referenceId: string;
}): Promise<boolean> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey || apiKey === 'YOUR_RESEND_API_KEY_HERE' || !params.to) {
    logEmailOutcome(params.template, params.referenceId, false);
    return false;
  }

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `PawPeel <${PAWPEEL_CONTACT_EMAIL}>`,
        reply_to: PAWPEEL_CONTACT_EMAIL,
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
      signal: AbortSignal.timeout(NOTIFICATION_FETCH_TIMEOUT_MS),
    });
    logEmailOutcome(params.template, params.referenceId, resp.ok, resp.status);
    return resp.ok;
  } catch {
    logEmailOutcome(params.template, params.referenceId, false);
    return false;
  }
}

export async function sendNewOrderNotifications(
  order: PersistedOrderRecord
): Promise<{ emailSent: boolean; telegramSent: boolean }> {
  let telegramSent = false;
  let emailSent = false;
  const ship = order.shipping || {};
  const fullName = ship.fullName || 'Customer';
  const firstName = fullName.split(' ')[0] || 'there';
  const email = ship.email || '';

  const addrParts = [ship.address || ''];
  if (ship.address2) addrParts.push(ship.address2);
  addrParts.push(`${ship.city || ''}, ${ship.state || ''} ${ship.zip || ''}`.trim());
  const formattedAddr = addrParts.filter(Boolean).join(', ');

  const itemLines = (order.items || []).map((item) => `- ${describeOrderItem(item)}`);
  if (order.digitalPack) {
    itemLines.push('- Digital Sticker PNG Pack (+$3.99)');
  }

  if (isTelegramConfigured()) {
    const lines = [
      `New PawPeel Order! (${order.orderId})`,
      '',
      `Customer: ${fullName}`,
      `Email: ${email}`,
      `Shipping: ${formattedAddr}`,
      '',
      'Items:',
      ...itemLines,
      '',
    ];
    if (order.referralSource) lines.push(`Referral: @${order.referralSource}`);
    if (order.promoCode) lines.push(`Promo Code: ${order.promoCode}`);
    lines.push(`Total: $${Number(order.total || 0).toFixed(2)}`);
    telegramSent = await sendTelegramMessage(lines.join('\n'))
      .then((r) => r.ok)
      .catch(() => false);
  }

  if (isResendConfigured() && email) {
    const itemsHtml = (order.items || [])
      .map((item) => `<li>${escapeHtml(describeOrderItem(item))}</li>`)
      .join('');
    const digitalLine = order.digitalPack
      ? '<li>Digital Sticker PNG Pack (iMessage &amp; WhatsApp)</li>'
      : '';
    const addrHtml = [fullName, ship.address || '', ship.address2 || '', `${ship.city || ''}, ${ship.state || ''} ${ship.zip || ''}`]
      .filter((s) => Boolean(s && s.trim()))
      .map((line) => escapeHtml(line))
      .join('<br>');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #FFFBE6; color: #121212;">
        <div style="background-color: #EF6D55; padding: 24px; text-align: center; border: 4px solid #3E2A1B; border-radius: 20px 20px 0 0;">
          <h1 style="color: #ffffff; margin: 0; font-size: 30px; font-weight: 900;">PawPeel</h1>
        </div>
        <div style="padding: 28px; border: 4px solid #3E2A1B; border-top: none; border-radius: 0 0 20px 20px; background-color: #ffffff;">
          <h2 style="font-size: 22px; font-weight: 900; margin-top: 0; border-bottom: 3px solid #1F1815; padding-bottom: 10px;">Order Confirmed!</h2>
          <p style="font-size: 16px; font-weight: bold;">Hi ${escapeHtml(firstName)},</p>
          <p style="font-size: 15px; color: #4b5563;">We received your order and our studio team is getting your custom pet stickers ready for print.</p>
          <div style="background-color: #FFFBE6; padding: 18px; border: 2px solid #1F1815; border-radius: 12px; margin: 20px 0;">
            <p style="margin-top: 0; font-weight: 900; color: #EF6D55;">Order ${escapeHtml(order.orderId)}</p>
            <ul style="margin-bottom: 0; padding-left: 20px; font-weight: bold; line-height: 1.6;">
              ${itemsHtml}${digitalLine}
            </ul>
          </div>
          <p style="font-size: 18px; font-weight: 900;">Total Paid: <span style="color: #EF6D55;">$${Number(order.total || 0).toFixed(2)}</span></p>
          <h3 style="font-size: 15px; font-weight: 900; margin-top: 20px;">Shipping Address</h3>
          <div style="background-color: #f8fafc; padding: 14px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 14px;">
            ${addrHtml}
          </div>
        </div>
      </div>
    `;

    emailSent = await sendResendEmail({
      to: email,
      subject: `Your PawPeel Order Confirmed! (${order.orderId})`,
      html,
      template: 'order-confirmation',
      referenceId: order.orderId,
    }).catch(() => false);
  }
  return { emailSent, telegramSent };
}

export async function sendOrderShippedEmail(order: PersistedOrderRecord): Promise<boolean> {
  const ship = order.shipping || {};
  const email = ship.email || '';
  if (!isResendConfigured() || !email) return false;

  const fullName = ship.fullName || 'Customer';
  const firstName = fullName.split(' ')[0] || 'there';
  const itemsHtml = (order.items || [])
    .map((item) => `<li>${escapeHtml(describeOrderItem(item))}</li>`)
    .join('');
  const addrHtml = [fullName, ship.address || '', ship.address2 || '', `${ship.city || ''}, ${ship.state || ''} ${ship.zip || ''}`]
    .filter((s) => Boolean(s && s.trim()))
    .map((line) => escapeHtml(line))
    .join('<br>');

  const trackingParts: string[] = [];
  if (order.trackingNumber) {
    trackingParts.push(
      `<p style="font-size: 14px; font-weight: bold;">Tracking Reference: <code>${escapeHtml(order.trackingNumber)}</code></p>`
    );
  }
  if (order.trackingUrl && /^https:\/\//i.test(order.trackingUrl)) {
    trackingParts.push(
      `<p style="font-size: 14px;"><a href="${escapeHtml(order.trackingUrl)}" style="color: #EF6D55; font-weight: 900;">Track your shipment &rarr;</a></p>`
    );
  }
  const trackingHtml = trackingParts.join('');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #FFFBE6; color: #121212;">
      <div style="background-color: #EF6D55; padding: 24px; text-align: center; border: 4px solid #3E2A1B; border-radius: 20px 20px 0 0;">
        <h1 style="color: #ffffff; margin: 0; font-size: 30px; font-weight: 900;">PawPeel</h1>
      </div>
      <div style="padding: 28px; border: 4px solid #3E2A1B; border-top: none; border-radius: 0 0 20px 20px; background-color: #ffffff;">
        <h2 style="font-size: 22px; font-weight: 900; margin-top: 0; color: #EF6D55; border-bottom: 3px solid #3E2A1B; padding-bottom: 10px;">Your Stickers Have Shipped!</h2>
        <p style="font-size: 16px; font-weight: bold;">Hi ${escapeHtml(firstName)},</p>
        <p style="font-size: 15px; color: #4b5563;">Great news — your custom pet stickers have been printed, die-cut, packed up, and mailed.</p>
        <div style="background-color: #FFFBE6; padding: 18px; border: 2px solid #1F1815; border-radius: 12px; margin: 20px 0;">
          <p style="margin-top: 0; font-weight: 900; color: #EF6D55;">Order ${escapeHtml(order.orderId)}</p>
          <ul style="margin-bottom: 0; padding-left: 20px; font-weight: bold; line-height: 1.6;">
            ${itemsHtml}
          </ul>
        </div>
        ${trackingHtml}
        <h3 style="font-size: 15px; font-weight: 900; margin-top: 20px;">Shipping Details</h3>
        <div style="background-color: #f8fafc; padding: 14px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 14px;">
          ${addrHtml}
        </div>
        <p style="margin-top: 18px; font-size: 13px; color: #64748b;">Standard U.S. letter shipping is estimated at 5–7 business days after production.</p>
      </div>
    </div>
  `;

  return sendResendEmail({
    to: email,
    subject: `Your PawPeel Order Has Shipped! (${order.orderId})`,
    html,
    template: 'order-shipped',
    referenceId: order.orderId,
  });
}

export async function sendPreviewRecoveryEmail(params: {
  email: string;
  petType: 'dog' | 'cat';
  styleId: string;
  promoCode: string;
  artworkUrl?: string | null;
  leadId?: string;
}): Promise<boolean> {
  if (!isResendConfigured() || !params.email) {
    logEmailOutcome('preview-recovery', params.leadId || 'lead', false);
    return false;
  }

  const safePromo = escapeHtml(params.promoCode || 'SAVE15');
  const safeStyle = escapeHtml(params.styleId || 'tactical');
  const safePet = params.petType === 'cat' ? 'cat' : 'dog';
  const returnUrl = `https://pawpeel.com/create?promo=${encodeURIComponent(params.promoCode || 'SAVE15')}&style=${encodeURIComponent(params.styleId || 'tactical')}&pet=${encodeURIComponent(safePet)}`;

  const previewHtml = params.artworkUrl
    ? `
      <div style="text-align: center; margin: 22px 0; padding: 18px; background-color: #FFFBE6; border: 2px solid #1F1815; border-radius: 16px;">
        <img src="${escapeHtml(params.artworkUrl)}" alt="Your custom PawPeel ${safeStyle} sticker preview" style="max-width: 220px; max-height: 220px; display: inline-block;" />
        <p style="margin: 10px 0 0; font-size: 13px; font-weight: bold; color: #4A403A;">Your custom ${safeStyle} ${safePet} sticker preview</p>
      </div>
    `
    : '';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #FFFBE6; color: #121212;">
      <div style="background-color: #EF6D55; padding: 24px; text-align: center; border: 4px solid #3E2A1B; border-radius: 20px 20px 0 0;">
        <h1 style="color: #ffffff; margin: 0; font-size: 30px; font-weight: 900;">PawPeel</h1>
      </div>
      <div style="padding: 28px; border: 4px solid #3E2A1B; border-top: none; border-radius: 0 0 20px 20px; background-color: #ffffff;">
        <h2 style="font-size: 22px; font-weight: 900; margin-top: 0; color: #1F1815;">Your 15% Off Code Is Unlocked!</h2>
        <p style="font-size: 15px; color: #4b5563; line-height: 1.6;">
          Here is your personal 15% discount for waterproof 3-mil vinyl sticker sheets printed in the U.S. with free shipping:
        </p>
        <div style="background-color: #FFC83D; border: 3px solid #1F1815; border-radius: 14px; padding: 16px; text-align: center; margin: 18px 0;">
          <p style="margin: 0; font-size: 12px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: #1F1815;">Use Code at Checkout</p>
          <p style="margin: 6px 0 0; font-size: 26px; font-weight: 900; font-family: monospace; color: #1F1815;">${safePromo}</p>
        </div>
        ${previewHtml}
        <div style="text-align: center; margin: 24px 0 8px;">
          <a href="${escapeHtml(returnUrl)}" style="display: inline-block; background-color: #EF6D55; color: #ffffff; text-decoration: none; font-weight: 900; font-size: 16px; padding: 14px 28px; border: 3px solid #1F1815; border-radius: 14px;">
            Finish Your Sticker Sheets &rarr;
          </a>
        </div>
        <p style="margin-top: 18px; font-size: 13px; color: #64748b; text-align: center;">
          Waterproof &amp; dishwasher-safe · Free U.S. shipping · 14-day happiness guarantee
        </p>
      </div>
    </div>
  `;

  return sendResendEmail({
    to: params.email,
    subject: params.artworkUrl
      ? `Your custom PawPeel sticker preview + 15% off (${params.promoCode || 'SAVE15'})`
      : `Your 15% off PawPeel sticker code (${params.promoCode || 'SAVE15'})`,
    html,
    template: 'preview-recovery',
    referenceId: params.leadId || 'lead',
  });
}

