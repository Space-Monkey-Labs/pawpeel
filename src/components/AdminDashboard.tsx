import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Lock,
  Mail,
  Printer,
  RefreshCw,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { API_BASE_URL } from '../services/apiConfig';
import {
  claimAdminPasscode,
  downloadAdminArtwork,
  fetchAdminArtworkBlob,
  fetchAdminAuthStatus,
  fetchAdminIntegrations,
  fetchAdminLiveTestPromo,
  sendTestEmailNotification,
  sendTestTelegramNotification,
  updateAdminLiveTestPromo,
  type AdminLiveTestPromoStatus,
  type IntegrationHealth,
} from '../services/api';
import { generatePrintReadySheet } from '../utils/printSheet';

interface AdminOrderItem {
  size?: string;
  quantity?: number;
  unit?: string;
  stickerSizeInches?: number;
  stickerCount?: number;
}

interface AdminOrder {
  orderId: string;
  status?: string;
  archived?: boolean;
  total?: number;
  createdAt?: string;
  styleId?: string;
  promoCode?: string;
  referralSource?: string;
  imageUrl?: string;
  trackingNumber?: string;
  trackingReference?: string;
  trackingUrl?: string;
  items?: AdminOrderItem[];
  shipping?: {
    fullName?: string;
    email?: string;
    address?: string;
    address2?: string;
    city?: string;
    state?: string;
    zip?: string;
  };
}

interface AdminDashboardProps {
  onBack: () => void;
}

