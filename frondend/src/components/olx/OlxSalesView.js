import React, { useState, useEffect, useMemo, useCallback } from 'react';
import OlxListingModal from './OlxListingModal';
import MarkSoldModal from './MarkSoldModal';
import olxService from '../../services/olxService';
import {
  TableSkeleton,
  CardSkeleton,
  EmptyState,
  NoSearchResults,
  ErrorState,
  SuccessModal
} from '../common/StateFeedback';

export default function OlxSalesView({ onNavigateTab }) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successInfo, setSuccessInfo] = useState(null);
  const [filterTab, setFilterTab] = useState('all'); // 'all', 'active', 'negotiating', 'sold'
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  
  // Modals
  const [showListingModal, setShowListingModal] = useState(false);
  const [editingListing, setEditingListing] = useState(null);
  const [showMarkSoldModal, setShowMarkSoldModal] = useState(false);
  const [selectedForSold, setSelectedForSold] = useState(null);
  const [syncStatus, setSyncStatus] = useState('Syncing...');
  const [isSyncing, setIsSyncing] = useState(false);

  const fetchListingsData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await olxService.getListings();
      if (data) {
        setListings(data);
        setSyncStatus('Synced just now');
      }
    } catch (err) {
      console.warn('[OlxSalesView] Could not load listings:', err);
      setError({
        message: err.message || 'Unable to sync OLX listings with backend service.',
        fault: !navigator.onLine ? 'network' : (err.response?.status >= 500 ? 'server' : 'client')
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchListingsData();
  }, [fetchListingsData]);

  // Computed KPIs
  const todayStr = new Date().toISOString().split('T')[0];
  const devicesSoldToday = listings.filter(item => 
    item.soldToday || (item.status === 'Sold' && (item.dateSold === todayStr || item.dateSold?.startsWith(todayStr.slice(0, 7))))
  );
  const soldTodayCount = devicesSoldToday.length;
  
  const revenueSoldToday = devicesSoldToday.reduce((acc, curr) => acc + (curr.soldPrice || 0), 0);
  
  // Dynamic expected sales pipeline based on active and negotiating items
  const activeNegotiatingSum = listings
    .filter(item => item.status === 'Active' || item.status === 'Negotiating')
    .reduce((acc, curr) => acc + (curr.expectedPrice || curr.askingPrice || 0), 0);
  const expectedSalesToday = activeNegotiatingSum > 0 ? activeNegotiatingSum : revenueSoldToday;
  
  const totalSalesRealized = listings
    .filter(item => item.status === 'Sold')
    .reduce((acc, curr) => acc + (curr.soldPrice || 0), 0);

  const pendingListingsCount = listings.filter(item => item.status === 'Active' || item.status === 'Negotiating').length;

  // 7-day sales velocity and trajectory computed dynamically from live listings
  const computedWeeklySalesTrend = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const result = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayName = days[d.getDay()];
      const formattedDate = `${d.getDate()} ${months[d.getMonth()]}`;
      const isToday = i === 0;

      const soldOnDay = listings.filter(item => 
        item.status === 'Sold' && (item.dateSold === dateStr || (isToday && item.soldToday))
      );
      const revenue = soldOnDay.reduce((acc, curr) => acc + (curr.soldPrice || 0), 0);
      const salesCount = soldOnDay.length;
      const expected = revenue > 0 ? revenue : (isToday ? activeNegotiatingSum : 0);

      result.push({
        day: isToday ? `${dayName} (Today)` : dayName,
        date: formattedDate,
        salesCount,
        revenue,
        expected
      });
    }
    return result;
  }, [listings, activeNegotiatingSum]);

  // Filter listings
  const filteredListings = listings.filter(item => {
    // Tab filter
    if (filterTab === 'active' && item.status !== 'Active') return false;
    if (filterTab === 'negotiating' && item.status !== 'Negotiating') return false;
    if (filterTab === 'sold' && item.status !== 'Sold') return false;

    // Category filter
    if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;

    // Search query
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      const matchTitle = (item.title || '').toLowerCase().includes(q);
      const matchTag = (item.assetTag || '').toLowerCase().includes(q);
      const matchSerial = (item.serialNumber || '').toLowerCase().includes(q);
      const matchAd = (item.olxAdId || '').toLowerCase().includes(q);
      const matchBuyer = (item.buyerName || '').toLowerCase().includes(q);
      if (!matchTitle && !matchTag && !matchSerial && !matchAd && !matchBuyer) return false;
    }

    return true;
  });

  // Filtered sums for summary KPIs and table footer
  const filteredAskingSum = filteredListings.reduce((sum, item) => sum + (item.askingPrice || 0), 0);
  const filteredExpectedSum = filteredListings.reduce((sum, item) => sum + (item.expectedPrice || 0), 0);
  const filteredSoldSum = filteredListings.reduce((sum, item) => sum + (item.soldPrice || 0), 0);

  // Helper for hardware category icons
  const getCategoryIcon = (category) => {
    switch (category) {
      case 'Laptops': return 'bi-laptop';
      case 'Desktops': return 'bi-pc-display';
      case 'Printers': return 'bi-printer';
      case 'Network': return 'bi-router';
      case 'Peripherals': return 'bi-keyboard';
      default: return 'bi-box-seam';
    }
  };

  // Helper for hardware condition badge
  const getConditionBadge = (condition) => {
    if (!condition) return null;
    const condLower = condition.toLowerCase();
    let typeClass = '';
    let icon = 'bi-tag';
    if (condLower.includes('new')) {
      typeClass = 'like-new';
      icon = 'bi-stars';
    } else if (condLower.includes('grade a') || condLower.includes('refurbished')) {
      typeClass = 'grade-a';
      icon = 'bi-patch-check';
    } else if (condLower.includes('used') || condLower.includes('good')) {
      typeClass = 'used';
      icon = 'bi-clock-history';
    }
    return (
      <span className={`kd-condition-badge ${typeClass}`}>
        <i className={`bi ${icon}`} style={{ fontSize: '10px' }}></i>
        <span>{condition}</span>
      </span>
    );
  };

  // Status badges with live indicator tokens
  const getStatusBadge = (status) => {
    switch (status) {
      case 'Active':
        return (
          <span className="badge rounded-pill px-2.5 py-1.5 d-inline-flex align-items-center gap-1.5" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.3)', fontSize: '11px' }}>
            <span className="kd-live-dot"></span>
            <span className="fw-semibold">Live on OLX</span>
          </span>
        );
      case 'Negotiating':
        return (
          <span className="badge rounded-pill px-2.5 py-1.5 d-inline-flex align-items-center gap-1.5" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)', fontSize: '11px' }}>
            <i className="bi bi-chat-dots-fill"></i>
            <span className="fw-semibold">In Negotiation</span>
          </span>
        );
      case 'Sold':
        return (
          <span className="badge rounded-pill px-2.5 py-1.5 d-inline-flex align-items-center gap-1.5" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#38bdf8', border: '1px solid rgba(59, 130, 246, 0.3)', fontSize: '11px' }}>
            <i className="bi bi-check2-circle"></i>
            <span className="fw-semibold">Sold & Settled</span>
          </span>
        );
      case 'Draft':
        return (
          <span className="badge rounded-pill px-2.5 py-1.5 d-inline-flex align-items-center gap-1.5" style={{ background: 'rgba(148, 163, 184, 0.12)', color: '#94a3b8', border: '1px solid rgba(148, 163, 184, 0.3)', fontSize: '11px' }}>
            <i className="bi bi-pencil-square"></i>
            <span className="fw-semibold">Draft Staged</span>
          </span>
        );
      default:
        return <span className="badge bg-secondary">{status}</span>;
    }
  };

  // Handle Save from Listing Modal (Add or Edit)
  const handleSaveListing = async (listingData) => {
    try {
      if (editingListing && (editingListing.backendId || editingListing.id)) {
        const idToUpdate = editingListing.backendId || editingListing.id;
        const saved = await olxService.updateListing(idToUpdate, listingData);
        setListings(listings.map(item => (item.id === listingData.id || item.backendId === idToUpdate) ? saved : item));
        // Rule 10: Success state
        setSuccessInfo({
          title: 'OLX Listing Synchronized',
          confirmation: `Listing for "${listingData.title}" was updated with Asking Price ₹${Number(listingData.askingPrice).toLocaleString('en-IN')}.`,
          reassurance: 'Ad changes mapped to inventory asset tag and synced with local OLX state.',
          nextSteps: [
            { label: 'Filter Active Listings', icon: 'bi-broadcast', primary: true, action: () => setFilterTab('active') },
            { label: 'View Hardware Inventory', icon: 'bi-laptop', action: () => onNavigateTab('assets') }
          ]
        });
      } else {
        const created = await olxService.createListing(listingData);
        setListings([created, ...listings]);
        // Rule 10: Success state
        setSuccessInfo({
          title: 'OLX Listing Published',
          confirmation: `"${listingData.title}" successfully published for ₹${Number(listingData.askingPrice).toLocaleString('en-IN')}.`,
          reassurance: 'Ad registered with expected floor ₹' + Number(listingData.expectedPrice).toLocaleString('en-IN') + ' and linked to asset ledger.',
          nextSteps: [
            { label: 'View All OLX Listings', icon: 'bi-table', primary: true, action: () => setFilterTab('all') },
            { label: 'Add Another Decommissioned Unit', icon: 'bi-plus-circle', action: () => { setEditingListing(null); setShowListingModal(true); } }
          ]
        });
      }
    } catch (err) {
      console.error('Failed to save listing:', err);
      setError({
        message: err.message || 'Failed to persist OLX listing record.',
        fault: 'server'
      });
    }
    setEditingListing(null);
  };

  // Handle Mark as Sold
  const handleConfirmSold = async (updatedListing) => {
    try {
      if (selectedForSold && (selectedForSold.backendId || selectedForSold.id)) {
        const id = selectedForSold.backendId || selectedForSold.id;
        const saved = await olxService.markSold(id, updatedListing);
        setListings(listings.map(item => (item.id === updatedListing.id || item.backendId === id) ? saved : item));
      } else {
        setListings(listings.map(item => item.id === updatedListing.id ? updatedListing : item));
      }
      // Rule 10: Success state
      setSuccessInfo({
        title: 'Hardware Sale Confirmed',
        confirmation: `Sold "${updatedListing.title}" to ${updatedListing.buyerName || 'Buyer'} for ₹${Number(updatedListing.soldPrice).toLocaleString('en-IN')}.`,
        reassurance: 'Commercial profit delta computed and hardware status locked as Sold (OLX) in central database.',
        nextSteps: [
          { label: 'Inspect Today\'s Sold Filter', icon: 'bi-check-all', primary: true, action: () => setFilterTab('sold') },
          { label: 'View Asset Inventory Ledger', icon: 'bi-laptop', action: () => onNavigateTab('assets') }
        ]
      });
    } catch (err) {
      console.error('Failed to mark sold:', err);
      setError({
        message: err.message || 'Failed to record device sale.',
        fault: 'server'
      });
    }
    setSelectedForSold(null);
  };

  // Trigger manual OLX sync
  const handleTriggerSync = async () => {
    setIsSyncing(true);
    try {
      const data = await olxService.getListings();
      setListings(data);
      setSyncStatus('Just now');
    } catch (err) {
      console.warn('Sync failed:', err);
      setSyncStatus('Offline snapshot');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="py-3 px-2 px-md-4">
      {/* Page Header */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 mb-4">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="badge px-2 py-1" style={{ background: 'var(--kd-surface-2)', color: '#f97316', border: '1px solid rgba(249, 115, 22, 0.3)', fontSize: '11px' }}>
              <i className="bi bi-shop me-1"></i> SECONDARY HARDWARE LIQUIDATION
            </span>
            <span className="text-secondary small font-monospace">• Auto-Sync & Manual Gateway</span>
          </div>
          <h2 className="text-white fw-bold mb-0" style={{ letterSpacing: '-0.5px' }}>
            OLX Device Sales & Revenue Center
          </h2>
          <p className="text-secondary small mb-0 mt-1">
            Directly open OLX, track active listings, monitor asking prices vs expected margins, and record walk-in cash or UPI sales.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="d-flex flex-wrap align-items-center gap-2">
          {/* Direct OLX Quick Launcher */}
          <a 
            href="https://www.olx.in/myads" 
            target="_blank" 
            rel="noreferrer" 
            className="btn btn-outline-warning btn-sm fw-bold d-flex align-items-center gap-2 px-3"
            style={{ borderRadius: '6px', borderColor: '#d97706' }}
            title="Open official OLX Portal in new tab"
          >
            <i className="bi bi-box-arrow-up-right"></i>
            <span>Open OLX Account</span>
          </a>

          {/* Sync OLX Data Button */}
          <button 
            type="button" 
            className="btn btn-dark btn-sm text-secondary border-secondary d-flex align-items-center gap-2 px-3"
            onClick={handleTriggerSync}
            disabled={isSyncing}
          >
            <i className={`bi bi-arrow-repeat ${isSyncing ? 'spin' : ''}`}></i>
            <span>{isSyncing ? 'Syncing...' : 'Sync OLX'}</span>
          </button>

          {/* Add New Listing Button */}
          <button 
            type="button" 
            className="btn btn-primary btn-sm fw-bold d-flex align-items-center gap-2 px-3"
            onClick={() => {
              setEditingListing(null);
              setShowListingModal(true);
            }}
          >
            <i className="bi bi-plus-circle-fill"></i>
            <span>Post New Device to OLX</span>
          </button>
        </div>
      </div>

      {/* Sync Status Banner */}
      <div 
        className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center p-3 mb-4 rounded-3"
        style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}
      >
        <div className="d-flex align-items-center gap-3">
          <div 
            className="rounded-circle d-flex align-items-center justify-content-center"
            style={{ width: '32px', height: '32px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', border: '1px solid rgba(16, 185, 129, 0.3)' }}
          >
            <i className="bi bi-cloud-check-fill"></i>
          </div>
          <div>
            <div className="text-light fw-bold small">OLX Direct Ad Links & Manual Sales Reconciler</div>
            <div className="text-secondary" style={{ fontSize: '11px' }}>
              Connected account: <span className="text-info font-monospace">kothari.distributors.surat@gmail.com</span> • Last synchronized: {syncStatus}
            </div>
          </div>
        </div>
        <div className="mt-2 mt-sm-0">
          <span className="badge bg-black text-secondary border border-dark font-monospace small px-2 py-1">
            API STATUS: <span className="text-success">ONLINE</span>
          </span>
        </div>
      </div>

      {/* Top 5 Executive KPI Cards */}
      {loading ? (
        <div className="mb-4">
          <CardSkeleton count={5} />
        </div>
      ) : (
        <div className="row g-3 mb-4">
          {/* KPI 1: Sold Today */}
          <div className="col-12 col-sm-6 col-xl">
            <div className="card kd-pure-black-card rounded-3 h-100 p-3 kd-card-hover-green">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="text-secondary small fw-bold text-uppercase">Devices Sold Today</span>
                <span 
                  className="badge rounded-circle p-2"
                  style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' }}
                >
                  <i className="bi bi-bag-check-fill"></i>
                </span>
              </div>
              <div className="d-flex align-items-baseline gap-2">
                <span className="fs-3 fw-bold text-white font-monospace">{soldTodayCount}</span>
                <span className="text-secondary small">units</span>
              </div>
              <div className="mt-2 text-success small font-monospace" style={{ fontSize: '11px' }}>
                ₹{revenueSoldToday.toLocaleString('en-IN')} collected today
              </div>
            </div>
          </div>

          {/* KPI 2: Expected Sales Today */}
          <div className="col-12 col-sm-6 col-xl">
            <div className="card kd-pure-black-card rounded-3 h-100 p-3 kd-card-hover-amber">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="text-secondary small fw-bold text-uppercase">Expected Today</span>
                <span 
                  className="badge rounded-circle p-2"
                  style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}
                >
                  <i className="bi bi-bullseye"></i>
                </span>
              </div>
              <div className="d-flex align-items-baseline gap-2">
                <span className="fs-3 fw-bold text-warning font-monospace">₹{expectedSalesToday.toLocaleString('en-IN')}</span>
              </div>
              <div className="mt-2 text-secondary small" style={{ fontSize: '11px' }}>
                Paced at <span className="text-light fw-bold">{expectedSalesToday > 0 ? Math.round((revenueSoldToday / expectedSalesToday) * 100) : 100}%</span> of target
              </div>
            </div>
          </div>

          {/* KPI 3: Total Sales Realized */}
          <div className="col-12 col-sm-6 col-xl">
            <div className="card kd-pure-black-card rounded-3 h-100 p-3 kd-card-hover-blue">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="text-secondary small fw-bold text-uppercase">Total Sales Realized</span>
                <span 
                  className="badge rounded-circle p-2"
                  style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6' }}
                >
                  <i className="bi bi-cash-stack"></i>
                </span>
              </div>
              <div className="d-flex align-items-baseline gap-2">
                <span className="fs-3 fw-bold text-info font-monospace">₹{totalSalesRealized.toLocaleString('en-IN')}</span>
              </div>
              <div className="mt-2 text-secondary small" style={{ fontSize: '11px' }}>
                From decommissioned hardware
              </div>
            </div>
          </div>

          {/* KPI 4: Pending Live Listings */}
          <div className="col-12 col-sm-6 col-xl">
            <div className="card kd-pure-black-card rounded-3 h-100 p-3 kd-card-hover-purple">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="text-secondary small fw-bold text-uppercase">Pending Listings</span>
                <span 
                  className="badge rounded-circle p-2"
                  style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7' }}
                >
                  <i className="bi bi-hourglass-split"></i>
                </span>
              </div>
              <div className="d-flex align-items-baseline gap-2">
                <span className="fs-3 fw-bold text-white font-monospace">{pendingListingsCount}</span>
                <span className="text-secondary small">live ads</span>
              </div>
              <div className="mt-2 text-secondary small" style={{ fontSize: '11px' }}>
                Ready for customer inquiry
              </div>
            </div>
          </div>

          {/* KPI 5: Active Negotiations */}
          <div className="col-12 col-sm-6 col-xl">
            <div className="card kd-pure-black-card rounded-3 h-100 p-3">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="text-secondary small fw-bold text-uppercase">Negotiating Offers</span>
                <span 
                  className="badge rounded-circle p-2"
                  style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}
                >
                  <i className="bi bi-chat-quote-fill"></i>
                </span>
              </div>
              <div className="d-flex align-items-baseline gap-2">
                <span className="fs-3 fw-bold text-white font-monospace">
                  {listings.filter(i => i.status === 'Negotiating').length}
                </span>
                <span className="text-secondary small">active</span>
              </div>
              <div className="mt-2 text-muted small" style={{ fontSize: '11px' }}>
                Customer pickups pending
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sales Velocity Trends Card */}
      <div className="card kd-pure-black-card rounded-3 p-3 p-md-4 mb-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-2 mb-3">
          <div>
            <h5 className="text-white fw-bold mb-0">7-Day OLX Sales & Target Trajectory</h5>
            <p className="text-secondary small mb-0 font-monospace">Daily Realized Revenue (₹) vs Expected Target</p>
          </div>
          <div className="d-flex align-items-center gap-3">
            <div className="d-flex align-items-center gap-2 small font-monospace text-secondary">
              <span style={{ width: '12px', height: '12px', background: '#3b82f6', borderRadius: '2px' }}></span> Realized
            </div>
            <div className="d-flex align-items-center gap-2 small font-monospace text-secondary">
              <span style={{ width: '12px', height: '3px', background: '#eab308' }}></span> Expected
            </div>
          </div>
        </div>

        {/* Trend Bar Chart */}
        <div className="row g-2 align-items-end pt-3" style={{ minHeight: '140px' }}>
          {computedWeeklySalesTrend.map((day, idx) => {
            const maxVal = Math.max(...computedWeeklySalesTrend.map(d => d.revenue), 10000);
            const barHeight = Math.max(12, Math.round((day.revenue / maxVal) * 100));
            const isToday = day.day.includes('Today');

            return (
              <div key={idx} className="col text-center">
                <div className="d-flex flex-column align-items-center justify-content-end" style={{ height: '100px' }}>
                  {day.revenue > 0 && (
                    <span className="text-info font-monospace mb-1" style={{ fontSize: '10px' }}>
                      ₹{(day.revenue / 1000).toFixed(1)}k
                    </span>
                  )}
                  <div 
                    className="w-100 rounded-top"
                    style={{ 
                      height: `${barHeight}%`, 
                      background: isToday ? 'linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%)' : day.revenue > 0 ? '#1e3a8a' : '#1c1917',
                      border: isToday ? '1px solid #60a5fa' : '1px solid #1e293b',
                      transition: 'height 0.3s ease'
                    }}
                    title={`${day.date}: ₹${day.revenue.toLocaleString('en-IN')} (${day.salesCount} sold)`}
                  ></div>
                </div>
                <div className="border-top border-dark mt-2 pt-1">
                  <div className={`font-monospace small ${isToday ? 'text-primary fw-bold' : 'text-secondary'}`} style={{ fontSize: '11px' }}>
                    {day.day}
                  </div>
                  <div className="text-muted" style={{ fontSize: '10px' }}>
                    {day.salesCount} sold
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* OLX Device Listings & Sales Ledger Card */}
      <div className="card kd-pure-black-card overflow-hidden mb-4">
        
        {/* Table Controls & Filter Toolbar */}
        <div className="p-3 p-md-4 border-bottom kd-pure-black-card-header">
          <div className="d-flex flex-column flex-xl-row justify-content-between align-items-stretch align-items-xl-center gap-3">
            
            {/* Left: Title & Live Summary */}
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <h5 className="text-white fw-bold mb-0">OLX Device Sales & Liquidation Ledger</h5>
                <span className="badge font-monospace kd-serial-badge" style={{ fontSize: '11px' }}>
                  {filteredListings.length} {filteredListings.length === 1 ? 'DEVICE' : 'DEVICES'}
                </span>
              </div>
              <div className="text-secondary small font-monospace">
                {filterTab === 'sold' ? (
                  <span>Realized sales revenue: <span className="text-success fw-bold">₹{filteredSoldSum.toLocaleString('en-IN')}</span> across {filteredListings.length} completed transactions</span>
                ) : (
                  <span>Asking pool: <span className="text-info fw-bold">₹{filteredAskingSum.toLocaleString('en-IN')}</span> • Target floor: <span className="text-success fw-bold">₹{filteredExpectedSum.toLocaleString('en-IN')}</span></span>
                )}
              </div>
            </div>

            {/* Middle: Status Filter Tabs */}
            <div className="d-flex flex-wrap align-items-center gap-1 kd-filter-pill-box p-1 rounded-2">
              <button 
                type="button" 
                className={`btn btn-sm px-3 rounded-2 transition-all ${filterTab === 'all' ? 'btn-primary fw-bold text-white shadow-sm' : 'text-secondary border-0 bg-transparent'}`}
                style={{ fontSize: '12px' }}
                onClick={() => setFilterTab('all')}
              >
                All ({listings.length})
              </button>
              <button 
                type="button" 
                className={`btn btn-sm px-3 rounded-2 transition-all d-flex align-items-center gap-1.5 ${filterTab === 'active' ? 'btn-primary fw-bold text-white shadow-sm' : 'text-secondary border-0 bg-transparent'}`}
                style={{ fontSize: '12px' }}
                onClick={() => setFilterTab('active')}
              >
                <span className="kd-live-dot"></span>
                <span>Active ({listings.filter(i => i.status === 'Active').length})</span>
              </button>
              <button 
                type="button" 
                className={`btn btn-sm px-3 rounded-2 transition-all ${filterTab === 'negotiating' ? 'btn-primary fw-bold text-white shadow-sm' : 'text-secondary border-0 bg-transparent'}`}
                style={{ fontSize: '12px' }}
                onClick={() => setFilterTab('negotiating')}
              >
                In Negotiation ({listings.filter(i => i.status === 'Negotiating').length})
              </button>
              <button 
                type="button" 
                className={`btn btn-sm px-3 rounded-2 transition-all d-flex align-items-center gap-1 ${filterTab === 'sold' ? 'btn-primary fw-bold text-white shadow-sm' : 'text-secondary border-0 bg-transparent'}`}
                style={{ fontSize: '12px' }}
                onClick={() => setFilterTab('sold')}
              >
                <i className="bi bi-check2-circle text-success"></i>
                <span>Sold ({listings.filter(i => i.status === 'Sold').length})</span>
              </button>
            </div>

            {/* Right: Category Dropdown & Search */}
            <div className="d-flex flex-wrap align-items-center gap-2">
              <select 
                className="form-select form-select-sm text-light font-monospace kd-toolbar-select"
                style={{ width: 'auto', fontSize: '12px', minHeight: '34px' }}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="All">All Categories</option>
                <option value="Laptops">Laptops</option>
                <option value="Desktops">Desktops</option>
                <option value="Printers">Printers</option>
                <option value="Network">Network</option>
                <option value="Peripherals">Peripherals</option>
              </select>

              <div className="input-group input-group-sm" style={{ width: '220px' }}>
                <span className="input-group-text text-secondary kd-toolbar-input-addon">
                  <i className="bi bi-search"></i>
                </span>
                <input 
                  type="text" 
                  className="form-control text-light font-monospace kd-toolbar-input" 
                  style={{ fontSize: '12px' }}
                  placeholder="Search tag, serial, ad #..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button 
                    className="btn btn-dark text-secondary kd-toolbar-btn" 
                    onClick={() => setSearchQuery('')}
                  >
                    <i className="bi bi-x"></i>
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* The Data Grid */}
        <div className="kd-pure-black-table-container border-0 rounded-0">
          <div className="table-responsive">
            <table className="table kd-pure-black-table table-hover mb-0 align-middle" style={{ minWidth: '940px' }}>
              <thead>
                <tr>
                  <th className="ps-3 py-3">ASSET & AD ID</th>
                  <th className="py-3">DEVICE & HARDWARE SPECS</th>
                  <th className="py-3">ASKING PRICE</th>
                  <th className="py-3">EXPECTED FLOOR</th>
                  <th className="py-3">MARKET STATUS</th>
                  <th className="py-3">BUYER & ENGAGEMENT</th>
                  <th className="pe-3 py-3 text-end">DIRECT OLX & ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {/* Rule 2: Loading Skeleton */}
                {loading ? (
                  <TableSkeleton rows={6} cols={7} pureBlack={true} />
                ) : listings.length === 0 ? (
                  /* Rule 1: Empty State */
                  <tr>
                    <td colSpan="7" className="p-0 border-0">
                      <EmptyState
                        icon="bi-tag"
                        title="No OLX Commercial Listings"
                        reason="No decommissioned devices are currently listed for sale on OLX."
                        nextStep="Publish a decommissioned company laptop or monitor to begin recovering capital."
                        actionText="Create First OLX Listing"
                        onAction={() => {
                          setEditingListing(null);
                          setShowListingModal(true);
                        }}
                        secondaryActionText="Inspect Inventory for Surplus"
                        onSecondaryAction={() => onNavigateTab('assets')}
                      />
                    </td>
                  </tr>
                ) : filteredListings.length === 0 ? (
                  /* Rule 6: No Search Results */
                  <tr>
                    <td colSpan="7" className="p-0 border-0">
                      <NoSearchResults
                        query={searchQuery}
                        onClear={() => {
                          setSearchQuery('');
                          setCategoryFilter('All');
                          setFilterTab('all');
                        }}
                        onApplySuggestion={(term) => setSearchQuery(term)}
                        suggestedFilters={['Latitude', 'ThinkPad', 'Active', 'Negotiating', 'Sold']}
                      />
                    </td>
                  </tr>
                ) : (
                  filteredListings.map(item => (
                    <tr key={item.id}>
                      
                      {/* Tag & OLX Ad ID */}
                      <td className="ps-3 py-3">
                        <div className="d-flex align-items-center gap-2">
                          <div 
                            className="rounded-2 d-flex align-items-center justify-content-center text-primary flex-shrink-0"
                            style={{ width: '30px', height: '30px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.2)' }}
                          >
                            <i className={`bi ${getCategoryIcon(item.category)}`} style={{ fontSize: '14px' }}></i>
                          </div>
                          <div>
                            <span className="badge font-monospace small px-2 py-1 kd-serial-badge">
                              {item.assetTag}
                            </span>
                            <div className="text-secondary font-monospace mt-1" style={{ fontSize: '11px' }}>
                              Ad #{item.olxAdId || 'N/A'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Specification */}
                      <td className="py-3" style={{ maxWidth: '300px' }}>
                        <div className="fw-bold text-truncate text-white" style={{ fontSize: '13px' }} title={item.title}>
                          {item.title}
                        </div>
                        <div className="d-flex flex-wrap align-items-center gap-1.5 mt-1">
                          <span className="text-secondary small font-monospace">{item.brand} {item.model}</span>
                          <span className="text-muted">•</span>
                          <span className="text-secondary small font-monospace">SN: {item.serialNumber || 'N/A'}</span>
                          {getConditionBadge(item.condition)}
                        </div>
                      </td>

                      {/* Asking Price / Realized Sold */}
                      <td className="py-3">
                        {item.status === 'Sold' && item.soldPrice ? (
                          <div>
                            <div className="text-success fw-bold font-monospace fs-6">
                              ₹{item.soldPrice.toLocaleString('en-IN')}
                            </div>
                            <div className="d-flex align-items-center gap-1 mt-0.5" style={{ fontSize: '11px' }}>
                              <span className="text-secondary">Was asking: ₹{item.askingPrice.toLocaleString('en-IN')}</span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="text-info fw-bold font-monospace fs-6">
                              ₹{item.askingPrice.toLocaleString('en-IN')}
                            </span>
                            <div className="text-secondary" style={{ fontSize: '11px' }}>Public OLX listing</div>
                          </div>
                        )}
                      </td>

                      {/* Expected Floor */}
                      <td className="py-3">
                        <div className="font-monospace text-light fw-semibold">
                          ₹{item.expectedPrice.toLocaleString('en-IN')}
                        </div>
                        {item.status === 'Sold' && item.soldPrice ? (
                          (() => {
                            const margin = item.soldPrice - (item.expectedPrice || 0);
                            return (
                              <div className="mt-0.5 font-monospace" style={{ fontSize: '11px' }}>
                                {margin >= 0 ? (
                                  <span className="text-success fw-bold">
                                    <i className="bi bi-arrow-up-right me-0.5"></i>+₹{margin.toLocaleString('en-IN')} margin
                                  </span>
                                ) : (
                                  <span className="text-danger">
                                    <i className="bi bi-arrow-down-right me-0.5"></i>-₹{Math.abs(margin).toLocaleString('en-IN')}
                                  </span>
                                )}
                              </div>
                            );
                          })()
                        ) : (
                          <div className="text-secondary" style={{ fontSize: '11px' }}>Min threshold</div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3">
                        {getStatusBadge(item.status)}
                        {item.location && (
                          <div className="text-secondary small font-monospace mt-1" style={{ fontSize: '11px' }}>
                            <i className="bi bi-geo-alt me-1 text-muted"></i>{item.location}
                          </div>
                        )}
                      </td>

                      {/* Buyer & Stats */}
                      <td className="py-3">
                        {item.status === 'Sold' ? (
                          <div>
                            <div className="text-white small fw-bold d-flex align-items-center gap-1.5">
                              <i className="bi bi-person-check-fill text-success"></i>
                              <span>{item.buyerName || 'Walk-in buyer'}</span>
                            </div>
                            <div className="d-flex flex-wrap align-items-center gap-1.5 mt-1">
                              {item.paymentMode && (
                                <span className="kd-payment-pill">
                                  <i className="bi bi-credit-card-2-front"></i>
                                  {item.paymentMode}
                                </span>
                              )}
                              <span className="text-secondary font-monospace" style={{ fontSize: '11px' }}>
                                {item.dateSold}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="d-flex flex-column gap-1">
                            <div className="d-flex align-items-center gap-2 font-monospace small text-secondary">
                              <span className="badge kd-info-badge">
                                <i className="bi bi-eye me-1"></i>{item.viewsCount || 0} views
                              </span>
                              <span className="badge kd-warning-badge">
                                <i className="bi bi-chat-left-text me-1"></i>{item.inquiriesCount || 0} chats
                              </span>
                            </div>
                            {item.buyerName && item.status === 'Negotiating' && (
                              <div className="text-warning small font-monospace" style={{ fontSize: '11px' }}>
                                <i className="bi bi-person-fill me-1"></i>Offer: {item.buyerName}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Direct OLX & Actions */}
                      <td className="pe-3 py-3 text-end">
                        <div className="d-flex align-items-center justify-content-end gap-1.5">
                          {/* Direct OLX External Ad Link */}
                          {item.olxUrl && (
                            <a 
                              href={item.olxUrl} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="btn btn-outline-warning btn-sm py-1 px-2.5 font-monospace d-inline-flex align-items-center gap-1"
                              style={{ fontSize: '11px', borderColor: '#d97706' }}
                              title="Open live ad on OLX.in"
                            >
                              <i className="bi bi-box-arrow-up-right"></i>
                              <span>OLX</span>
                            </a>
                          )}

                          {/* Mark as Sold Button */}
                          {item.status !== 'Sold' && (
                            <button 
                              type="button" 
                              className="btn btn-outline-success btn-sm py-1 px-2.5 d-inline-flex align-items-center gap-1 fw-semibold"
                              style={{ fontSize: '11px' }}
                              onClick={() => {
                                setSelectedForSold(item);
                                setShowMarkSoldModal(true);
                              }}
                              title="Record sale amount and buyer"
                            >
                              <i className="bi bi-currency-rupee"></i>
                              <span>Mark Sold</span>
                            </button>
                          )}

                          {/* Edit Ad Details */}
                          <button 
                            type="button" 
                            className="btn btn-outline-secondary btn-sm py-1 px-2"
                            style={{ fontSize: '11px', borderColor: '#27272a' }}
                            onClick={() => {
                              setEditingListing(item);
                              setShowListingModal(true);
                            }}
                            title="Edit listing details"
                          >
                            <i className="bi bi-pencil"></i>
                          </button>
                        </div>
                      </td>

                    </tr>
                  ))
                )}
              </tbody>
              {/* Executive Summary Footer */}
              <tfoot>
                <tr className="kd-pure-black-table-footer">
                  <td className="ps-3 py-3 font-monospace small fw-bold text-secondary">
                    TOTAL ({filteredListings.length})
                  </td>
                  <td className="py-3 text-secondary small font-monospace">
                    Visible fleet inventory
                  </td>
                  <td className="py-3 font-monospace text-info fw-bold">
                    {filterTab === 'sold' ? `₹${filteredSoldSum.toLocaleString('en-IN')}` : `₹${filteredAskingSum.toLocaleString('en-IN')}`}
                  </td>
                  <td className="py-3 font-monospace text-light fw-bold">
                    ₹{filteredExpectedSum.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3" colSpan="2">
                    <div className="font-monospace text-success fw-bold small">
                      {filterTab === 'sold' ? (
                        (() => {
                          const netDelta = filteredSoldSum - filteredExpectedSum;
                          return `Net Realized: ₹${filteredSoldSum.toLocaleString('en-IN')} (${netDelta >= 0 ? '+' : ''}₹${netDelta.toLocaleString('en-IN')} vs floor)`;
                        })()
                      ) : (
                        `Realized Sales to Date: ₹${totalSalesRealized.toLocaleString('en-IN')}`
                      )}
                    </div>
                  </td>
                  <td className="pe-3 py-3 text-end font-monospace text-secondary small">
                    {filteredListings.filter(i => i.status === 'Sold').length} Sold • {filteredListings.filter(i => i.status === 'Active').length} Active
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Rule 10: Success Confirmation State */}
      <SuccessModal
        show={!!successInfo}
        onClose={() => setSuccessInfo(null)}
        title={successInfo?.title}
        confirmation={successInfo?.confirmation}
        reassurance={successInfo?.reassurance}
        nextSteps={successInfo?.nextSteps}
      />

      {/* Rule 3: Error State */}
      {error && (
        <ErrorState
          title="OLX Sales Sync Interruption"
          message={error.message}
          fault={error.fault}
          remedy="Check backend connectivity on port 8080. Local listing and pricing records remain viewable."
          onRetry={fetchListingsData}
        />
      )}

      {/* Add / Edit Listing Modal */}
      <OlxListingModal 
        isOpen={showListingModal}
        onClose={() => {
          setShowListingModal(false);
          setEditingListing(null);
        }}
        onSave={handleSaveListing}
        editingItem={editingListing}
      />

      {/* Mark As Sold Modal */}
      <MarkSoldModal 
        isOpen={showMarkSoldModal}
        onClose={() => {
          setShowMarkSoldModal(false);
          setSelectedForSold(null);
        }}
        onConfirm={handleConfirmSold}
        listing={selectedForSold}
      />

    </div>
  );
}

