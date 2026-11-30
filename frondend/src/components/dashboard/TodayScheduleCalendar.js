import React, { useState, useMemo } from 'react';

/**
 * Format a Date object to YYYY-MM-DD local key
 */
const formatDateKey = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function TodayScheduleCalendar() {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDateKey(today), [today]);

  // Current viewed month state for month calendar navigation
  const [viewYear, setViewYear] = useState(() => today.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => today.getMonth()); // 0-indexed

  // Selected date key (YYYY-MM-DD) for scheduling and viewing commitments
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  // View Mode: 'timeline' (daily chronological agenda) vs 'month' (full interactive calendar grid)
  const [calendarViewMode, setCalendarViewMode] = useState('timeline');

  // Schedule items organized by date key YYYY-MM-DD
  const [scheduleData, setScheduleData] = useState(() => {
    try {
      const saved = localStorage.getItem('kd_schedule_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Migration: clear legacy seeded demo tasks (IDs 1–4) if still present
        const legacySeedIds = new Set([1, 2, 3, 4]);
        const legacyTitles = new Set([
          'Morning Operations Huddle & Shift Briefing',
          'Audit Verification Sweep: Branch IT Assets',
          'Review Hardware Allocation & Custody Dossiers',
          'OLX Salvage Listings & Revenue Reconciliations'
        ]);
        let mutated = false;
        const cleaned = { ...parsed };
        for (const key of Object.keys(cleaned)) {
          if (Array.isArray(cleaned[key])) {
            const filtered = cleaned[key].filter(
              t => !(legacySeedIds.has(t.id) && legacyTitles.has(t.title))
            );
            if (filtered.length !== cleaned[key].length) {
              cleaned[key] = filtered;
              mutated = true;
            }
          }
        }
        if (mutated) {
          try { localStorage.setItem('kd_schedule_data', JSON.stringify(cleaned)); } catch (e) {}
        }
        return cleaned;
      }
    } catch (e) {}
    return {}; // No default tasks — user must explicitly schedule
  });

  // Scheduling Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(todayKey);
  const [newEventTime, setNewEventTime] = useState('16:00');
  const [newEventCategory, setNewEventCategory] = useState('EXECUTIVE');

  // Selected Date representation
  const selectedDateObj = useMemo(() => {
    const parts = selectedDateKey.split('-');
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    }
    return today;
  }, [selectedDateKey, today]);

  const selectedDateHeaderStr = useMemo(() => {
    return selectedDateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).toUpperCase();
  }, [selectedDateObj]);

  const viewedMonthHeaderStr = useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1);
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
  }, [viewYear, viewMonth]);

  // Active items for the selected date (supports both YYYY-MM-DD key and legacy day number key)
  const currentItems = useMemo(() => {
    const direct = scheduleData[selectedDateKey];
    if (direct && Array.isArray(direct)) return direct;
    // Fallback check for single date number key (e.g. "29")
    const dayNum = selectedDateObj.getDate();
    const fallback = scheduleData[dayNum];
    if (fallback && Array.isArray(fallback)) return fallback;
    return [];
  }, [scheduleData, selectedDateKey, selectedDateObj]);

  // Toggle item done
  const toggleEventDone = (id) => {
    const updated = currentItems.map(item => 
      item.id === id ? { ...item, done: !item.done, current: false } : item
    );
    const nextState = { ...scheduleData, [selectedDateKey]: updated };
    setScheduleData(nextState);
    try { localStorage.setItem('kd_schedule_data', JSON.stringify(nextState)); } catch (e) {}
  };

  // Delete item
  const handleDeleteEvent = (id) => {
    const updated = currentItems.filter(item => item.id !== id);
    const nextState = { ...scheduleData, [selectedDateKey]: updated };
    setScheduleData(nextState);
    try { localStorage.setItem('kd_schedule_data', JSON.stringify(nextState)); } catch (e) {}
  };

  // Schedule task on particular date
  const handleScheduleTask = (e) => {
    e.preventDefault();
    if (!newEventTitle.trim()) return;

    const targetKey = newEventDate || selectedDateKey;
    const existing = scheduleData[targetKey] || [];
    const newEntry = {
      id: Date.now(),
      time: newEventTime || '12:00',
      title: newEventTitle.trim(),
      category: newEventCategory,
      done: false
    };

    // Sort by time
    const updated = [...existing, newEntry].sort((a, b) => a.time.localeCompare(b.time));
    const nextState = { ...scheduleData, [targetKey]: updated };
    setScheduleData(nextState);
    try { localStorage.setItem('kd_schedule_data', JSON.stringify(nextState)); } catch (e) {}

    // Switch view to the scheduled date so the user immediately sees it
    setSelectedDateKey(targetKey);
    setNewEventTitle('');
    setShowAddForm(false);
  };

  // Full Month Grid Calculation (Monday through Sunday columns)
  const monthGridDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const lastDayOfMonth = new Date(viewYear, viewMonth + 1, 0);

    // Monday-based start index (0 = Mon, 6 = Sun)
    const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7;
    const totalDaysInMonth = lastDayOfMonth.getDate();

    const days = [];

    // Padding days from previous month
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDay - i;
      const prevDate = new Date(viewYear, viewMonth - 1, dayNum);
      const key = formatDateKey(prevDate);
      const count = (scheduleData[key] || []).length;
      days.push({
        date: prevDate,
        dateKey: key,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: key === todayKey,
        isSelected: key === selectedDateKey,
        eventCount: count
      });
    }

    // Days of current month
    for (let dayNum = 1; dayNum <= totalDaysInMonth; dayNum++) {
      const curDate = new Date(viewYear, viewMonth, dayNum);
      const key = formatDateKey(curDate);
      const count = (scheduleData[key] || scheduleData[dayNum] || []).length;
      days.push({
        date: curDate,
        dateKey: key,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: key === todayKey,
        isSelected: key === selectedDateKey,
        eventCount: count
      });
    }

    // Padding days to complete the 7-column grid rows
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(viewYear, viewMonth + 1, i);
      const key = formatDateKey(nextDate);
      const count = (scheduleData[key] || []).length;
      days.push({
        date: nextDate,
        dateKey: key,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: key === todayKey,
        isSelected: key === selectedDateKey,
        eventCount: count
      });
    }

    return days;
  }, [viewYear, viewMonth, scheduleData, todayKey, selectedDateKey]);

  // Current Week 7-Day Quick Strip
  const currentWeekDays = useMemo(() => {
    const d = new Date(selectedDateObj);
    const currentIdx = (d.getDay() + 6) % 7;
    const monday = new Date(d);
    monday.setDate(d.getDate() - currentIdx);

    const week = [];
    const dayNames = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday);
      cur.setDate(monday.getDate() + i);
      const key = formatDateKey(cur);
      const count = (scheduleData[key] || scheduleData[cur.getDate()] || []).length;
      week.push({
        label: dayNames[i],
        dayNumber: cur.getDate(),
        dateKey: key,
        isToday: key === todayKey,
        isSelected: key === selectedDateKey,
        eventCount: count
      });
    }
    return week;
  }, [selectedDateObj, scheduleData, todayKey, selectedDateKey]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const handleGoToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(todayKey);
    setNewEventDate(todayKey);
  };

  const handleSelectDay = (key) => {
    setSelectedDateKey(key);
    setNewEventDate(key);
    // If selecting in month grid, auto-switch to timeline view to see scheduled tasks
    if (calendarViewMode === 'month') {
      setCalendarViewMode('timeline');
    }
  };

  return (
    <div className="kd-panel d-flex flex-column justify-content-between">
      {/* Header */}
      <div className="kd-panel-header d-flex flex-wrap align-items-center justify-content-between pb-2 mb-2 border-bottom border-secondary-subtle gap-2">
        <div>
          <div className="d-flex align-items-center gap-2">
            <h6 className="mb-0 text-white fw-bold text-uppercase" style={{ letterSpacing: '0.04em', fontSize: '0.85rem' }}>
              CALENDAR &amp; TASK SCHEDULING
            </h6>
            <span className="kd-tag kd-tag-emerald py-0 px-2" style={{ fontSize: '0.65rem' }}>
              {calendarViewMode === 'timeline' ? 'DAILY AGENDA' : 'FULL MONTH'}
            </span>
          </div>
          <span className="kd-mono text-secondary" style={{ fontSize: '0.7rem' }}>
            {viewedMonthHeaderStr} • SCHEDULE ON ANY DATE
          </span>
        </div>

        {/* View Toggle & Controls */}
        <div className="d-flex align-items-center gap-1">
          {/* Quick Today Button */}
          <button
            type="button"
            className="kd-btn-outline py-1 px-2 kd-mono"
            onClick={handleGoToday}
            style={{ fontSize: '0.7rem' }}
            title="Jump to Today's Schedule"
          >
            TODAY
          </button>

          {/* View Switcher: Timeline vs Month Grid */}
          <div className="d-flex align-items-center gap-1 p-1 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
            <button
              type="button"
              className={`btn btn-sm px-2 py-0 kd-mono ${calendarViewMode === 'timeline' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
              style={{ fontSize: '0.7rem' }}
              onClick={() => setCalendarViewMode('timeline')}
              title="Daily Chronological Timeline View"
            >
              AGENDA
            </button>
            <button
              type="button"
              className={`btn btn-sm px-2 py-0 kd-mono ${calendarViewMode === 'month' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
              style={{ fontSize: '0.7rem' }}
              onClick={() => setCalendarViewMode('month')}
              title="Interactive Full Month Calendar Grid"
            >
              CALENDAR
            </button>
          </div>

          {/* Quick Schedule Button */}
          <button
            type="button"
            className="kd-btn-solid py-1 px-2 d-flex align-items-center gap-1"
            onClick={() => {
              setNewEventDate(selectedDateKey);
              setShowAddForm(!showAddForm);
            }}
            style={{ fontSize: '0.72rem' }}
            title="Schedule a new task or commitment"
          >
            <i className={`bi ${showAddForm ? 'bi-x-lg' : 'bi-calendar-plus'}`}></i>
            <span className="d-none d-sm-inline">{showAddForm ? 'CLOSE' : 'SCHEDULE'}</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="kd-panel-body flex-grow-1 d-flex flex-column justify-content-between">
        {/* Month Navigation Strip */}
        <div className="d-flex align-items-center justify-content-between p-2 mb-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
          <button
            type="button"
            className="btn btn-sm text-secondary hover-text-white py-0 px-2"
            onClick={handlePrevMonth}
            title="Previous Month"
          >
            <i className="bi bi-chevron-left"></i>
          </button>

          <div className="kd-mono fw-bold small d-flex align-items-center gap-2" style={{ color: 'var(--kd-text-1)' }}>
            <i className="bi bi-calendar3 text-emerald" style={{ color: '#10b981' }}></i>
            <span>{viewedMonthHeaderStr}</span>
          </div>

          <button
            type="button"
            className="btn btn-sm text-secondary hover-text-white py-0 px-2"
            onClick={handleNextMonth}
            title="Next Month"
          >
            <i className="bi bi-chevron-right"></i>
          </button>
        </div>

        {/* View Mode 1: Full Interactive Month Calendar Grid */}
        {calendarViewMode === 'month' && (
          <div className="p-2 mb-2 rounded-2" style={{ background: 'var(--kd-surface-1)', border: '1px solid var(--kd-border)' }}>
            {/* Weekday Column Headers */}
            <div className="row g-1 text-center mb-1">
              {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((wd) => (
                <div key={wd} className="col">
                  <div className="kd-mono text-secondary fw-semibold" style={{ fontSize: '0.65rem' }}>
                    {wd}
                  </div>
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="row g-1 text-center">
              {monthGridDays.map((item, idx) => {
                const isSelected = item.isSelected;
                const isToday = item.isToday;
                const hasEvents = item.eventCount > 0;

                return (
                  <div key={idx} className="col" style={{ flex: '0 0 14.285%', maxWidth: '14.285%' }}>
                    <div
                      onClick={() => handleSelectDay(item.dateKey)}
                      className="py-1 px-0 rounded-2 position-relative d-flex flex-column align-items-center justify-content-center kd-calendar-day-tile"
                      style={{
                        cursor: 'pointer',
                        minHeight: '38px',
                        background: isSelected 
                          ? '#10b981' 
                          : (isToday ? 'rgba(16, 185, 129, 0.15)' : (item.isCurrentMonth ? 'var(--kd-surface-2)' : 'transparent')),
                        color: isSelected 
                          ? '#000000' 
                          : (isToday ? '#10b981' : (item.isCurrentMonth ? 'var(--kd-text-1)' : 'var(--kd-text-3)')),
                        fontWeight: isSelected || isToday ? '700' : '500',
                        fontSize: '0.78rem',
                        fontFamily: 'JetBrains Mono, monospace',
                        border: isToday && !isSelected 
                          ? '1px solid #10b981' 
                          : (isSelected ? '1px solid #10b981' : '1px solid transparent'),
                        transition: 'all 0.15s ease'
                      }}
                      title={`${item.date.toDateString()}${hasEvents ? ` (${item.eventCount} Scheduled Tasks)` : ''}`}
                    >
                      <span>{item.dayNumber}</span>
                      {hasEvents && (
                        <span 
                          style={{
                            width: 5,
                            height: 5,
                            borderRadius: '50%',
                            backgroundColor: isSelected ? '#000000' : '#10b981',
                            display: 'inline-block',
                            marginTop: 1,
                            boxShadow: isSelected ? 'none' : '0 0 6px #10b981'
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* View Mode 2: Quick 7-Day Current Week Strip (Shown in Timeline view) */}
        {calendarViewMode === 'timeline' && (
          <div className="p-2 mb-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
            <div className="d-flex align-items-center justify-content-between mb-2 px-1">
              <span className="kd-mono text-secondary fw-semibold" style={{ fontSize: '0.68rem' }}>
                ACTIVE WEEK STRIP
              </span>
              <span className="kd-tag kd-tag-neutral py-0" style={{ fontSize: '0.65rem' }}>
                SELECTED: {selectedDateHeaderStr}
              </span>
            </div>

            <div className="row g-1 text-center">
              {currentWeekDays.map((item, idx) => {
                const isSelected = item.isSelected;
                return (
                  <div key={idx} className="col">
                    <div className="kd-mono text-secondary mb-1" style={{ fontSize: '0.65rem' }}>
                      {item.label}
                    </div>
                    <div
                      onClick={() => handleSelectDay(item.dateKey)}
                      className="py-1 rounded-2 position-relative kd-calendar-day-tile"
                      style={{
                        cursor: 'pointer',
                        background: isSelected 
                          ? '#10b981' 
                          : (item.isToday ? 'rgba(16, 185, 129, 0.15)' : 'transparent'),
                        color: isSelected 
                          ? '#000000' 
                          : (item.isToday ? '#10b981' : 'var(--kd-text-1)'),
                        fontWeight: isSelected || item.isToday ? '700' : '500',
                        fontSize: '0.8rem',
                        fontFamily: 'JetBrains Mono, monospace',
                        border: item.isToday && !isSelected 
                          ? '1px solid #10b981' 
                          : (isSelected ? '1px solid #10b981' : '1px solid transparent'),
                        transition: 'all 0.15s ease'
                      }}
                      title={item.dateKey}
                    >
                      {item.dayNumber}
                      {item.eventCount > 0 && (
                        <span 
                          style={{
                            position: 'absolute',
                            bottom: 2,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            width: 4,
                            height: 4,
                            borderRadius: '50%',
                            backgroundColor: isSelected ? '#000000' : '#10b981'
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Task Scheduling Form Drawer with Explicit Date & Time Controls */}
        {showAddForm && (
          <form onSubmit={handleScheduleTask} className="p-3 mb-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="kd-mono fw-bold small" style={{ color: 'var(--kd-text-1)' }}>
                <i className="bi bi-clock-history me-1 text-emerald" style={{ color: '#10b981' }}></i>
                SCHEDULE TASK ON PARTICULAR DATE
              </span>
              <button 
                type="button" 
                className="btn btn-sm text-secondary p-0"
                onClick={() => setShowAddForm(false)}
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <div className="row g-2 mb-2">
              {/* Title */}
              <div className="col-12">
                <label className="kd-mono text-secondary mb-1" style={{ fontSize: '0.68rem' }}>TASK / COMMITMENT TITLE</label>
                <input
                  type="text"
                  className="form-control form-control-sm bg-black border-secondary text-white"
                  placeholder="e.g. Audit Branch B Servers, Ship 3 ThinkPads..."
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              {/* Date Input */}
              <div className="col-12 col-sm-6">
                <label className="kd-mono text-secondary mb-1" style={{ fontSize: '0.68rem' }}>SCHEDULE DATE</label>
                <input
                  type="date"
                  className="form-control form-control-sm bg-black border-secondary text-white kd-mono"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  required
                />
              </div>

              {/* Time Input */}
              <div className="col-6 col-sm-3">
                <label className="kd-mono text-secondary mb-1" style={{ fontSize: '0.68rem' }}>TIME</label>
                <input
                  type="time"
                  className="form-control form-control-sm bg-black border-secondary text-white kd-mono"
                  value={newEventTime}
                  onChange={(e) => setNewEventTime(e.target.value)}
                  required
                />
              </div>

              {/* Category Select */}
              <div className="col-6 col-sm-3">
                <label className="kd-mono text-secondary mb-1" style={{ fontSize: '0.68rem' }}>CATEGORY</label>
                <select
                  className="form-select form-select-sm bg-black border-secondary text-white kd-mono"
                  value={newEventCategory}
                  onChange={(e) => setNewEventCategory(e.target.value)}
                >
                  <option value="EXECUTIVE">EXECUTIVE</option>
                  <option value="IT ASSETS">IT ASSETS</option>
                  <option value="AUDIT">AUDIT</option>
                  <option value="ALLOCATION">ALLOCATION</option>
                  <option value="OPERATIONS">OPERATIONS</option>
                  <option value="OLX SALES">OLX SALES</option>
                </select>
              </div>
            </div>

            {/* Quick Date Presets */}
            <div className="d-flex align-items-center gap-1 mb-2">
              <span className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>QUICK PRESETS:</span>
              <button
                type="button"
                className="btn btn-sm py-0 px-2 kd-mono text-secondary border border-secondary"
                style={{ fontSize: '0.65rem' }}
                onClick={() => setNewEventDate(todayKey)}
              >
                TODAY
              </button>
              <button
                type="button"
                className="btn btn-sm py-0 px-2 kd-mono text-secondary border border-secondary"
                style={{ fontSize: '0.65rem' }}
                onClick={() => {
                  const tmrw = new Date(today);
                  tmrw.setDate(today.getDate() + 1);
                  setNewEventDate(formatDateKey(tmrw));
                }}
              >
                TOMORROW
              </button>
              <button
                type="button"
                className="btn btn-sm py-0 px-2 kd-mono text-secondary border border-secondary"
                style={{ fontSize: '0.65rem' }}
                onClick={() => {
                  const nextMon = new Date(today);
                  const dist = (7 - ((today.getDay() + 6) % 7));
                  nextMon.setDate(today.getDate() + dist);
                  setNewEventDate(formatDateKey(nextMon));
                }}
              >
                NEXT WEEK
              </button>
            </div>

            <button 
              type="submit" 
              className="kd-btn-solid w-100 py-1 justify-content-center" 
              style={{ fontSize: '0.78rem' }}
            >
              SAVE SCHEDULED TASK ({newEventDate})
            </button>
          </form>
        )}

        {/* Chronological Timeline Items for Selected Date */}
        <div 
          className="pt-1 kd-task-list-scroll flex-grow-1" 
          style={{ 
            maxHeight: '260px', 
            overflowY: 'auto', 
            overflowX: 'hidden', 
            overscrollBehavior: 'auto',
            WebkitOverflowScrolling: 'touch',
            paddingRight: '6px'
          }}
        >
          {currentItems.length === 0 ? (
            <div className="text-center py-4 text-secondary kd-mono small">
              <i className="bi bi-calendar-check fs-4 d-block mb-1 text-secondary opacity-50"></i>
              NO COMMITMENTS SCHEDULED FOR {selectedDateHeaderStr}
              <div className="mt-2">
                <button
                  type="button"
                  className="kd-btn-outline py-1 px-3"
                  onClick={() => {
                    setNewEventDate(selectedDateKey);
                    setShowAddForm(true);
                  }}
                  style={{ fontSize: '0.72rem' }}
                >
                  <i className="bi bi-plus me-1"></i> SCHEDULE TASK FOR THIS DAY
                </button>
              </div>
            </div>
          ) : (
            currentItems.map((item) => (
              <div key={item.id} className="kd-timeline-block mb-2">
                {/* Status Indicator Node */}
                <div 
                  className={`kd-timeline-node ${item.current ? 'active' : ''}`}
                  style={{
                    borderColor: item.done ? '#10b981' : undefined,
                    color: item.done ? '#10b981' : undefined
                  }}
                >
                  <i className={`bi ${item.done ? 'bi-check2' : item.current ? 'bi-dot fs-5' : 'bi-dash'}`}></i>
                </div>

                {/* Content */}
                <div className="flex-grow-1">
                  <div className="d-flex align-items-center justify-content-between mb-1">
                    <span className="kd-mono text-secondary" style={{ fontSize: '0.72rem' }}>
                      {item.time} HRS
                    </span>
                    <div className="d-flex align-items-center gap-1">
                      <span className="kd-tag kd-tag-neutral" style={{ fontSize: '0.62rem' }}>
                        {item.category}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm p-0 text-secondary hover-text-danger ms-1"
                        onClick={() => handleDeleteEvent(item.id)}
                        title="Delete scheduled task"
                      >
                        <i className="bi bi-trash" style={{ fontSize: '0.7rem' }}></i>
                      </button>
                    </div>
                  </div>

                  <div 
                    className={`d-flex align-items-center justify-content-between p-2 rounded-2 ${item.done ? 'opacity-40 text-decoration-line-through' : ''}`}
                    style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}
                  >
                    <span className="small fw-medium" style={{ color: 'var(--kd-text-1)' }}>{item.title}</span>
                    <button
                      type="button"
                      className="btn btn-sm p-0 ms-2 text-secondary hover-text-white"
                      onClick={() => toggleEventDone(item.id)}
                      title={item.done ? "Mark pending" : "Mark completed"}
                    >
                      <i className={`bi ${item.done ? 'bi-check-circle-fill text-success' : 'bi-circle'} small`}></i>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
