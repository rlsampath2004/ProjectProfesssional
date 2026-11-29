import React, { useState, useMemo, useCallback } from 'react';

/**
 * Safe parser for backend LocalDateTime dates (supports ISO strings, Jackson arrays, timestamps)
 */
const parseTaskTimestamp = (val) => {
  if (!val) return null;
  if (typeof val === 'number') return val;
  if (Array.isArray(val)) {
    // Jackson array: [yyyy, mm, dd, hh, mm, ss] (month is 1-indexed)
    const [y, m = 1, d = 1, h = 0, min = 0, s = 0] = val;
    return new Date(y, m - 1, d, h, min, s).getTime();
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.getTime();
};

export default function WeeklyProgressChart({ tasks = [] }) {
  const [activeView, setActiveView] = useState('burnup'); // 'burnup' or 'velocity'
  const [hoveredIndex, setHoveredIndex] = useState(null);

  // Exact 7-day calendar week calculations connected to live date & time
  const { weekDays, currentDayIdx, mondayStart, sundayEnd, weekRangeLabel } = useMemo(() => {
    const now = new Date();
    // Monday is index 0 (0..6), Sunday is index 6
    const dayOfWeek = now.getDay();
    const currentIdx = (dayOfWeek + 6) % 7;

    const monday = new Date(now);
    monday.setDate(now.getDate() - currentIdx);
    monday.setHours(0, 0, 0, 0);

    const dayNames = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const fullDayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const daysArr = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);

      const dayNum = d.getDate();
      const monthShort = d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
      const fullDateStr = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

      const startMs = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
      const endMs = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();

      daysArr.push({
        index: i,
        name: dayNames[i],
        fullName: fullDayNames[i],
        dayNumber: dayNum,
        monthShort,
        dateString: `${dayNum} ${monthShort}`,
        fullDate: fullDateStr,
        isToday: i === currentIdx,
        isPast: i < currentIdx,
        isFuture: i > currentIdx,
        timestampStart: startMs,
        timestampEnd: endMs
      });
    }

    const first = daysArr[0];
    const last = daysArr[6];
    const rangeLabel = `${first.monthShort} ${first.dayNumber} – ${last.monthShort} ${last.dayNumber}, ${now.getFullYear()}`;

    return {
      weekDays: daysArr,
      currentDayIdx: currentIdx,
      mondayStart: daysArr[0].timestampStart,
      sundayEnd: daysArr[6].timestampEnd,
      weekRangeLabel: rangeLabel
    };
  }, []);

  const completedCount = tasks.filter(t => t.completed).length;
  const totalCount = tasks.length;
  const efficiencyPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;

  // Connect tasks to specific days of the week based on live completedAt / createdAt timestamps
  const { dailyCompleted, dailyTasksList, cumulativeActual, projectedTrajectory } = useMemo(() => {
    const dailyCounts = [0, 0, 0, 0, 0, 0, 0];
    const dailyItems = [[], [], [], [], [], [], []];
    let priorCompleted = 0;

    tasks.forEach(t => {
      if (t.completed) {
        const ts = parseTaskTimestamp(t.completedAt) || parseTaskTimestamp(t.createdAt);
        if (ts) {
          if (ts < mondayStart) {
            priorCompleted++;
          } else if (ts > sundayEnd) {
            dailyCounts[currentDayIdx]++;
            dailyItems[currentDayIdx].push(t);
          } else {
            const matchedDay = weekDays.find(wd => ts >= wd.timestampStart && ts <= wd.timestampEnd);
            if (matchedDay) {
              dailyCounts[matchedDay.index]++;
              dailyItems[matchedDay.index].push(t);
            } else {
              dailyCounts[currentDayIdx]++;
              dailyItems[currentDayIdx].push(t);
            }
          }
        } else {
          // Completed during current active session
          dailyCounts[currentDayIdx]++;
          dailyItems[currentDayIdx].push(t);
        }
      }
    });

    // Cumulative progression curve from Monday up to today
    const cumulative = [];
    let running = priorCompleted;
    for (let i = 0; i <= currentDayIdx; i++) {
      running += dailyCounts[i];
      cumulative.push(running);
    }

    // Ensure the current day matches total completedCount accurately
    if (cumulative.length > 0) {
      cumulative[cumulative.length - 1] = completedCount;
    }

    // Projected trajectory from today to Sunday towards total weekly tasks
    const remainingTasks = Math.max(0, totalCount - completedCount);
    const remainingDays = 6 - currentDayIdx;
    const projected = [];
    for (let i = currentDayIdx; i < 7; i++) {
      if (i === currentDayIdx) {
        projected.push({ index: i, val: completedCount });
      } else {
        const step = remainingDays > 0 ? Math.round((remainingTasks / remainingDays) * (i - currentDayIdx)) : 0;
        projected.push({ index: i, val: Math.min(totalCount, completedCount + step) });
      }
    }

    return {
      dailyCompleted: dailyCounts,
      dailyTasksList: dailyItems,
      cumulativeActual: cumulative,
      projectedTrajectory: projected
    };
  }, [tasks, completedCount, totalCount, currentDayIdx, weekDays, mondayStart, sundayEnd]);

  // Executive Velocity & Trajectory Metrics
  const elapsedDaysCount = Math.max(1, currentDayIdx + 1);
  const dailyVelocityRate = (completedCount / elapsedDaysCount).toFixed(1);
  const peakVelocity = Math.max(...dailyCompleted);
  const plannedTargetToday = totalCount > 0 ? Math.round(((currentDayIdx + 1) / 7) * totalCount) : 0;
  const deltaFromPlan = completedCount - plannedTargetToday;
  const deltaText = deltaFromPlan > 0 ? `+${deltaFromPlan} AHEAD` : (deltaFromPlan === 0 ? `ON TARGET` : `${deltaFromPlan} BEHIND`);
  const deltaColor = deltaFromPlan >= 0 ? '#10b981' : '#f87171';

  // SVG Geometry Dimensions
  const X_START = 55;
  const X_END = 595;
  const Y_TOP = 25;
  const Y_BOTTOM = 145;
  const maxScale = Math.max(totalCount, completedCount, 5);

  const xForDay = useCallback((index) => X_START + index * 90, []);
  const yForVal = useCallback((val) => Y_BOTTOM - (Math.min(val, maxScale) / maxScale) * (Y_BOTTOM - Y_TOP), [maxScale]);

  // Actual Line SVG Path
  const actualLinePath = useMemo(() => {
    if (cumulativeActual.length === 0) return '';
    return cumulativeActual.map((val, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(idx)} ${yForVal(val)}`).join(' ');
  }, [cumulativeActual, xForDay, yForVal]);

  // Actual Area Gradient Fill Path
  const actualAreaPath = useMemo(() => {
    if (cumulativeActual.length === 0) return '';
    const startX = xForDay(0);
    const endX = xForDay(cumulativeActual.length - 1);
    const lineParts = cumulativeActual.map((val, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(idx)} ${yForVal(val)}`).join(' ');
    return `${lineParts} L ${endX} 145 L ${startX} 145 Z`;
  }, [cumulativeActual, xForDay, yForVal]);

  // Projected Trajectory Path
  const projectedLinePath = useMemo(() => {
    if (projectedTrajectory.length <= 1) return '';
    return projectedTrajectory.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(pt.index)} ${yForVal(pt.val)}`).join(' ');
  }, [projectedTrajectory, xForDay, yForVal]);

  // Planned Target Path (linear burn-up line from day 0 to day 6)
  const targetLinePath = `M ${X_START} ${yForVal(0)} L ${X_END} ${yForVal(totalCount)}`;

  // Max velocity scale for proportional bars
  const maxDailyVelocity = Math.max(peakVelocity, 2);

  // Active or Hovered Day Details
  const inspectDay = hoveredIndex !== null ? weekDays[hoveredIndex] : weekDays[currentDayIdx];
  const inspectTasks = hoveredIndex !== null ? dailyTasksList[hoveredIndex] : dailyTasksList[currentDayIdx];
  const inspectCount = hoveredIndex !== null ? dailyCompleted[hoveredIndex] : dailyCompleted[currentDayIdx];

  return (
    <div className="kd-panel h-100 d-flex flex-column justify-content-between">
      {/* Header with Live Date Context */}
      <div className="kd-panel-header d-flex flex-wrap align-items-center justify-content-between pb-2 mb-2 border-bottom border-secondary-subtle gap-2">
        <div>
          <div className="d-flex align-items-center gap-2">
            <h6 className="mb-0 text-white fw-bold text-uppercase" style={{ letterSpacing: '0.04em', fontSize: '0.85rem' }}>
              WEEKLY TRAJECTORY &amp; VELOCITY
            </h6>
            <span className="kd-tag kd-tag-emerald py-0 px-2" style={{ fontSize: '0.65rem' }}>
              LIVE CADENCE
            </span>
          </div>
          <span className="kd-mono text-secondary" style={{ fontSize: '0.7rem' }}>
            WEEK OF {weekRangeLabel} • {completedCount}/{totalCount} TASKS LOGGED
          </span>
        </div>

        {/* View Switcher: Burn-up vs Velocity */}
        <div className="d-flex align-items-center gap-1 p-1 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
          <button
            type="button"
            className={`btn btn-sm px-2 py-0 kd-mono ${activeView === 'burnup' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
            style={{ fontSize: '0.7rem' }}
            onClick={() => setActiveView('burnup')}
            title="View Cumulative Operations Burn-up Curve"
          >
            BURN-UP
          </button>
          <button
            type="button"
            className={`btn btn-sm px-2 py-0 kd-mono ${activeView === 'velocity' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
            style={{ fontSize: '0.7rem' }}
            onClick={() => setActiveView('velocity')}
            title="View Day-by-Day Completion Velocity Bars"
          >
            VELOCITY
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="kd-panel-body flex-grow-1 d-flex flex-column justify-content-between">
        {/* Terminal KPI Summary Cards */}
        <div className="row g-2 mb-3">
          <div className="col-4">
            <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
              <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>DAILY VELOCITY</div>
              <div className="kd-mono text-white fw-bold fs-6">
                {dailyVelocityRate} <span className="text-secondary small fw-normal">TASKS/DAY</span>
              </div>
            </div>
          </div>
          <div className="col-4">
            <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
              <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>TRAJECTORY PACE</div>
              <div className="kd-mono fw-bold fs-6" style={{ color: deltaColor }}>
                {deltaText}
              </div>
            </div>
          </div>
          <div className="col-4">
            <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
              <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>PEAK VELOCITY</div>
              <div className="kd-mono text-info fw-bold fs-6">
                {peakVelocity} <span className="text-secondary small fw-normal">PEAK/DAY</span> <span className="text-white small fw-normal">({efficiencyPercent}%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Engineering Chart Area */}
        <div style={{ position: 'relative', height: '185px', width: '100%' }}>
          <svg viewBox="0 0 650 185" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
            <defs>
              <linearGradient id="burnupGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.75" />
              </linearGradient>
              <linearGradient id="barTodayGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.8" />
              </linearGradient>
            </defs>

            {/* Subtle Grid Horizontal Guidelines & Y-Axis Scale Values */}
            {[25, 65, 105, 145].map((y) => {
              const val = Math.round(maxScale * (1 - (y - Y_TOP) / (Y_BOTTOM - Y_TOP)));
              return (
                <g key={y}>
                  <line 
                    x1="45" 
                    y1={y} 
                    x2="615" 
                    y2={y} 
                    stroke="var(--kd-border, #27272a)" 
                    strokeWidth="1" 
                    strokeDasharray="2 2"
                    opacity="0.65"
                  />
                  <text
                    x="38"
                    y={y + 3}
                    fill="#71717a"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="end"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {activeView === 'burnup' ? (
              <>
                {/* Planned Target Baseline Line */}
                <path 
                  d={targetLinePath} 
                  stroke="#71717a" 
                  strokeWidth="1.5" 
                  strokeDasharray="4 4" 
                />

                {/* Actual Area Gradient Fill */}
                {actualAreaPath && (
                  <path
                    d={actualAreaPath}
                    fill="url(#burnupGradient)"
                  />
                )}

                {/* Actual Completed Progress Line */}
                {actualLinePath && (
                  <path
                    d={actualLinePath}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Projected Trajectory Line (from today to Sunday) */}
                {projectedLinePath && (
                  <path
                    d={projectedLinePath}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                    strokeLinecap="round"
                    opacity="0.8"
                  />
                )}

                {/* Actual Progress Data Points */}
                {cumulativeActual.map((val, idx) => {
                  const dayObj = weekDays[idx];
                  const cx = xForDay(idx);
                  const cy = yForVal(val);
                  const isToday = dayObj.isToday;
                  const isHovered = hoveredIndex === idx;

                  return (
                    <g 
                      key={idx}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    >
                      {/* Pulse animation for Today's live node */}
                      {isToday && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r="11"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="1.5"
                          opacity="0.6"
                        >
                          <animate attributeName="r" values="8;14;8" dur="2s" repeatCount="indefinite" />
                          <animate attributeName="opacity" values="0.8;0.2;0.8" dur="2s" repeatCount="indefinite" />
                        </circle>
                      )}

                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? "6.5" : (isToday ? "5.5" : "4.5")}
                        fill={isToday ? "#10b981" : "#09090b"}
                        stroke={isToday ? "#10b981" : "#38bdf8"}
                        strokeWidth="2"
                      />

                      {/* Value label */}
                      <text
                        x={cx}
                        y={cy - 10}
                        fill={isToday ? "#10b981" : "#ffffff"}
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Projected Nodes (from tomorrow to Sunday) */}
                {projectedTrajectory.filter(p => p.index > currentDayIdx).map((pt) => {
                  const cx = xForDay(pt.index);
                  const cy = yForVal(pt.val);
                  return (
                    <g key={pt.index}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r="3.5"
                        fill="#18181b"
                        stroke="#94a3b8"
                        strokeWidth="1.5"
                        strokeDasharray="2 2"
                      />
                      <text
                        x={cx}
                        y={cy - 9}
                        fill="#a1a1aa"
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                        textAnchor="middle"
                      >
                        ~{pt.val}
                      </text>
                    </g>
                  );
                })}
              </>
            ) : (
              // Velocity View: Daily Completed Bars
              weekDays.map((dayObj, i) => {
                const count = dailyCompleted[i];
                const height = maxDailyVelocity > 0 ? (count / maxDailyVelocity) * 110 : 0;
                const x = xForDay(i);
                const y = 145 - height;
                const isToday = dayObj.isToday;
                const isHovered = hoveredIndex === i;

                return (
                  <g 
                    key={dayObj.name}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  >
                    {/* Background track */}
                    <rect
                      x={x - 17}
                      y={35}
                      width="34"
                      height="110"
                      rx="4"
                      fill="var(--kd-surface-2, rgba(255, 255, 255, 0.03))"
                    />

                    {/* Active Velocity Bar */}
                    <rect
                      x={x - 17}
                      y={y}
                      width="34"
                      height={Math.max(count > 0 ? 5 : 0, height)}
                      rx="4"
                      fill={isToday ? "url(#barTodayGradient)" : "url(#barGradient)"}
                      opacity={isHovered ? 1 : 0.88}
                      style={{ transition: 'all 0.18s ease' }}
                    />

                    {/* Value label */}
                    <text
                      x={x}
                      y={count > 0 ? y - 7 : 140}
                      fill={count > 0 ? (isToday ? "#10b981" : "#ffffff") : "#52525b"}
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {count}
                    </text>
                  </g>
                );
              })
            )}

            {/* X-Axis Day & Date Labels (e.g. MON 23, TUE 24 ... SUN 29) */}
            {weekDays.map((dayObj, i) => {
              const isToday = dayObj.isToday;
              const isHovered = hoveredIndex === i;
              const x = xForDay(i);

              return (
                <g key={dayObj.name}>
                  {/* Day Name */}
                  <text
                    x={x}
                    y="163"
                    fill={isToday ? "#10b981" : (isHovered ? "#38bdf8" : "#94a3b8")}
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight={isToday ? "bold" : "600"}
                    textAnchor="middle"
                  >
                    {dayObj.name}
                  </text>

                  {/* Calendar Date Number */}
                  <text
                    x={x}
                    y="176"
                    fill={isToday ? "#10b981" : "#71717a"}
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight={isToday ? "bold" : "normal"}
                    textAnchor="middle"
                  >
                    {dayObj.dayNumber}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Minimalist Legend & Live Day Inspection Card */}
        <div className="d-flex flex-wrap align-items-center justify-content-between pt-2 border-top border-secondary-subtle kd-mono text-secondary gap-2" style={{ fontSize: '0.68rem' }}>
          <div className="d-flex align-items-center gap-3">
            <div className="d-flex align-items-center gap-1">
              <span style={{ width: 10, height: 3, background: '#38bdf8', borderRadius: 1, display: 'inline-block' }} />
              <span className="text-light">ACTUAL</span>
            </div>
            <div className="d-flex align-items-center gap-1">
              <span style={{ width: 10, height: 1, borderBottom: '1px dashed #71717a', display: 'inline-block' }} />
              <span>TARGET ({totalCount})</span>
            </div>
            <div className="d-flex align-items-center gap-1">
              <span style={{ width: 10, height: 1, borderBottom: '1px dotted #94a3b8', display: 'inline-block' }} />
              <span>PROJECTED</span>
            </div>
          </div>

          <div className="text-end">
            <span className="text-white fw-bold">
              {inspectDay.fullName}, {inspectDay.dateString}:
            </span>{' '}
            <span style={{ color: inspectCount > 0 ? '#10b981' : '#94a3b8' }}>
              {inspectCount} {inspectCount === 1 ? 'TASK' : 'TASKS'} DONE
            </span>
            {inspectTasks.length > 0 && (
              <span className="text-secondary ms-1 d-none d-md-inline text-truncate" style={{ maxWidth: '200px' }}>
                ({inspectTasks[0].title})
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
