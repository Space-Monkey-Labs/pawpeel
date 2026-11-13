import React, { useState, useEffect } from 'react'
import { ArrowLeft, RefreshCw, LogOut, Shield, ShieldCheck, Download, Search, CheckCircle, Clock, Truck, ChevronRight, X, Loader2, Archive, Trash2 } from 'lucide-react'
import { API_BASE_URL } from '../services/apiConfig'

const AdminDashboard = ({ onBack }) => {
  const [passcode, setPasscode] = useState('')
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [orders, setOrders] = useState([])
  const [metrics, setMetrics] = useState({ totalSales: 0, pending: 0, printing: 0, shipped: 0 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [viewMode, setViewMode] = useState('active') // 'active' | 'archived'
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [updatingStatus, setUpdatingStatus] = useState(null)
  const [authChecking, setAuthChecking] = useState(false)
  const [showExportPanel, setShowExportPanel] = useState(false)
  const [segment, setSegment] = useState('all')
  const [copySuccess, setCopySuccess] = useState(false)

  useEffect(() => {
    const savedSecret = sessionStorage.getItem('admin_secret')
    if (savedSecret) {
      verifyAndLoad(savedSecret)
    }
  }, [])

  const verifyAndLoad = async (secret) => {
    setAuthChecking(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE_URL}/admin/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: secret })
      })

      if (response.ok) {
        setIsAuthorized(true)
        sessionStorage.setItem('admin_secret', secret)
        fetchOrders(secret)
      } else {
        sessionStorage.removeItem('admin_secret')
        setError('Invalid passcode')
      }
    } catch (err) {
      console.error(err)
      setError('Connection failed. Is the backend running?')
    } finally {
      setAuthChecking(false)
    }
  }

  const handleLogin = (e) => {
    e.preventDefault()
    if (!passcode) return
    verifyAndLoad(passcode)
  }

  const fetchOrders = async (secret) => {
    const activeSecret = secret || sessionStorage.getItem('admin_secret')
    if (!activeSecret) return

    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders`, {
        headers: { 'X-Admin-Secret': activeSecret }
      })

      if (response.ok) {
        const data = await response.json()
        setOrders(data.orders || [])
        setMetrics(data.metrics || { totalSales: 0, pending: 0, printing: 0, shipped: 0 })
      } else {
        const errText = await response.text()
        setError(`Failed to load orders: ${errText}`)
      }
    } catch (err) {
      console.error(err)
      setError('Failed to fetch orders from server.')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateStatus = async (orderId, newStatus) => {
    const activeSecret = sessionStorage.getItem('admin_secret')
    if (!activeSecret) return

    setUpdatingStatus(orderId)
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Secret': activeSecret
        },
        body: JSON.stringify({ status: newStatus })
      })

      if (response.ok) {
        // Refresh details view if open
        if (selectedOrder && selectedOrder.orderId === orderId) {
          setSelectedOrder(prev => ({ ...prev, status: newStatus }))
        }
        await fetchOrders(activeSecret)
      } else {
        const errText = await response.text()
        alert(`Failed to update status: ${errText}`)
      }
    } catch (err) {
      console.error(err)
      alert('Error updating order status.')
    } finally {
      setUpdatingStatus(null)
    }
  }

  const saveTracking = async () => {
    setUpdatingStatus(selectedOrder.orderId)
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${selectedOrder.orderId}/tracking`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Secret': sessionStorage.getItem('admin_secret') },
        body: JSON.stringify({ trackingReference: selectedOrder.trackingReference || '', trackingUrl: selectedOrder.trackingUrl || '' })
      })
      if (!response.ok) throw new Error((await response.json()).detail || 'Could not save tracking')
      await fetchOrders()
      alert('Tracking details saved.')
    } catch (error) { alert(error.message) }
    finally { setUpdatingStatus(null) }
  }

  const handleToggleArchive = async (orderId, currentArchiveState) => {
    const activeSecret = sessionStorage.getItem('admin_secret')
    if (!activeSecret) return

    setUpdatingStatus(orderId)
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}/archive`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Secret': activeSecret
        },
        body: JSON.stringify({ archived: !currentArchiveState })
      })

      if (response.ok) {
        if (selectedOrder && selectedOrder.orderId === orderId) {
          setSelectedOrder(prev => ({ ...prev, archived: !currentArchiveState }))
        }
        await fetchOrders(activeSecret)
      } else {
        const errText = await response.text()
        alert(`Failed to update archive status: ${errText}`)
      }
    } catch (err) {
      console.error(err)
      alert('Error updating archive status.')
    } finally {
      setUpdatingStatus(null)
    }
  }

  const handleDeleteOrder = async (orderId) => {
    const activeSecret = sessionStorage.getItem('admin_secret')
    if (!activeSecret) return

    if (!window.confirm(`Are you sure you want to PERMANENTLY delete order ${orderId}? This cannot be undone.`)) {
      return
    }

    setUpdatingStatus(orderId)
    try {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}`, {
        method: 'DELETE',
        headers: {
          'X-Admin-Secret': activeSecret
        }
      })

      if (response.ok) {
        setSelectedOrder(null)
        await fetchOrders(activeSecret)
      } else {
        const errText = await response.text()
        alert(`Failed to delete order: ${errText}`)
      }
    } catch (err) {
      console.error(err)
      alert('Error deleting order.')
    } finally {
      setUpdatingStatus(null)
    }
  }

  const handleLogout = () => {
    sessionStorage.removeItem('admin_secret')
    setIsAuthorized(false)
    setOrders([])
    setPasscode('')
  }

  const formatDate = (isoStr) => {
    if (!isoStr) return '-'
    try {
      const d = new Date(isoStr)
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    } catch (e) {
      return isoStr
    }
  }

  const filteredOrders = orders.filter(order => {
    const matchesSearch = 
      order.orderId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.shipping.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.shipping.email.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesStatus = statusFilter === 'all' || order.status === statusFilter

    // Filter by active vs archived
    const isOrderArchived = order.archived === true
    const matchesViewMode = viewMode === 'archived' ? isOrderArchived : !isOrderArchived

    return matchesSearch && matchesStatus && matchesViewMode
  })

  const getSegmentedData = () => {
    // Group orders by email
    const customerMap = {};
    orders.forEach(order => {
      const email = order.shipping?.email;
      if (!email) return;
      
      if (!customerMap[email]) {
        customerMap[email] = {
          email: email,
          fullName: order.shipping?.fullName || 'Customer',
          totalSpent: 0,
          orderCount: 0,
          statuses: new Set(),
        };
      }
      customerMap[email].totalSpent += parseFloat(order.total || 0);
      customerMap[email].orderCount += 1;
      customerMap[email].statuses.add(order.status || 'pending');
    });

    const customers = Object.values(customerMap);

    // Apply segment filter
    let filteredCustomers = [];
    if (segment === 'all') {
      filteredCustomers = customers;
    } else if (segment === 'pending') {
      filteredCustomers = customers.filter(c => c.statuses.has('pending') || c.statuses.has('printing'));
    } else if (segment === 'shipped') {
      filteredCustomers = customers.filter(c => c.statuses.has('shipped'));
    } else if (segment === 'repeat') {
      filteredCustomers = customers.filter(c => c.orderCount > 1);
    } else if (segment === 'high_spenders') {
      filteredCustomers = customers.filter(c => c.totalSpent >= 30.0);
    }

    return filteredCustomers;
  };

  const copyEmails = () => {
    const data = getSegmentedData();
    const emailList = data.map(c => c.email).join(', ');
    navigator.clipboard.writeText(emailList);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const downloadCSV = () => {
    const data = getSegmentedData();
    const headers = ['Email', 'Full Name', 'Total Spent ($)', 'Order Count'];
    const rows = data.map(c => [
      c.email,
      c.fullName,
      c.totalSpent.toFixed(2),
      c.orderCount
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `pawpeel_emails_${segment}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Login view
  if (!isAuthorized) {
    return (
      <div className="max-w-md mx-auto py-16 px-4">
        <div className="bg-white dark:bg-slate-800 rounded-custom border-4 border-black shadow-hard p-8 text-center -rotate-1">
          <div className="w-16 h-16 bg-primary rounded-full border-4 border-black flex items-center justify-center mx-auto mb-6 shadow-md">
            <Shield className="w-8 h-8 text-white animate-pulse" />
          </div>
          
          <h2 className="text-3xl font-display font-black text-slate-900 dark:text-white uppercase mb-2">
            Admin Portal
          </h2>
          <p className="text-slate-600 dark:text-slate-300 font-bold mb-6">
            Enter the admin passcode to access order history & fulfillment
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              placeholder="Enter passcode"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="w-full px-5 py-3 border-4 border-black rounded-sticker font-bold text-center focus:outline-none dark:bg-slate-700 dark:text-white"
              required
            />
            {error && (
              <p className="text-red-500 font-black text-sm uppercase">{error}</p>
            )}
            <div className="flex gap-4">
              <button
                type="button"
                onClick={onBack}
                className="btn-secondary w-1/2 flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" />
                Exit
              </button>
              <button
                type="submit"
                disabled={authChecking}
                className="btn-primary w-1/2 flex items-center justify-center gap-2"
              >
                {authChecking ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    Enter
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 relative z-10 pt-28">
      <div className="bg-white dark:bg-slate-800 rounded-custom border-4 border-black shadow-hard p-6 md:p-10 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-secondary to-kawaii"></div>
        <div className="space-y-8">
      {/* Header / Nav */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-4 border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-4xl font-display font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-3">
            Admin Panel 🐾
          </h2>
          <p className="text-slate-600 dark:text-slate-300 font-bold">
            Fulfill orders, download assets, and trigger shipping emails
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowExportPanel(!showExportPanel)}
            className={`btn-secondary flex items-center gap-2 h-12 transition-all ${
              showExportPanel ? 'bg-secondary text-black shadow-none translate-y-[2px]' : ''
            }`}
            title="Export customer emails"
          >
            <Download className="w-5 h-5" />
            Export Emails
          </button>
          <button
            onClick={() => fetchOrders()}
            disabled={loading}
            className="w-12 h-12 bg-white dark:bg-slate-700 border-4 border-black rounded-sticker flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors shadow-hard active:translate-y-[2px] active:shadow-none"
            title="Refresh data"
          >
            <RefreshCw className={`w-5 h-5 text-black dark:text-white ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleLogout}
            className="btn-secondary flex items-center gap-2 h-12"
          >
            <LogOut className="w-5 h-5" />
            Logout
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-emerald-100 p-5 rounded-sticker border-4 border-black shadow-hard text-emerald-900 -rotate-1">
          <span className="text-xs font-black uppercase tracking-wider block opacity-75">Total Sales</span>
          <span className="text-2xl font-display font-black block">${metrics.totalSales.toFixed(2)}</span>
        </div>
        <div className="bg-amber-100 p-5 rounded-sticker border-4 border-black shadow-hard text-amber-900 rotate-1">
          <span className="text-xs font-black uppercase tracking-wider block opacity-75">Pending</span>
          <span className="text-2xl font-display font-black block">{metrics.pending}</span>
        </div>
        <div className="bg-blue-100 p-5 rounded-sticker border-4 border-black shadow-hard text-blue-900 -rotate-1">
          <span className="text-xs font-black uppercase tracking-wider block opacity-75">Printing</span>
          <span className="text-2xl font-display font-black block">{metrics.printing}</span>
        </div>
        <div className="bg-purple-100 p-5 rounded-sticker border-4 border-black shadow-hard text-purple-900 rotate-1">
          <span className="text-xs font-black uppercase tracking-wider block opacity-75">Shipped</span>
          <span className="text-2xl font-display font-black block">{metrics.shipped}</span>
        </div>
      </div>

      {/* Email Export Tool (Collapsible) */}
      {showExportPanel && (
        <div className="bg-white dark:bg-slate-800 border-4 border-black rounded-sticker p-6 shadow-hard animate-slide-up mt-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-4 border-black pb-4 mb-4">
            <div>
              <h3 className="font-display font-black text-2xl uppercase tracking-tight text-slate-900 dark:text-white">
                Email Marketing Export
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-xs font-bold mt-1">
                Segment your customer list and download CSV or copy emails directly
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={copyEmails}
                className="px-4 py-2 bg-secondary text-black border-2 border-black rounded-lg font-black text-xs uppercase hover:bg-yellow-300 transition-all shadow-sm active:translate-y-[1px]"
              >
                {copySuccess ? 'Copied! ✓' : 'Copy list'}
              </button>
              <button
                onClick={downloadCSV}
                className="px-4 py-2 bg-primary text-white border-2 border-black rounded-lg font-black text-xs uppercase hover:bg-blue-600 transition-all shadow-sm active:translate-y-[1px]"
              >
                Download CSV
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            {/* Segment Controls */}
            <div className="md:col-span-1 space-y-2">
              <span className="block font-black text-xs uppercase tracking-widest text-slate-400 mb-2">Segments</span>
              {[
                { id: 'all', label: 'All Customers' },
                { id: 'pending', label: 'Active Orders' },
                { id: 'shipped', label: 'Completed Orders' },
                { id: 'repeat', label: 'Repeat Buyers' },
                { id: 'high_spenders', label: 'High Spenders (>$30)' }
              ].map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setSegment(opt.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border-2 font-bold text-sm uppercase transition-colors ${
                    segment === opt.id
                      ? 'border-black bg-slate-100 dark:bg-slate-700 text-black dark:text-white font-black'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Preview List */}
            <div className="md:col-span-3">
              <span className="block font-black text-xs uppercase tracking-widest text-slate-400 mb-2">
                Preview ({getSegmentedData().length} contacts)
              </span>
              <div className="border-4 border-black rounded-xl overflow-hidden max-h-48 overflow-y-auto bg-slate-50 dark:bg-slate-900 custom-scrollbar">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-black border-b-2 border-black uppercase">
                      <th className="p-2">Name</th>
                      <th className="p-2">Email</th>
                      <th className="p-2 text-right">Total Spent</th>
                      <th className="p-2 text-right">Orders</th>
                    </tr>
                  </thead>
                  <tbody className="font-bold">
                    {getSegmentedData().map((cust, i) => (
                      <tr key={i} className="border-b border-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                        <td className="p-2">{cust.fullName}</td>
                        <td className="p-2 font-mono">{cust.email}</td>
                        <td className="p-2 text-right text-emerald-600 dark:text-emerald-400">${cust.totalSpent.toFixed(2)}</td>
                        <td className="p-2 text-right">{cust.orderCount}</td>
                      </tr>
                    ))}
                    {getSegmentedData().length === 0 && (
                      <tr>
                        <td colSpan="4" className="p-4 text-center text-slate-400 font-bold uppercase">
                          No customers in this segment
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter / Search Bar */}
      <div className="flex flex-col lg:flex-row gap-4 items-center justify-between bg-slate-50 dark:bg-slate-900 p-4 border-4 border-black rounded-sticker">
        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto items-center">
          {/* Active vs Archived View Modes */}
          <div className="flex border-4 border-black rounded-sticker overflow-hidden shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setViewMode('active')}
              className={`flex-grow sm:flex-grow-0 px-4 py-2.5 font-black text-xs uppercase transition-colors ${
                viewMode === 'active' 
                  ? 'bg-primary text-white' 
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setViewMode('archived')}
              className={`flex-grow sm:flex-grow-0 px-4 py-2.5 font-black text-xs uppercase border-l-4 border-black transition-colors ${
                viewMode === 'archived' 
                  ? 'bg-primary text-white' 
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Archived
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search orders..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 border-4 border-black rounded-sticker font-bold text-sm focus:outline-none dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 w-full lg:w-auto justify-end">
          {['all', 'pending', 'printing', 'shipped'].map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`
                px-4 py-2 border-2 border-black rounded-full font-black text-xs uppercase transition-all
                ${statusFilter === status
                  ? 'bg-primary text-white shadow-hard'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                }
              `}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="flex flex-col items-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-3" />
          <p className="font-bold text-slate-500">Loading orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-sticker border-4 border-black p-12 text-center text-slate-400">
          <p className="font-display font-black text-xl uppercase mb-1">No Orders Found</p>
          <p className="font-bold text-sm">Try relaxing your search terms or filters</p>
        </div>
      ) : (
        <div className="border-4 border-black rounded-sticker overflow-hidden bg-white dark:bg-slate-800">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white border-b-4 border-black">
                  <th className="p-4 font-display font-black uppercase text-sm">Order ID</th>
                  <th className="p-4 font-display font-black uppercase text-sm">Date</th>
                  <th className="p-4 font-display font-black uppercase text-sm">Customer</th>
                  <th className="p-4 font-display font-black uppercase text-sm">Items</th>
                  <th className="p-4 font-display font-black uppercase text-sm">Total</th>
                  <th className="p-4 font-display font-black uppercase text-sm">Status</th>
                  <th className="p-4 font-display font-black uppercase text-sm text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-black">
                {filteredOrders.map((order) => (
                  <tr key={order.orderId} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                    <td className="p-4 font-mono font-bold text-sm">{order.orderId}</td>
                    <td className="p-4 font-bold text-sm text-slate-500 dark:text-slate-400">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="p-4">
                      <div className="font-bold">{order.shipping.fullName}</div>
                      <div className="text-xs text-slate-500">{order.shipping.email}</div>
                      {(order.referralSource || order.promoCode) && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {order.referralSource && (
                            <span className="bg-purple-100 text-purple-800 text-[10px] font-black px-1.5 py-0.5 rounded border border-purple-800">
                              Ref: @{order.referralSource}
                            </span>
                          )}
                          {order.promoCode && (
                            <span className="bg-green-100 text-green-800 text-[10px] font-black px-1.5 py-0.5 rounded border border-green-800">
                              Code: {order.promoCode}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-4 font-bold text-sm">
                      {order.items.map((item, idx) => (
                        <div key={idx}>
                          {item.unit === 'sheet' ? `${item.quantity} sheets · ${item.stickerSizeInches}-inch · ${item.stickerCount} stickers` : `${item.quantity}x ${item.size}`}
                        </div>
                      ))}
                    </td>
                    <td className="p-4 font-black text-sm">${order.total.toFixed(2)}</td>
                    <td className="p-4">
                      <span className={`
                        inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase border-2 border-black
                        ${order.status === 'pending' ? 'bg-amber-100 text-amber-800' : ''}
                        ${order.status === 'printing' ? 'bg-blue-100 text-blue-800' : ''}
                        ${order.status === 'shipped' ? 'bg-purple-100 text-purple-800' : ''}
                      `}>
                        {order.status === 'pending' && <Clock className="w-3 h-3" />}
                        {order.status === 'printing' && <Loader2 className="w-3 h-3 animate-spin" />}
                        {order.status === 'shipped' && <Truck className="w-3 h-3" />}
                        {order.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="bg-white hover:bg-slate-100 dark:bg-slate-700 dark:hover:bg-slate-600 border-2 border-black rounded-md px-3 py-1.5 font-bold text-xs shadow-[2px_2px_0_0_#000] hover:translate-y-[1px] hover:shadow-none transition-all flex items-center gap-1 shrink-0"
                        >
                          Details
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleToggleArchive(order.orderId, order.archived)}
                          disabled={updatingStatus === order.orderId}
                          className="bg-amber-100 hover:bg-amber-200 border-2 border-black rounded-md p-1.5 text-black shadow-[2px_2px_0_0_#000] hover:translate-y-[1px] hover:shadow-none transition-all shrink-0"
                          title={order.archived ? "Restore to Active" : "Archive Order"}
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details View Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
          <div className="relative bg-white dark:bg-slate-800 border-4 border-black rounded-custom shadow-[8px_8px_0_0_#000] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 animate-scale-up -rotate-1">
            <button
              onClick={() => setSelectedOrder(null)}
              className="absolute top-4 right-4 w-10 h-10 border-4 border-black bg-white hover:bg-secondary rounded-full flex items-center justify-center text-black"
            >
              <X className="w-5 h-5 stroke-[3]" />
            </button>

            <h3 className="text-3xl font-display font-black text-slate-900 dark:text-white uppercase mb-6 pr-10">
              Order {selectedOrder.orderId}
            </h3>

            <div className="grid md:grid-cols-2 gap-8">
              {/* Left Column: Order details */}
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-black uppercase text-slate-400 mb-2">Customer Shipping</h4>
                  {selectedOrder.shipping ? (
                    <div className="font-bold leading-tight">
                      <p className="text-lg font-black">{selectedOrder.shipping.fullName || 'No Name'}</p>
                      <p className="text-slate-500 mb-2">{selectedOrder.shipping.email || 'No Email'}</p>
                      <p>{selectedOrder.shipping.address || 'No Address'}</p>
                      {selectedOrder.shipping.address2 && <p>{selectedOrder.shipping.address2}</p>}
                      <p>
                        {selectedOrder.shipping.city || ''}
                        {selectedOrder.shipping.state ? `, ${selectedOrder.shipping.state}` : ''}
                        {selectedOrder.shipping.zip ? ` ${selectedOrder.shipping.zip}` : ''}
                      </p>
                    </div>
                  ) : (
                    <p className="font-bold text-slate-500">No shipping details provided</p>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-black uppercase text-slate-400 mb-2">Items ordered</h4>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-700 font-bold">
                    {selectedOrder.items.map((item, idx) => (
                      <li key={idx} className="py-2 flex justify-between">
                        <span>{item.unit === 'sheet' ? `${item.quantity} sheets · ${item.stickerSizeInches}-inch · ${item.stickerCount} stickers` : `${item.quantity}x ${item.size} sticker`}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 flex justify-between font-black text-lg border-t-2 border-black">
                    <span>Total Paid:</span>
                    <span>${selectedOrder.total.toFixed(2)}</span>
                  </div>
                  {(selectedOrder.referralSource || selectedOrder.promoCode) && (
                    <div className="mt-3 p-3 bg-slate-100 dark:bg-slate-700 rounded-lg border-2 border-black space-y-1 text-xs font-bold">
                      {selectedOrder.referralSource && (
                        <p className="text-purple-700 dark:text-purple-300">
                          🔗 Influencer Referral: <span className="font-black">@{selectedOrder.referralSource}</span>
                        </p>
                      )}
                      {selectedOrder.promoCode && (
                        <p className="text-emerald-700 dark:text-emerald-300">
                          🎟️ Promo Code Applied: <span className="font-black">{selectedOrder.promoCode}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  {selectedOrder.catalogVersion === 'sheets-v1' && <div className="mb-5 space-y-2">
                    <p className="font-bold">Style: {selectedOrder.styleId} · {selectedOrder.sheetCount} sheets · {selectedOrder.stickerCount} stickers</p>
                    <p className="text-sm">Shipping charged: ${((selectedOrder.pricing?.shippingCents || 0) / 100).toFixed(2)} · Payment: {selectedOrder.paymentStatus}</p>
                    <label className="block text-sm font-bold">Letter-Track reference<input className="block w-full border-2 p-2 text-black" value={selectedOrder.trackingReference || ''} onChange={e => setSelectedOrder(prev => ({ ...prev, trackingReference: e.target.value }))} /></label>
                    <label className="block text-sm font-bold">Letter-Track link<input className="block w-full border-2 p-2 text-black" type="url" value={selectedOrder.trackingUrl || ''} onChange={e => setSelectedOrder(prev => ({ ...prev, trackingUrl: e.target.value }))} /></label>
                    <button disabled={updatingStatus === selectedOrder.orderId} onClick={saveTracking} className="btn-secondary">Save tracking</button>
                    <p className="text-xs">Create the mailing and email updates in Letter-Track, then save its reference here.</p>
                  </div>}
                  <h4 className="text-xs font-black uppercase text-slate-400 mb-3">Update fulfillment status</h4>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleUpdateStatus(selectedOrder.orderId, 'printing')}
                      disabled={updatingStatus === selectedOrder.orderId}
                      className={`
                        flex-grow px-4 py-2.5 border-2 border-black rounded-lg font-black text-xs uppercase transition-all flex items-center justify-center gap-1.5
                        ${selectedOrder.status === 'printing'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-white dark:bg-slate-700 hover:bg-blue-50'
                        }
                      `}
                    >
                      {updatingStatus === selectedOrder.orderId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      Printing
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(selectedOrder.orderId, 'shipped')}
                      disabled={updatingStatus === selectedOrder.orderId}
                      className={`
                        flex-grow px-4 py-2.5 border-2 border-black rounded-lg font-black text-xs uppercase transition-all flex items-center justify-center gap-1.5
                        ${selectedOrder.status === 'shipped'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-white dark:bg-slate-700 hover:bg-purple-50'
                        }
                      `}
                    >
                      {updatingStatus === selectedOrder.orderId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Truck className="w-3.5 h-3.5" />
                      )}
                      Ship & Email
                    </button>
                  </div>
                  {selectedOrder.status !== 'shipped' && (
                    <p className="text-xs font-bold text-slate-400 mt-2">
                      💡 Marking as "shipped" automatically emails the customer confirmation.
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t-2 border-dashed border-slate-200 dark:border-slate-700">
                  <h4 className="text-xs font-black uppercase text-slate-400 mb-3">Order Maintenance</h4>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleToggleArchive(selectedOrder.orderId, selectedOrder.archived)}
                      disabled={updatingStatus === selectedOrder.orderId}
                      className="flex-grow px-4 py-2.5 bg-amber-100 hover:bg-amber-200 text-black border-2 border-black rounded-lg font-black text-xs uppercase transition-all flex items-center justify-center gap-1.5 shadow-[2px_2px_0_0_#000] hover:translate-y-[1px] hover:shadow-none"
                    >
                      <Archive className="w-4 h-4" />
                      {selectedOrder.archived ? "Unarchive" : "Archive"}
                    </button>
                    <button
                      onClick={() => handleDeleteOrder(selectedOrder.orderId)}
                      disabled={updatingStatus === selectedOrder.orderId}
                      className="flex-grow px-4 py-2.5 bg-red-100 hover:bg-red-200 text-red-700 border-2 border-black rounded-lg font-black text-xs uppercase transition-all flex items-center justify-center gap-1.5 shadow-[2px_2px_0_0_#000] hover:translate-y-[1px] hover:shadow-none"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Sticker preview & Download */}
              <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 border-4 border-black rounded-sticker p-6">
                {selectedOrder.imageUrl || selectedOrder.imagePath ? (
                  <>
                    <div className="aspect-square w-full rounded-sticker border-4 border-black overflow-hidden bg-white relative shadow-hard mb-4">
                      <div
                        className="absolute inset-0 opacity-[0.04] pointer-events-none"
                        style={{
                          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
                        }}
                      />
                      {typeof selectedOrder.imageUrl === 'string' && selectedOrder.imageUrl.startsWith('https://') ? (
                        <img
                          src={selectedOrder.imageUrl}
                          alt="Sticker Preview"
                          className="w-full h-full object-contain p-4"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-6 text-center">
                          <p className="font-bold text-sm text-slate-500">Preview unavailable. Download the print file below.</p>
                        </div>
                      )}
                    </div>
                    <a
                      href={`${API_BASE_URL}/admin/download-image?url=${encodeURIComponent(selectedOrder.imagePath || selectedOrder.imageUrl)}&orderId=${selectedOrder.orderId}&secret=${encodeURIComponent(sessionStorage.getItem('admin_secret') || '')}`}
                      download={`order-${selectedOrder.orderId}-sticker.png`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary w-full flex items-center justify-center gap-2 uppercase font-black text-sm"
                    >
                      <Download className="w-4 h-4" />
                      Download Sticker Asset
                    </a>
                  </>
                ) : (
                  <div className="text-center text-slate-400 py-16">
                    <span className="material-symbols-rounded text-5xl block mb-2">image_not_supported</span>
                    <p className="font-bold text-sm uppercase">No preview asset stored</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  )
}

export default AdminDashboard
