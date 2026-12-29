import React, { useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  Trash2,
  Truck,
} from 'lucide-react';
import { API_BASE_URL } from '../services/apiConfig';
import {
  downloadAdminArtwork,
  fetchAdminArtworkBlob,
  fetchAdminIntegrations,
  sendTestTelegramNotification,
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
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);

  const fetchOrders = async (adminKey: string) => {
    setIsLoadingOrders(true);
    setActionError(null);
    try {
      const [ordersResp, integrationStatus] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/orders`, {
          headers: { 'X-Admin-Secret': adminKey },
        }),
        fetchAdminIntegrations(adminKey).catch(() => null),
      ]);
      if (!ordersResp.ok) throw new Error(`Failed to fetch orders (${ordersResp.status})`);
      const data = await ordersResp.json();
      setOrders(Array.isArray(data.orders) ? data.orders : Array.isArray(data) ? data : []);
      if (integrationStatus) {
        setHealth(integrationStatus);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setIsLoadingOrders(false);
    }
  };

  const verifySecret = async (candidate: string) => {
    if (!candidate.trim()) return;
    setIsVerifying(true);
    setAuthError('');
    try {
      const response = await fetch(`${API_BASE_URL}/admin/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: candidate }),
      });
      if (!response.ok) {
        setAuthError('Invalid admin key.');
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
    return (
      <main className="max-w-md mx-auto px-4 py-20">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 space-y-5">
          <div className="w-11 h-11 rounded-xl bg-stone-100 text-stone-800 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-stone-900">Fulfillment portal</h1>
            <p className="text-sm text-stone-600 mt-1">
              Enter your PawPeel admin key to manage print orders, tracking, and Telegram alerts.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verifySecret(secret);
            }}
            className="space-y-4"
          >
            <input
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Admin secret key"
              aria-label="Admin secret key"
              className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
            />
            {authError && <p className="text-xs font-medium text-red-600">{authError}</p>}
            <button
              type="submit"
              disabled={isVerifying}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#18181B] hover:bg-stone-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2"
            >
              {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Sign in'}
            </button>
          </form>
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
        <div className="bg-white border border-stone-200 rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-stone-700">
            <span>
              <strong className="text-stone-900">Backend:</strong>{' '}
              {health.railwayHealthy ? 'Connected' : 'Unreachable'}
            </span>
            <span>
              <strong className="text-stone-900">Telegram:</strong>{' '}
              {health.telegramMode === 'direct'
                ? 'Direct Bot API'
                : health.telegramMode === 'railway-relay'
                  ? 'Connected via Railway'
                  : 'Not configured'}
            </span>
            <span>
              <strong className="text-stone-900">Stripe:</strong>{' '}
              {health.stripeConfigured ? 'Live' : 'Unavailable'}
            </span>
            <span>
              <strong className="text-stone-900">Resend & Gemini:</strong>{' '}
              {health.resendConfigured && health.geminiConfigured ? 'Ready' : 'Check env'}
            </span>
          </div>
          <span className="font-mono text-stone-500 truncate max-w-xs">{health.railwayUrl}</span>
        </div>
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
