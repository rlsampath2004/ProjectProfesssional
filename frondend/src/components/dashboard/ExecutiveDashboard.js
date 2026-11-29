import React, { useState, useEffect } from 'react';
import ExecutiveStats from './ExecutiveStats';
import WeeklyProgressChart from './WeeklyProgressChart';
import TodayScheduleCalendar from './TodayScheduleCalendar';
import OpenTasksBoard from './OpenTasksBoard';
import QuickNavCards from './QuickNavCards';
import FleetSnapshot from './FleetSnapshot';
import dashboardService from '../../services/dashboardService';

export default function ExecutiveDashboard({ onNavigateTab, onQuickLock, overview: initialOverview, hoursLogged }) {
  // Live reactive tasks from backend database
  const [tasks, setTasks] = useState([]);
  const [overview, setOverview] = useState(initialOverview || null);
  const [loadingTasks, setLoadingTasks] = useState(true);

  useEffect(() => {
    let isMounted = true;
    dashboardService.getTasks().then(data => {
      if (isMounted) {
        setTasks(data || []);
        setLoadingTasks(false);
      }
    }).catch(() => {
      if (isMounted) setLoadingTasks(false);
    });

    dashboardService.getOverview().then(data => {
      if (isMounted && data) {
        setOverview(data);
      }
    });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (initialOverview) {
      setOverview(initialOverview);
    }
  }, [initialOverview]);

  const toggleTask = async (id) => {
    const nowIso = new Date().toISOString();
    // Optimistic toggle with live timestamp
    setTasks(prev => prev.map(t => {
      if (t.id === id) {
        const nextCompleted = !t.completed;
        return {
          ...t,
          completed: nextCompleted,
          completedAt: nextCompleted ? (t.completedAt || nowIso) : null
        };
      }
      return t;
    }));

    try {
      const updated = await dashboardService.toggleTask(id);
      if (updated && updated.id) {
        setTasks(prev => prev.map(t => t.id === id ? { ...t, ...updated } : t));
      }
    } catch (err) {
      console.warn('[Dashboard] Task toggle error:', err);
    }
  };

  const addTask = async (newTask) => {
    try {
      const created = await dashboardService.createTask(newTask);
      if (created && created.id) {
        setTasks(prev => [created, ...prev]);
      }
    } catch (err) {
      console.warn('[Dashboard] Add task error:', err);
    }
  };

  const deleteTask = async (id) => {
    setTasks(tasks.filter(t => t.id !== id));
    await dashboardService.deleteTask(id);
  };

  const completedCount = tasks.filter(t => t.completed).length;
  const totalCount = tasks.length;
  const weeklyTargetPercent = totalCount > 0 
    ? Math.min(100, Math.round((completedCount / totalCount) * 100) + 10) 
    : (overview ? 100 : 0);
  const pendingAlertsCount = overview?.totalDiscrepanciesCount !== undefined 
    ? overview.totalDiscrepanciesCount 
    : tasks.filter(t => !t.completed && t.priority === 'CRITICAL').length;

  return (
    <div>
      {/* Executive Command Strip */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <span className="kd-tag kd-tag-neutral">CEO CONFIDENTIAL</span>
            <span className="kd-mono text-secondary" style={{ fontSize: '0.7rem' }}>• ALL 3 BRANCHES ONLINE</span>
          </div>
          <h3 className="text-white fw-bold mb-0" style={{ letterSpacing: '-0.035em' }}>
            Executive Operations Command
          </h3>
          <p className="text-secondary small mb-0">
            Real-time IT hardware inventory, daily productivity, schedule, and OLX sales pipeline.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button 
            className="kd-btn-outline"
            onClick={() => onNavigateTab('excel')}
            title="Import Excel spreadsheet"
          >
            <i className="bi bi-file-earmark-spreadsheet"></i>
            <span>IMPORT EXCEL</span>
          </button>

          <button 
            className="kd-btn-outline"
            onClick={() => onNavigateTab('audit')}
            title="Start stock audit"
          >
            <i className="bi bi-patch-check"></i>
            <span>STOCK AUDIT</span>
          </button>

          <button 
            className="kd-btn-solid"
            onClick={onQuickLock}
            title="Lock Dashboard (Protects against 6 laptop users)"
          >
            <i className="bi bi-lock-fill"></i>
            <span>LOCK SCREEN</span>
          </button>
        </div>
      </div>

      {/* Row 1: KPI Tiles */}
      <ExecutiveStats 
        hoursLogged={hoursLogged}
        completedTasks={completedCount}
        totalTasks={totalCount}
        weeklyTargetPercent={weeklyTargetPercent}
        pendingAlertsCount={pendingAlertsCount}
        onNavigateTab={onNavigateTab}
      />

      {/* Row 2: Operational Modules */}
      <QuickNavCards onNavigateTab={onNavigateTab} overview={overview} />

      {/* Row 3: Analytics & Execution Grid */}
      <div className="row g-3 mb-4">
        {/* Left Column: Trajectory Chart + Hardware Fleet */}
        <div className="col-12 col-lg-7 d-flex flex-column gap-3">
          <WeeklyProgressChart tasks={tasks} />
          <FleetSnapshot onNavigateTab={onNavigateTab} />
        </div>

        {/* Right Column: Schedule Agenda + Action Board */}
        <div className="col-12 col-lg-5 d-flex flex-column gap-3">
          <TodayScheduleCalendar />
          <OpenTasksBoard 
            tasks={tasks}
            loading={loadingTasks}
            onToggleTask={toggleTask}
            onAddTask={addTask}
            onDeleteTask={deleteTask}
          />
        </div>
      </div>
    </div>
  );
}