const ORDER_STATUSES = ['pending', 'printing', 'shipped', 'delivered'];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBack }) => {
  // Keep admin secret strictly in React memory (never persisted to localStorage/sessionStorage)
  const [secret, setSecret] = useState('');
  const [confirmSecret, setConfirmSecret] = useState('');
  const [authMode, setAuthMode] = useState<'loading' | 'env' | 'claimed' | 'unclaimed'>('loading');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [health, setHealth] = useState<IntegrationHealth | null>(null);
  const [liveTestPromo, setLiveTestPromo] = useState<AdminLiveTestPromoStatus | null>(null);
  const [promoCodeDraft, setPromoCodeDraft] = useState('');
  const [promoAutoDisable, setPromoAutoDisable] = useState(true);
  const [isSavingPromo, setIsSavingPromo] = useState(false);
  const [copiedTestCode, setCopiedTestCode] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [testEmailTemplate, setTestEmailTemplate] = useState<'order-confirmation' | 'order-shipped'>(
    'order-confirmation'
  );
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAdminAuthStatus()
      .then((res) => {
        if (!cancelled) setAuthMode(res.mode);
      })
      .catch(() => {
        if (!cancelled) setAuthMode('env');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const syncPromoState = (status: AdminLiveTestPromoStatus) => {
    setLiveTestPromo(status);
    if (status.code) {
      setPromoCodeDraft(status.code);
    }
    setPromoAutoDisable(status.autoDisableAfterUse);
  };

  const fetchOrders = async (adminKey: string) => {
    setIsLoadingOrders(true);
    setActionError(null);
    try {
      const [ordersResp, integrationStatus, promoStatus] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/orders`, {
          credentials: 'same-origin',
          headers: { 'X-Admin-Secret': adminKey },
        }),
        fetchAdminIntegrations(adminKey).catch(() => null),
        fetchAdminLiveTestPromo(adminKey).catch(() => null),
      ]);
      if (!ordersResp.ok) throw new Error(`Failed to fetch orders (${ordersResp.status})`);
      const data = await ordersResp.json();
      setOrders(Array.isArray(data.orders) ? data.orders : Array.isArray(data) ? data : []);
      if (integrationStatus) {
        setHealth(integrationStatus);
      }
      if (promoStatus) {
        syncPromoState(promoStatus);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setIsLoadingOrders(false);
    }
  };

  const handleClaimPassword = async () => {
    const trimmed = secret.trim();
    if (trimmed.length < 8) {
      setAuthError('Choose a password with at least 8 characters.');
      return;
    }
    if (trimmed !== confirmSecret.trim()) {
      setAuthError('Passwords do not match.');
      return;
    }
    setIsVerifying(true);
    setAuthError('');
    try {
      await claimAdminPasscode(trimmed);
      setAuthMode('claimed');
      setIsAuthenticated(true);
      await fetchOrders(trimmed);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not set admin password.');
    } finally {
      setIsVerifying(false);
    }
  };

  const verifySecret = async (candidate: string) => {
    if (!candidate.trim()) return;
    setIsVerifying(true);
    setAuthError('');
    try {
      const response = await fetch(`${API_BASE_URL}/admin/verify`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: candidate }),
      });
      if (!response.ok) {
        const failure = (await response.json().catch(() => ({}))) as { detail?: string };
        setAuthError(failure.detail || 'Invalid admin key.');
        setIsAuthenticated(false);
        return;
      }
      setIsAuthenticated(true);
      await fetchOrders(candidate);
    } catch {
      setAuthError('Unable to reach backend server.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleTestTelegram = async () => {
    setIsSendingTest(true);
    setTestNotice(null);
    setActionError(null);
    try {
      const res = await sendTestTelegramNotification(secret);
      setTestNotice(`Test Telegram alert delivered via ${res.delivery}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Telegram test failed.');
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = testEmailAddress.trim();
    if (!cleaned) {
      setActionError('Enter a recipient email address to send a test email.');
      return;
    }
    setIsSendingTestEmail(true);
    setTestNotice(null);
    setActionError(null);
    try {
      const res = await sendTestEmailNotification(secret, cleaned, testEmailTemplate);
      setTestNotice(
        `Test ${res.template === 'order-shipped' ? 'shipping' : 'order receipt'} email sent to ${cleaned} from ${res.from}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Test email delivery failed.');
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const handleLiveTestPromoAction = async (
    action: 'generate' | 'save' | 'disable',
    overrideAutoDisable?: boolean
  ) => {
    setIsSavingPromo(true);
    setTestNotice(null);
    setActionError(null);
    try {
      const next = await updateAdminLiveTestPromo(secret, {
        action,
        ...(action === 'save' ? { code: promoCodeDraft.trim().toUpperCase(), enabled: true } : {}),
        targetCents: 50,
        autoDisableAfterUse: overrideAutoDisable ?? promoAutoDisable,
      });
      syncPromoState(next);
      if (action === 'disable') {
        setTestNotice('Live payment test discount code disabled.');
      } else if (next.code) {
        setTestNotice(
          `Live payment test code ${next.code} is active — sets checkout total to $${(next.targetCents / 100).toFixed(2)}.`
        );
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update test discount code.');
    } finally {
      setIsSavingPromo(false);
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setActionError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Secret': secret,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) throw new Error('Failed to update status.');
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, status: nextStatus } : o))
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleSaveTracking = async (orderId: string) => {
    const trackingNumber = (trackingDrafts[orderId] || '').trim();
    if (!trackingNumber) return;
    setActionError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}/tracking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Secret': secret,
        },
        body: JSON.stringify({ trackingNumber }),
      });
      if (!response.ok) throw new Error('Failed to save tracking number.');
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, trackingNumber } : o))
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Tracking save failed.');
    }
  };

  const handleArchiveToggle = async (orderId: string, archived: boolean) => {
    setActionError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}/archive`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Secret': secret,
        },
        body: JSON.stringify({ archived: !archived }),
      });
      if (!response.ok) throw new Error('Failed to archive order.');
      setOrders((prev) =>
        prev.map((o) => (o.orderId === orderId ? { ...o, archived: !archived } : o))
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Archive failed.');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setActionError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}`, {
        method: 'DELETE',
        headers: { 'X-Admin-Secret': secret },
      });
      if (!response.ok) throw new Error('Failed to delete order.');
      setOrders((prev) => prev.filter((o) => o.orderId !== orderId));
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleDownloadArtwork = async (order: AdminOrder) => {
    if (!order.imageUrl) return;
    setDownloadingId(order.orderId);
    setActionError(null);
    try {
      await downloadAdminArtwork(secret, order.imageUrl, order.orderId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Artwork download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleExportPrintSheet = async (order: AdminOrder) => {
    if (!order.imageUrl) return;
    setPrintingId(order.orderId);
    setActionError(null);
    try {
      const blob = await fetchAdminArtworkBlob(secret, order.imageUrl, order.orderId);
      const firstItem = order.items?.[0];
      await generatePrintReadySheet(blob, {
        orderId: order.orderId,
        customerName: order.shipping?.fullName || 'Customer',
        sizeId: firstItem?.size || 'medium',
        sheetCount: Number(firstItem?.quantity || 1),
        styleId: order.styleId,
      });
      setTestNotice(`300 DPI print sheet exported for ${order.orderId}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Print sheet generation failed.');
    } finally {
      setPrintingId(null);
    }
  };

  if (!isAuthenticated) {
    const isSetupMode = authMode === 'unclaimed';
    return (
      <main className="max-w-md mx-auto px-4 py-16 sm:py-20">
        <div className="bg-white border-2 border-[#1F1815] shadow-[5px_5px_0_0_#1F1815] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="w-11 h-11 rounded-xl bg-[#FFC83D] border-2 border-[#1F1815] text-[#1F1815] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-stone-900">
              {isSetupMode ? 'Set Fulfillment Portal password' : 'Fulfillment portal'}
            </h1>
            <p className="text-sm text-stone-600 mt-1">
              {authMode === 'loading'
                ? 'Checking fulfillment portal access...'
                : isSetupMode
                  ? 'Create a password to unlock your PawPeel order dashboard (or set ADMIN_SECRET in Settings > Secrets anytime).'
                  : 'Enter your PawPeel admin key to manage print orders, tracking, and Telegram alerts.'}
            </p>
          </div>
          {authMode !== 'loading' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isSetupMode) {
                  void handleClaimPassword();
                } else {
                  void verifySecret(secret);
                }
              }}
              className="space-y-3.5"
            >
              <input
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder={isSetupMode ? 'New admin password (min 8 chars)' : 'Admin secret key'}
                aria-label={isSetupMode ? 'New admin password' : 'Admin secret key'}
                autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 rounded-xl focus:outline-none focus:border-[#1F1815] min-h-[44px]"
              />
              {isSetupMode && (
                <input
                  type="password"
                  value={confirmSecret}
                  onChange={(e) => setConfirmSecret(e.target.value)}
                  placeholder="Confirm admin password"
                  aria-label="Confirm admin password"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 rounded-xl focus:outline-none focus:border-[#1F1815] min-h-[44px]"
                />
              )}
              {authError && <p className="text-xs font-medium text-red-600">{authError}</p>}
              <button
                type="submit"
                disabled={isVerifying}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#18181B] hover:bg-stone-800 rounded-xl transition-colors inline-flex items-center justify-center gap-2 min-h-[46px]"
              >
                {isVerifying ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isSetupMode ? (
                  'Create password & open portal'
                ) : (
                  'Sign in'
                )}
              </button>
            </form>
          )}
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-semibold text-stone-500 hover:text-stone-900 inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to store
          </button>
        </div>
      </main>
    );
  }

  const visibleOrders = orders.filter((o) => (showArchived ? Boolean(o.archived) : !o.archived));
  const totalRevenue = orders
    .filter((o) => !o.archived)
    .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900">
            Order fulfillment
          </h1>
          <p className="text-sm text-stone-600 mt-1 tabular-nums">
            {orders.filter((o) => !o.archived).length} active orders · ${totalRevenue.toFixed(2)}{' '}
            gross volume
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isSendingTest}
            onClick={() => void handleTestTelegram()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-stone-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {isSendingTest ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Bell className="w-3.5 h-3.5" />
            )}
            Test Telegram Alert
          </button>

          <div className="inline-flex p-1 bg-stone-100 rounded-lg">
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                !showArchived ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setShowArchived(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                showArchived ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
              }`}
            >
              Archived
            </button>
          </div>
          <button
            type="button"
            onClick={() => void fetchOrders(secret)}
            className="p-2 text-stone-700 bg-white border border-stone-200 hover:border-stone-400 rounded-lg"
            aria-label="Refresh orders"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingOrders ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Connected Services Overview */}
      {health && (
        <div className="space-y-3">
          <div className="bg-white border border-stone-200 rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-stone-700">
              <span>
                <strong className="text-stone-900">Firebase:</strong>{' '}
                {health.firebaseConnected ? (
                  <span className="text-emerald-700 font-semibold">
                    Connected ({health.firebaseProjectId})
                  </span>
                ) : (
                  <span className="text-amber-700 font-semibold">Key refresh needed</span>
                )}
              </span>
              <span>
                <strong className="text-stone-900">Stripe:</strong>{' '}
                {health.stripeMode === 'live'
                  ? 'Live'
                  : health.stripeMode === 'test'
                    ? 'Test mode'
                    : 'Preview mode'}
              </span>
              <span>
                <strong className="text-stone-900">Telegram:</strong>{' '}
                {health.telegramMode === 'direct' ? 'Connected' : 'Not configured'}
              </span>
              <span>
                <strong className="text-stone-900">Resend Email:</strong>{' '}
                {health.resendConfigured ? 'Connected' : 'Not configured'}
              </span>
              <span>
                <strong className="text-stone-900">Gemini:</strong>{' '}
                {health.geminiConfigured ? 'Ready' : 'Check secret'}
              </span>
              <span>
                <strong className="text-stone-900">Meta CAPI:</strong>{' '}
                {health.metaCapiConfigured ? (
                  <span className="text-emerald-700 font-semibold">Connected</span>
                ) : (
                  'Pixel only'
                )}
              </span>
              <span>
                <strong className="text-stone-900">TikTok Events:</strong>{' '}
                {health.tiktokEventsConfigured ? (
                  <span className="text-emerald-700 font-semibold">Connected</span>
                ) : (
                  'Pixel only'
                )}
              </span>
            </div>
            <span className="font-mono text-stone-500 truncate max-w-xs">{health.railwayUrl}</span>
          </div>

          {!health.firebaseConnected && health.firebaseError && (
            <div className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Firebase database &amp; storage key needs refresh</p>
                <p className="text-amber-800 leading-relaxed">{health.firebaseError}</p>
              </div>
            </div>
          )}

          {/* Branded Customer Email Test (Resend) */}
          <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FFFBE6] border border-stone-300 text-[#1F1815] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-stone-900">
                    Test PawPeel customer email
                  </h2>
                  <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                    Sends a PawPeel-branded receipt or shipping email from{' '}
                    <code className="font-mono text-stone-900">official@updates.pawpeel.com</code>{' '}
                    (Stripe auto-receipts are disabled on checkout so personal LLC contact info is
                    not exposed).
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleTestEmail(e)}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="email"
                required
                value={testEmailAddress}
                onChange={(e) => setTestEmailAddress(e.target.value)}
                placeholder="Recipient email (e.g. you@example.com)"
                aria-label="Test email recipient address"
                className="flex-1 px-3.5 py-2 text-sm bg-[#FAFAF8] border border-stone-300 rounded-xl focus:outline-none focus:border-[#1F1815] min-h-[40px]"
              />
              <select
                value={testEmailTemplate}
                onChange={(e) =>
                  setTestEmailTemplate(
                    e.target.value === 'order-shipped' ? 'order-shipped' : 'order-confirmation'
                  )
                }
                aria-label="Test email template"
                className="px-3 py-2 text-xs font-semibold bg-[#FAFAF8] border border-stone-300 rounded-xl focus:outline-none focus:border-[#1F1815] min-h-[40px]"
              >
                <option value="order-confirmation">Order Receipt &amp; Confirmation</option>
                <option value="order-shipped">Order Shipped</option>
              </select>
              <button
                type="submit"
                disabled={isSendingTestEmail || !health.resendConfigured}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-stone-800 disabled:opacity-50 rounded-xl transition-colors min-h-[40px] whitespace-nowrap"
              >
                {isSendingTestEmail ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Mail className="w-3.5 h-3.5" />
                )}
                Send test email
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Live Payment Test Discount Code ($0.50 Stripe Minimum) */}
      {liveTestPromo && (
        <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFF3CD] border border-amber-300 text-[#1F1815] flex items-center justify-center shrink-0">
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-stone-900">
                  Live payment test code (${(liveTestPromo.targetCents / 100).toFixed(2)} checkout)
                </h2>
                <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                  Drops any checkout total (sheets + optional digital pack) to{' '}
                  <strong className="text-stone-900">$0.50</strong> — the lowest live USD charge
                  Stripe allows. Kept strictly server-side and never listed in the storefront.
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center self-start sm:self-center px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap ${
                liveTestPromo.enabled
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-stone-100 text-stone-600 border border-stone-200'
              }`}
            >
              {liveTestPromo.enabled
                ? liveTestPromo.source === 'env'
                  ? 'Active (Secret)'
                  : 'Active'
                : 'Disabled'}
            </span>
          </div>

          {liveTestPromo.source === 'env' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAFAF8] border border-stone-200 px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-stone-600">Secret code:</span>
                <code className="font-mono font-bold text-sm text-stone-900">
                  {liveTestPromo.code}
                </code>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!liveTestPromo.code) return;
                    navigator.clipboard?.writeText(liveTestPromo.code);
                    setCopiedTestCode(true);
                    setTimeout(() => setCopiedTestCode(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-stone-300 hover:border-stone-500 rounded-lg text-stone-800"
                >
                  {copiedTestCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy code
                    </>
                  )}
                </button>
                <span className="text-stone-500">
                  Managed via <code className="font-mono">LIVE_TEST_PROMO_CODE</code>
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLiveTestPromoAction('save');
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <input
                  type="text"
                  value={promoCodeDraft}
                  onChange={(e) => setPromoCodeDraft(e.target.value.toUpperCase())}
                  placeholder="Enter custom code or click Generate"
                  aria-label="Live payment test discount code"
                  maxLength={32}
                  className="flex-1 px-3.5 py-2 text-sm font-mono uppercase bg-[#FAFAF8] border border-stone-300 rounded-xl focus:outline-none focus:border-[#1F1815] min-h-[40px]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSavingPromo}
                    onClick={() => void handleLiveTestPromoAction('generate')}
                    className="px-3.5 py-2 text-xs font-bold text-[#1F1815] bg-[#FFC83D] hover:bg-[#f5bc2c] border border-[#1F1815] rounded-xl transition-colors disabled:opacity-60 min-h-[40px] whitespace-nowrap"
                  >
                    Generate $0.50 code
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingPromo || !promoCodeDraft.trim()}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-stone-800 rounded-xl transition-colors disabled:opacity-50 min-h-[40px] whitespace-nowrap"
                  >
                    {liveTestPromo.enabled ? 'Save & keep active' : 'Save & enable'}
                  </button>
                  {liveTestPromo.enabled && liveTestPromo.code && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(liveTestPromo.code || '');
                          setCopiedTestCode(true);
                          setTimeout(() => setCopiedTestCode(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-stone-300 hover:border-stone-500 rounded-xl text-stone-800 min-h-[40px]"
                      >
                        {copiedTestCode ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isSavingPromo}
                        onClick={() => void handleLiveTestPromoAction('disable')}
                        className="px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors disabled:opacity-60 min-h-[40px]"
                      >
                        Disable
                      </button>
                    </>
                  )}
                </div>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoAutoDisable}
                    onChange={(e) => setPromoAutoDisable(e.target.checked)}
                    className="h-4 w-4 accent-[#18181B] rounded"
                  />
                  <span>Auto-disable automatically after 1 paid test order</span>
                </label>
                {liveTestPromo.code && (
                  <span className="tabular-nums text-stone-500">
                    Paid test uses: {liveTestPromo.useCount}
                  </span>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {testNotice && (
        <div className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {testNotice}
        </div>
      )}

      {actionError && (
        <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {actionError}
        </div>
      )}

      {visibleOrders.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-sm text-stone-500">
          {isLoadingOrders ? 'Loading orders...' : 'No orders in this view.'}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => (
            <div
              key={order.orderId}
              className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
            >
              <div className="flex items-start gap-4 min-w-0">
                {order.imageUrl ? (
                  <img
                    src={order.imageUrl}
                    alt={`Order ${order.orderId} sticker`}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-xl bg-[#F3F1EC] p-1.5 object-contain border border-stone-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-stone-100 shrink-0" />
                )}

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-stone-900">
                      {order.orderId}
                    </span>
                    <span className="text-xs text-stone-500 tabular-nums">
                      · ${(Number(order.total) || 0).toFixed(2)}
                    </span>
                    {order.promoCode && (
                      <span className="text-xs text-emerald-700 font-medium">
                        · Promo {order.promoCode}
                      </span>
                    )}
                    {order.referralSource && (
                      <span className="text-xs text-stone-500">· Ref {order.referralSource}</span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-stone-900">
                    {order.shipping?.fullName || 'Customer'} ({order.shipping?.email || 'no email'})
                  </p>
                  <p className="text-xs text-stone-500">
                    {order.shipping?.address} {order.shipping?.address2}, {order.shipping?.city},{' '}
                    {order.shipping?.state} {order.shipping?.zip}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <select
                  aria-label={`Order ${order.orderId} status`}
                  value={order.status || 'pending'}
                  onChange={(e) => void handleStatusChange(order.orderId, e.target.value)}
                  className="px-3 py-2 text-xs font-semibold border border-stone-300 rounded-lg bg-white text-stone-900"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder="Tracking #"
                    value={trackingDrafts[order.orderId] ?? order.trackingNumber ?? order.trackingReference ?? ''}
                    onChange={(e) =>
                      setTrackingDrafts((prev) => ({
                        ...prev,
                        [order.orderId]: e.target.value,
                      }))
                    }
                    className="w-32 px-2.5 py-2 text-xs font-mono border border-stone-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveTracking(order.orderId)}
                    title="Save tracking number"
                    className="p-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg"
                  >
                    <Truck className="w-3.5 h-3.5" />
                  </button>
                </div>

                {order.imageUrl && (
                  <>
                    <button
                      type="button"
                      disabled={printingId === order.orderId}
                      onClick={() => void handleExportPrintSheet(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#1F1815] bg-[#FFC83D] border-2 border-[#1F1815] hover:bg-[#f5bc28] rounded-lg disabled:opacity-60 whitespace-nowrap"
                    >
                      {printingId === order.orderId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Printer className="w-3.5 h-3.5" />
                      )}
                      Print Sheet (300 DPI)
                    </button>
                    <button
                      type="button"
                      disabled={downloadingId === order.orderId}
                      onClick={() => void handleDownloadArtwork(order)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-stone-800 bg-white border border-stone-300 hover:border-stone-500 rounded-lg disabled:opacity-60"
                    >
                      {downloadingId === order.orderId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Raw PNG
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void handleArchiveToggle(order.orderId, Boolean(order.archived))}
                  title={order.archived ? 'Unarchive order' : 'Archive order'}
                  className="p-2 text-stone-600 hover:text-stone-900 border border-stone-200 rounded-lg"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>

                {confirmDeleteId === order.orderId ? (
                  <button
                    type="button"
                    onClick={() => void handleDeleteOrder(order.orderId)}
                    className="px-2.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                  >
                    Confirm delete
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(order.orderId)}
                    title="Delete order"
                    className="p-2 text-stone-400 hover:text-red-600 border border-stone-200 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
};
