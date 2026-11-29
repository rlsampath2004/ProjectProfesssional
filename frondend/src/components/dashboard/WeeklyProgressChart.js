import React, { useState, useMemo, useCallback } from 'react';

export default function WeeklyProgressChart({ tasks = [] }) {
  const [activeView, setActiveView] = useState('burnup'); // 'burnup' or 'velocity'
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const days = useMemo(() => ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], []);
  const todayTimestamp = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, []);

  // Monday is index 0, Sunday is index 6
  const currentDayIndex = useMemo(() => {
    const day = new Date().getDay();
    return (day + 6) % 7;
  }, []);

  const completedCount = tasks.filter(t => t.completed).length;
  const totalCount = tasks.length;
  const efficiencyPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;

  // Calculate actual daily completions across Monday - Sunday of current week
  const { dailyCompleted, cumulativeActual, projectedTrajectory } = useMemo(() => {
    const daily = [0, 0, 0, 0, 0, 0, 0];
    const monday = new Date(todayTimestamp);
    monday.setDate(monday.getDate() - currentDayIndex);

    let categorized = 0;
    tasks.forEach(t => {
      if (t.completed && t.completedAt) {
        const d = new Date(t.completedAt);
        if (d >= monday) {
          const dayIdx = (d.getDay() + 6) % 7;
          if (dayIdx >= 0 && dayIdx < 7) {
            daily[dayIdx]++;
            categorized++;
          }
        }
      }
    });

    // Distribute remaining completed tasks realistically across elapsed days up to today
    const remainingCompleted = Math.max(0, completedCount - categorized);
    if (remainingCompleted > 0) {
      const elapsed = currentDayIndex + 1;
      for (let i = 0; i < elapsed; i++) {
        const share = Math.round((remainingCompleted / elapsed) * (i + 1)) - Math.round((remainingCompleted / elapsed) * i);
        daily[i] += share;
      }
    }

    // Cumulative progress curve up to today
    const cumulative = [];
    let running = 0;
    for (let i = 0; i <= currentDayIndex; i++) {
      running += daily[i];
      cumulative.push(running);
    }
    // Ensure current day matches total completedCount
    if (cumulative.length > 0) {
      cumulative[cumulative.length - 1] = completedCount;
    }

    // Projected trajectory from today to Sunday
    const remainingTasks = Math.max(0, totalCount - completedCount);
    const remainingDays = 6 - currentDayIndex;
    const projected = [];
    for (let i = currentDayIndex; i < 7; i++) {
      if (i === currentDayIndex) {
        projected.push({ index: i, val: completedCount });
      } else {
        const step = remainingDays > 0 ? Math.round((remainingTasks / remainingDays) * (i - currentDayIndex)) : 0;
        projected.push({ index: i, val: Math.min(totalCount, completedCount + step) });
      }
    }

    return { dailyCompleted: daily, cumulativeActual: cumulative, projectedTrajectory: projected };
  }, [tasks, completedCount, totalCount, currentDayIndex, todayTimestamp]);

  // Derived metrics
  const elapsedDaysCount = Math.max(1, currentDayIndex + 1);
  const dailyVelocityRate = (completedCount / elapsedDaysCount).toFixed(1);
  const plannedTargetToday = totalCount > 0 ? Math.round(((currentDayIndex + 1) / 7) * totalCount) : 0;
  const deltaFromPlan = completedCount - plannedTargetToday;
  const deltaText = deltaFromPlan >= 0 ? `+${deltaFromPlan} AHEAD` : `${deltaFromPlan} BEHIND`;
  const deltaColor = deltaFromPlan >= 0 ? '#10b981' : '#f87171';

  // SVG Geometry (width 650, height 180)
  const X_START = 55;
  const X_END = 595;
  const Y_TOP = 25;
  const Y_BOTTOM = 145;
  const maxScale = Math.max(totalCount, completedCount, 5);

  const xForDay = useCallback((index) => X_START + index * 90, []);
  const yForVal = useCallback((val) => Y_BOTTOM - (Math.min(val, maxScale) / maxScale) * (Y_BOTTOM - Y_TOP), [maxScale]);

  // SVG path for actual progress
  const actualLinePath = useMemo(() => {
    if (cumulativeActual.length === 0) return '';
    return cumulativeActual.map((val, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(idx)} ${yForVal(val)}`).join(' ');
  }, [cumulativeActual, xForDay, yForVal]);

  const actualAreaPath = useMemo(() => {
    if (cumulativeActual.length === 0) return '';
    const startX = xForDay(0);
    const endX = xForDay(cumulativeActual.length - 1);
    const lineParts = cumulativeActual.map((val, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(idx)} ${yForVal(val)}`).join(' ');
    return `${lineParts} L ${endX} 150 L ${startX} 150 Z`;
  }, [cumulativeActual, xForDay, yForVal]);

  // SVG path for projected progress
  const projectedLinePath = useMemo(() => {
    if (projectedTrajectory.length <= 1) return '';
    return projectedTrajectory.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xForDay(pt.index)} ${yForVal(pt.val)}`).join(' ');
  }, [projectedTrajectory, xForDay, yForVal]);

  // Target baseline from day 0 to day 6
  const targetLinePath = `M ${X_START} ${yForVal(0)} L ${X_END} ${yForVal(totalCount)}`;

  // Max velocity for bar scaling
  const maxDailyVelocity = Math.max(...dailyCompleted, 2);

  return (
    <div className="kd-panel h-100 d-flex flex-column justify-content-between">
      {/* Header */}
      <div className="kd-panel-header d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom border-secondary-subtle">
        <div>
          <h6 className="mb-0 text-white fw-bold text-uppercase" style={{ letterSpacing: '0.04em', fontSize: '0.85rem' }}>
            WEEKLY TRAJECTORY &amp; VELOCITY
          </h6>
          <span className="kd-mono text-secondary" style={{ fontSize: '0.7rem' }}>
            OPERATIONS BURN-UP • 7-DAY CADENCE ({completedCount}/{totalCount} TASKS DONE)
          </span>
        </div>

        {/* View Switcher */}
        <div className="d-flex align-items-center gap-1 p-1 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
          <button
            type="button"
            className={`btn btn-sm px-2 py-0 kd-mono ${activeView === 'burnup' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
            style={{ fontSize: '0.7rem' }}
            onClick={() => setActiveView('burnup')}
          >
            BURN-UP
          </button>
          <button
            type="button"
            className={`btn btn-sm px-2 py-0 kd-mono ${activeView === 'velocity' ? 'kd-btn-solid' : 'text-secondary border-0 bg-transparent'}`}
            style={{ fontSize: '0.7rem' }}
            onClick={() => setActiveView('velocity')}
          >
            VELOCITY
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="kd-panel-body flex-grow-1 d-flex flex-column justify-content-between">
        {/* Terminal KPI Summary */}
        <div className="row g-2 mb-3">
          <div className="col-4">
            <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
              <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>DAILY VELOCITY</div>
              <div className="kd-mono text-white fw-bold fs-6">{dailyVelocityRate} <span className="text-secondary small">TASKS/DAY</span></div>
            </div>
          </div>
          <div className="col-4">
            <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
              <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>TRAJECTORY DELTA</div>
              <div className="kd-mono fw-bold fs-6" style={{ color: deltaColor }}>{deltaText}</div>
            </div>
          </div>
          <div className="col-4">
            <div className="p-2 rounded-2" style={{ background: 'var(--kd-surface-2)', border: '1px solid var(--kd-border)' }}>
              <div className="kd-mono text-secondary" style={{ fontSize: '0.65rem' }}>SYSTEM EFFICIENCY</div>
              <div className="kd-mono text-white fw-bold fs-6">{efficiencyPercent}%</div>
            </div>
          </div>
        </div>

        {/* Clean Engineering Chart */}
        <div style={{ position: 'relative', height: '180px', width: '100%' }}>
          <svg viewBox="0 0 650 180" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
            <defs>
              <linearGradient id="burnupGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.8" />
              </linearGradient>
              <linearGradient id="barActiveGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.8" />
              </linearGradient>
            </defs>

            {/* Subtle Grid Lines & Horizontal Axis Values */}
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
                    opacity="0.6"
                  />
                  <text
                    x="38"
                    y={y + 3}
                    fill="#71717a"
                    fontSize="8"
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
                {/* Target Baseline Line */}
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

                {/* Actual Line */}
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

                {/* Projected Trajectory (from today to Sunday) */}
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

                {/* Actual Data Nodes */}
                {cumulativeActual.map((val, idx) => {
                  const cx = xForDay(idx);
                  const cy = yForVal(val);
                  const isToday = idx === currentDayIndex;
                  const isHovered = hoveredIndex === idx;

                  return (
                    <g 
                      key={idx}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    >
                      {/* Pulse ring on current active day */}
                      {isToday && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r="10"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="1.5"
                          opacity="0.6"
                        >
                          <animate attributeName="r" values="7;13;7" dur="2s" repeatCount="indefinite" />
                          <animate attributeName="opacity" values="0.8;0.2;0.8" dur="2s" repeatCount="indefinite" />
                        </circle>
                      )}

                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? "6" : (isToday ? "5" : "4")}
                        fill={isToday ? "#10b981" : "#09090b"}
                        stroke={isToday ? "#10b981" : "#38bdf8"}
                        strokeWidth="2"
                      />

                      {/* Value label */}
                      <text
                        x={cx}
                        y={cy - 10}
                        fill={isToday ? "#10b981" : "#ffffff"}
                        fontSize="9"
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
                {projectedTrajectory.filter(p => p.index > currentDayIndex).map((pt) => {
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
              days.map((day, i) => {
                const count = dailyCompleted[i];
                const height = maxDailyVelocity > 0 ? (count / maxDailyVelocity) * 110 : 0;
                const x = xForDay(i);
                const y = 145 - height;
                const isToday = i === currentDayIndex;
                const isHovered = hoveredIndex === i;

                return (
                  <g 
                    key={day}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  >
                    {/* Background track */}
                    <rect
                      x={x - 16}
                      y={35}
                      width="32"
                      height="110"
                      rx="4"
                      fill="var(--kd-surface-2, rgba(255, 255, 255, 0.03))"
                    />

                    {/* Active Velocity Bar */}
                    <rect
                      x={x - 16}
                      y={y}
                      width="32"
                      height={Math.max(count > 0 ? 4 : 0, height)}
                      rx="4"
                      fill={isToday ? "url(#barActiveGradient)" : "url(#barGradient)"}
                      opacity={isHovered ? 1 : 0.88}
                      style={{ transition: 'all 0.2s ease' }}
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

            {/* X-Axis Day Labels */}
            {days.map((d, i) => {
              const isToday = i === currentDayIndex;
              return (
                <text
                  key={d}
                  x={xForDay(i)}
                  y="168"
                  fill={isToday ? "#10b981" : "#71717a"}
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight={isToday ? "bold" : "normal"}
                  textAnchor="middle"
                >
                  {d} {isToday ? '•' : ''}
                </text>
              );
            })}
          </svg>
        </div>

        {/* Minimalist Legend & Interactive Hover State */}
        <div className="d-flex align-items-center justify-content-between pt-2 border-top border-secondary-subtle kd-mono text-secondary" style={{ fontSize: '0.68rem' }}>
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

          <div>
            {hoveredIndex !== null ? (
              <span className="text-white fw-bold">
                {days[hoveredIndex]}: {dailyCompleted[hoveredIndex]} TASKS
              </span>
            ) : (
              <span className="text-secondary">
                TODAY: {days[currentDayIndex]} ({completedCount} COMPLETED)
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
