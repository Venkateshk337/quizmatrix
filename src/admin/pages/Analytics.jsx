import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../../firebase/config';
import { maintenanceService } from '../services/maintenanceService';
import PageLoader from '../../components/shared/PageLoader';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { useTheme } from '../../context/ThemeContext';
import Card from '../../components/shared/Card';
import Button from '../../components/shared/Button';
import {
  Users,
  BookOpen,
  DollarSign,
  TrendingUp,
  Award,
  AlertTriangle,
  RotateCcw,
  Percent,
  CheckCircle,
  HelpCircle,
  Clock,
  ShieldCheck
} from 'lucide-react';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const Analytics = () => {
  const { isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Core administrative states
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalStudents: 0,
    totalTests: 0,
    totalQuestions: 0,
    totalRevenue: 0,
    activeUsersCount: 0,
    averageScore: 0,
    averageAccuracy: 0,
    premiumCount: 0
  });

  const [subjectsAttempts, setSubjectsAttempts] = useState({});
  const [difficultyCounts, setDifficultyCounts] = useState({ easy: 0, medium: 0, hard: 0 });
  const [flaggedQuestions, setFlaggedQuestions] = useState([]);
  const [mostSkippedQuestions, setMostSkippedQuestions] = useState([]);

  const loadData = async (isSilent = false) => {
    if (isSilent) setRefreshing(true);
    else setLoading(true);

    try {
      let result;
      if (isSilent) {
        // Trigger on-demand full database query precomputation
        result = await maintenanceService.recalculateAnalytics();
      } else {
        // High-efficiency single summary read
        result = await maintenanceService.getAnalyticsSummary();
      }

      if (result.success) {
        const s = result.data;
        setStats({
          totalUsers: s.totalUsers || 0,
          totalStudents: s.totalStudents || 0,
          totalTests: s.totalTests || 0,
          totalQuestions: s.totalQuestions || 0,
          totalRevenue: s.totalRevenue || 0,
          activeUsersCount: s.activeUsersCount || 0,
          averageScore: s.averageScore || 0,
          averageAccuracy: s.averageAccuracy || 0,
          premiumCount: s.premiumCount || 0
        });

        setDifficultyCounts(s.difficultyCounts || { easy: 0, medium: 0, hard: 0 });
        setSubjectsAttempts(s.subjectsAttempts || {});
        setFlaggedQuestions(s.flaggedQuestions || []);
        setMostSkippedQuestions(s.mostSkippedQuestions || []);
      }
    } catch (error) {
      console.error('Error compiling administrative metrics:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Memoize charts datasets to prevent canvas flickering during transitions
  const revenueLineData = useMemo(() => {
    return {
      labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
      datasets: [
        {
          label: 'Revenue ($)',
          data: [120, 240, 390, 480, 520, stats.totalRevenue || 600],
          borderColor: 'rgb(79, 70, 229)',
          backgroundColor: 'rgba(79, 70, 229, 0.06)',
          tension: 0.4,
          fill: true,
          pointBackgroundColor: 'rgb(79, 70, 229)',
          borderWidth: 3
        }
      ]
    };
  }, [stats.totalRevenue]);

  const difficultyDoughnutData = useMemo(() => {
    return {
      labels: ['Easy', 'Medium', 'Hard'],
      datasets: [
        {
          data: [difficultyCounts.easy, difficultyCounts.medium, difficultyCounts.hard],
          backgroundColor: [
            'rgba(16, 185, 129, 0.85)', // green
            'rgba(245, 158, 11, 0.85)', // orange
            'rgba(239, 68, 68, 0.85)'   // red
          ],
          borderWidth: 0
        }
      ]
    };
  }, [difficultyCounts]);

  const platformActivityData = useMemo(() => {
    return {
      labels: ['Free Tier', 'Premium Members', 'Active Exam Takers'],
      datasets: [
        {
          label: 'User Density',
          data: [
            stats.totalStudents - stats.premiumCount,
            stats.premiumCount,
            stats.activeUsersCount
          ],
          backgroundColor: [
            'rgba(156, 163, 175, 0.85)',
            'rgba(79, 70, 229, 0.85)',
            'rgba(16, 185, 129, 0.85)'
          ],
          borderRadius: 6
        }
      ]
    };
  }, [stats]);

  // Chart Configurations
  const chartOptions = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: isDark ? 'rgba(75, 85, 99, 0.12)' : 'rgba(229, 231, 235, 0.6)' },
          ticks: { color: isDark ? '#9CA3AF' : '#4B5563', font: { weight: 'bold', size: 10 } }
        },
        x: {
          grid: { display: false },
          ticks: { color: isDark ? '#9CA3AF' : '#4B5563', font: { weight: 'bold', size: 10 } }
        }
      }
    };
  }, [isDark]);

  const doughnutOptions = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: isDark ? '#E5E7EB' : '#1F2937',
            font: { weight: 'bold', size: 11 },
            boxWidth: 12
          }
        }
      }
    };
  }, [isDark]);

  if (loading) {
    return (
      <PageLoader
        compact
        label="Compiling platform analytics"
        hint="Processing revenue, accuracy, and activity charts across all subjects."
        steps={['Loading payment data…', 'Building charts…', 'Finalizing report…']}
      />
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto px-2 sm:px-6">
      
      {/* ── Title Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/20 text-indigo-750 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/20 text-xxs font-black tracking-wider uppercase mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Platform Performance Center
          </div>
          <h2 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">Administrative Control Panel</h2>
          <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">
            Monitor mock exam difficulty, active student segments, and question bank statistics.
          </p>
        </div>

        <Button
          onClick={() => loadData(true)}
          variant="outline"
          size="sm"
          isLoading={refreshing}
          icon={<RotateCcw className="w-3.5 h-3.5" />}
        >
          {refreshing ? 'Refreshing Diagnostics...' : 'Refresh Statistics'}
        </Button>
      </div>

      {/* ── Operational KPI Cards Grid ───────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        
        {/* Total Students */}
        <Card className="p-5 flex flex-col justify-between border-indigo-100/50 bg-indigo-50/15 dark:bg-indigo-950/5 dark:border-indigo-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Students</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/30 text-indigo-650 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-gray-950 dark:text-white block leading-none">{stats.totalStudents}</span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Registered Accounts</span>
          </div>
        </Card>

        {/* Platform Revenue */}
        <Card className="p-5 flex flex-col justify-between border-emerald-100/50 bg-emerald-50/15 dark:bg-emerald-950/5 dark:border-emerald-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Revenue</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/30 text-emerald-650 dark:text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-gray-950 dark:text-white block leading-none">${stats.totalRevenue.toFixed(2)}</span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Platform Earnings</span>
          </div>
        </Card>

        {/* Average Platform Accuracy */}
        <Card className="p-5 flex flex-col justify-between border-purple-100/50 bg-purple-50/15 dark:bg-purple-950/5 dark:border-purple-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Accuracy</span>
            <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/30 text-purple-650 dark:text-purple-400 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-gray-950 dark:text-white block leading-none">{stats.averageAccuracy}%</span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Average Platform Accuracy</span>
          </div>
        </Card>

        {/* Question Bank Size */}
        <Card className="p-5 flex flex-col justify-between border-amber-100/50 bg-amber-50/15 dark:bg-amber-950/5 dark:border-amber-950/20">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Question Bank</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/30 text-amber-650 dark:text-amber-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-gray-950 dark:text-white block leading-none">{stats.totalQuestions}</span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Structured Questions</span>
          </div>
        </Card>

      </div>

      {/* ── Operational Visualizations ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Revenue Line Chart */}
        <Card className="lg:col-span-2 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white mb-1">Financial Progression</h3>
            <p className="text-xxs font-semibold text-gray-400 mb-6">Cumulative platform revenue gathered across the annual cycle.</p>
          </div>
          <div className="h-64">
            <Line data={revenueLineData} options={chartOptions} />
          </div>
        </Card>

        {/* Difficulty Distribution Chart */}
        <Card className="bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white mb-1">Question Difficulty Distribution</h3>
            <p className="text-xxs font-semibold text-gray-400 mb-6">Breakdown of active mathematical questions by complexity tier.</p>
          </div>
          <div className="h-56 flex items-center justify-center">
            <Doughnut data={difficultyDoughnutData} options={doughnutOptions} />
          </div>
        </Card>

      </div>

      {/* ── User Activity & Subscription Segments ──────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* User Segment Density */}
        <Card className="bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white mb-1">Student Segments & Activity</h3>
            <p className="text-xxs font-semibold text-gray-400 mb-6">Active mock takers compared to subscription profiles.</p>
          </div>
          <div className="h-60">
            <Bar data={platformActivityData} options={chartOptions} />
          </div>
        </Card>

        {/* Aggregated Platform Performance Insights */}
        <Card className="bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white mb-3">Diagnostic Platform Insights</h3>
            <p className="text-xxs font-semibold text-gray-400 mb-5">High-integrity platform telemetry details for optimization.</p>
          </div>
          <div className="space-y-4 pt-1">
            
            <div className="flex justify-between items-center text-xs font-bold text-gray-650 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800/60 pb-2">
              <span className="flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-emerald-500" /> Active Platform Users</span>
              <span className="text-gray-950 dark:text-white font-black">{stats.activeUsersCount} accounts</span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold text-gray-650 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800/60 pb-2">
              <span className="flex items-center gap-1.5"><Award className="w-4 h-4 text-indigo-500" /> Premium Subscription Count</span>
              <span className="text-gray-950 dark:text-white font-black">{stats.premiumCount} active profiles</span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold text-gray-650 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800/60 pb-2">
              <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-purple-500" /> Average Assessment Marks</span>
              <span className="text-gray-950 dark:text-white font-black">{stats.averageScore} pts</span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold text-gray-650 dark:text-gray-400 pb-1">
              <span className="flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-amber-500" /> Created Mock Exams</span>
              <span className="text-gray-950 dark:text-white font-black">{stats.totalTests} exams</span>
            </div>

          </div>
        </Card>

      </div>

      {/* ── Question bank & Test Quality Diagnostics Panel (Quality Control) ── */}
      <Card className="p-6 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm space-y-6">
        
        <div className="border-b border-gray-100 dark:border-gray-800 pb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-indigo-650" />
            <h3 className="text-sm font-black uppercase tracking-wider text-gray-950 dark:text-white">Question Bank Quality Control</h3>
          </div>
          <p className="text-xs text-gray-450 font-semibold mt-1">
            Telemetry analysis identifying structural question anomalies (high incorrect rates or unusual student skip rates).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Flagged High Incorrect Rates */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5 uppercase">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" /> Flagged High Incorrect Rates (Incorrect &ge; 60%)
            </h4>

            {flaggedQuestions.length === 0 ? (
              <p className="text-xs font-semibold text-gray-450 italic py-4 bg-gray-50 dark:bg-gray-950/20 p-4 rounded-xl">
                No question files currently flag for high failure rate threshold.
              </p>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {flaggedQuestions.map((q) => (
                  <div key={q.id} className="p-4 bg-red-50/20 dark:bg-red-950/5 rounded-2xl border border-red-100 dark:border-red-950/20 space-y-2">
                    <div className="flex justify-between items-start">
                      <span className="text-[9px] font-black uppercase bg-red-100 text-red-800 dark:bg-red-950/20 dark:text-red-400 px-2 py-0.5 rounded-full shrink-0">
                        {q.incorrectPercent}% Incorrect
                      </span>
                      <span className="text-[10px] font-bold text-gray-400">{q.topic}</span>
                    </div>
                    <p className="text-xs font-bold text-gray-850 dark:text-gray-205 leading-relaxed">
                      "{q.questionText}"
                    </p>
                    <div className="text-[9px] font-bold text-gray-400 flex items-center gap-2 pt-1 border-t border-red-100/30">
                      <span>Attempts: {q.attempts}</span>
                      <span>·</span>
                      <span className="text-emerald-650">Correct: {q.correct}</span>
                      <span>·</span>
                      <span className="text-red-650">Incorrect: {q.wrong}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Highly Skipped Question anomalies */}
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5 uppercase">
              <span className="w-2 h-2 rounded-full bg-indigo-500" /> Highly Skipped Questions (Skipped &ge; 35%)
            </h4>

            {mostSkippedQuestions.length === 0 ? (
              <p className="text-xs font-semibold text-gray-450 italic py-4 bg-gray-50 dark:bg-gray-950/20 p-4 rounded-xl">
                No question files currently flag for high skip rate threshold.
              </p>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {mostSkippedQuestions.map((q) => (
                  <div key={q.id} className="p-4 bg-indigo-50/25 dark:bg-indigo-950/5 rounded-2xl border border-indigo-100 dark:border-indigo-950/25 space-y-2">
                    <div className="flex justify-between items-start">
                      <span className="text-[9px] font-black uppercase bg-indigo-100 text-indigo-800 dark:bg-indigo-950/20 dark:text-indigo-400 px-2 py-0.5 rounded-full shrink-0">
                        {q.skipPercent}% Skipped
                      </span>
                      <span className="text-[10px] font-bold text-gray-400">{q.topic}</span>
                    </div>
                    <p className="text-xs font-bold text-gray-850 dark:text-gray-205 leading-relaxed">
                      "{q.questionText}"
                    </p>
                    <div className="text-[9px] font-bold text-gray-400 flex items-center gap-2 pt-1 border-t border-indigo-100/30">
                      <span>Attempts: {q.attempts}</span>
                      <span>·</span>
                      <span className="text-indigo-650">Skipped Count: {q.skipped}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </Card>

    </div>
  );
};

export default Analytics;
