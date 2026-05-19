import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../../firebase/config';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { getActiveSubjects } from '../../admin/services/subjectService';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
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
import { motion, AnimatePresence } from 'framer-motion';
import Card from '../../components/shared/Card';
import Skeleton from '../../components/shared/Skeleton';
import Button from '../../components/shared/Button';
import {
  TrendingUp,
  BookOpen,
  CheckCircle,
  AlertCircle,
  Clock,
  Target,
  Award,
  ChevronRight,
  BarChart3,
  Inbox,
  Search,
  Zap,
  HelpCircle,
  Sparkles,
  Trophy,
  Activity,
  ArrowUpRight,
  RotateCcw
} from 'lucide-react';

// Register all Chart.js components including ArcElement for Doughnut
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

const StudentAnalytics = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  // Loading and core states
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [leaderboardRank, setLeaderboardRank] = useState(null);
  
  // Interactive UI Filters
  const [historySearch, setHistorySearch] = useState('');
  const [historySubjectFilter, setHistorySubjectFilter] = useState('all');
  const [historySortKey, setHistorySortKey] = useState('date_desc'); // date_desc, score_desc, accuracy_desc

  // Fetch student performance data
  const fetchData = async () => {
    if (!currentUser) return;
    try {
      setLoading(true);
      
      // 1. Fetch subjects, questions, student results, and global leaderboard in parallel
      const [subjectsSnap, questionsSnap, resultsSnap, leaderboardSnap] = await Promise.all([
        getDocs(collection(db, 'subjects')),
        getDocs(collection(db, 'questions')),
        getDocs(query(collection(db, 'results'), where('userId', '==', currentUser.uid))),
        getDocs(collection(db, 'leaderboard'))
      ]);

      const activeSubjects = subjectsSnap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(s => s.isActive);
      setSubjects(activeSubjects);

      const allQuestions = questionsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setQuestions(allQuestions);

      // Sort client-side by submittedAt ascending for timeline trends
      const studentResults = resultsSnap.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) => (a.submittedAt || '').localeCompare(b.submittedAt || ''));
      setResults(studentResults);

      // 2. Compute current overall student standing rank
      const allLeaderboard = leaderboardSnap.docs.map(doc => doc.data());
      // Aggregate overall rankings
      const userScores = {};
      allLeaderboard.forEach(entry => {
        if (!entry.uid) return;
        if (!userScores[entry.uid]) {
          userScores[entry.uid] = { uid: entry.uid, score: 0, accuracySum: 0, count: 0, timeTaken: 0, timestamp: entry.timestamp };
        }
        const u = userScores[entry.uid];
        u.score += entry.score || 0;
        u.accuracySum += entry.accuracy || 0;
        u.count += 1;
        u.timeTaken += entry.timeTaken || 0;
        if (entry.timestamp > u.timestamp) u.timestamp = entry.timestamp;
      });

      const sortedOverall = Object.values(userScores).sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.accuracySum/b.count !== a.accuracySum/a.count) return (b.accuracySum/b.count) - (a.accuracySum/a.count);
        return a.timeTaken - b.timeTaken;
      });

      const myIdx = sortedOverall.findIndex(e => e.uid === currentUser.uid);
      setLeaderboardRank(myIdx !== -1 ? myIdx + 1 : null);

    } catch (error) {
      console.error('Error fetching analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentUser]);

  // ── Derived KPI summaries ──────────────────────────────────────────────────
  const totalAttempted = results.length;
  
  const stats = useMemo(() => {
    if (totalAttempted === 0) return { avgScore: 0, peakScore: 0, lowestScore: 0, avgAccuracy: 0, completionRate: 100, timeInvested: 0 };
    
    const scores = results.map(r => r.score || 0);
    const accuracies = results.map(r => r.accuracy || 0);
    const timeSum = results.reduce((acc, curr) => acc + (curr.timeTaken || 0), 0);
    
    // Assume started tests that were successfully submitted have a submittedAt timestamp
    // Real completion rate = 100% since results represent successfully submitted assessments
    const completionRate = 100; 

    return {
      avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / totalAttempted),
      peakScore: Math.max(...scores),
      lowestScore: Math.min(...scores),
      avgAccuracy: Math.round(accuracies.reduce((a, b) => a + b, 0) / totalAttempted),
      completionRate,
      timeInvested: timeSum
    };
  }, [results, totalAttempted]);

  // ── Question-Level Accuracy Analysis (Correct vs Wrong vs Skipped) ─────────
  const questionBreakdown = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    
    results.forEach(res => {
      correct += res.correctAnswers || 0;
      wrong += res.wrongAnswers || 0;
      skipped += res.skippedAnswers || 0;
    });

    const total = correct + wrong + skipped;
    return { correct, wrong, skipped, total };
  }, [results]);

  // ── Strong & Weak Topic Identification ─────────────────────────────────────
  const topicAnalysis = useMemo(() => {
    const topicTracker = {}; // { topic: { correct: 0, total: 0 } }
    
    // Map question list by ID for O(1) lookups
    const questionMap = {};
    questions.forEach(q => { questionMap[q.id] = q; });

    results.forEach(res => {
      const selected = res.selectedAnswers || {};
      
      // Look up questionIds from this result or test fallback
      const qIds = res.questionIds || [];
      qIds.forEach(qId => {
        const q = questionMap[qId];
        if (!q || !q.topic) return;

        const topic = q.topic.trim();
        if (!topicTracker[topic]) {
          topicTracker[topic] = { correct: 0, attempted: 0 };
        }

        const answer = selected[qId];
        topicTracker[topic].attempted += 1;
        if (answer === q.answer) {
          topicTracker[topic].correct += 1;
        }
      });
    });

    const strong = [];
    const improvement = [];

    Object.entries(topicTracker).forEach(([topic, data]) => {
      const accuracy = Math.round((data.correct / data.attempted) * 100);
      if (accuracy >= 75) {
        strong.push({ topic, accuracy });
      } else {
        improvement.push({ topic, accuracy });
      }
    });

    return {
      strong: strong.sort((a, b) => b.accuracy - a.accuracy),
      improvement: improvement.sort((a, b) => a.accuracy - b.accuracy)
    };
  }, [results, questions]);

  // ── Performance Insights Engine ────────────────────────────────────────────
  const insights = useMemo(() => {
    const list = [];
    if (totalAttempted < 1) return list;

    // Insight 1: Progression
    if (totalAttempted >= 2) {
      const half = Math.floor(totalAttempted / 2);
      const early = results.slice(0, half);
      const recent = results.slice(half);
      
      const earlyAvg = early.reduce((acc, curr) => acc + curr.accuracy, 0) / early.length;
      const recentAvg = recent.reduce((acc, curr) => acc + curr.accuracy, 0) / recent.length;

      if (recentAvg > earlyAvg) {
        list.push(`📈 You improved your accuracy by ${Math.round(recentAvg - earlyAvg)}% compared to your early sessions. Phenomenal progress!`);
      } else if (recentAvg === earlyAvg) {
        list.push(`🎯 Your performance is remarkably consistent. Keep up the high standard of precision.`);
      } else {
        list.push(`🧠 Your recent scores show a slight dip. We recommend revisiting questions marked for review to solidify core concepts.`);
      }
    } else {
      list.push(`✨ Welcome to QuizMatrix analytics! Complete additional tests to reveal deep chronological progression trends.`);
    }

    // Insight 2: Subject-specific callouts
    const subjectAverages = {};
    results.forEach(res => {
      if (!res.subjectId) return;
      if (!subjectAverages[res.subjectId]) {
        subjectAverages[res.subjectId] = { sum: 0, count: 0 };
      }
      subjectAverages[res.subjectId].sum += res.accuracy || 0;
      subjectAverages[res.subjectId].count += 1;
    });

    let bestSubId = null;
    let worstSubId = null;
    let maxAcc = -1;
    let minAcc = 101;

    Object.entries(subjectAverages).forEach(([subId, data]) => {
      const avg = data.sum / data.count;
      if (avg > maxAcc) {
        maxAcc = avg;
        bestSubId = subId;
      }
      if (avg < minAcc) {
        minAcc = avg;
        worstSubId = subId;
      }
    });

    if (bestSubId) {
      const bestName = subjects.find(s => s.id === bestSubId)?.name || 'Mathematics';
      list.push(`🥇 Outstanding performance in ${bestName}! Your command of this subject is a massive boost to your overall rank.`);
    }

    if (worstSubId && worstSubId !== bestSubId && minAcc < 70) {
      const worstName = subjects.find(s => s.id === worstSubId)?.name || 'Science';
      list.push(`💡 Focused practice in ${worstName} is recommended. Improving this field will maximize your overall leaderboard rank!`);
    } else if (topicAnalysis.improvement.length > 0) {
      const suggestTopic = topicAnalysis.improvement[0].topic;
      list.push(`📝 Practice recommended: Attempt extra tests in ${suggestTopic} to elevate your skill levels.`);
    }

    return list;
  }, [results, totalAttempted, subjects, topicAnalysis]);

  // ── Goals Tracker ──────────────────────────────────────────────────────────
  const goals = useMemo(() => {
    return [
      {
        id: 'mock_master',
        title: 'Mock Assessment Master',
        desc: 'Complete 5 structured assessments',
        target: 5,
        current: totalAttempted,
        percent: Math.min(Math.round((totalAttempted / 5) * 100), 100)
      },
      {
        id: 'accuracy_championship',
        title: 'Accuracy Champion',
        desc: 'Achieve average accuracy above 80%',
        target: 80,
        current: stats.avgAccuracy,
        percent: Math.min(Math.round((stats.avgAccuracy / 80) * 100), 100)
      },
      {
        id: 'top_scoring_target',
        title: 'Top Performance Goal',
        desc: 'Achieve a score of 85% or higher in any test',
        target: 85,
        current: stats.peakScore,
        percent: Math.min(Math.round((stats.peakScore / 85) * 100), 100)
      }
    ];
  }, [totalAttempted, stats]);

  // ── Chart Configurations ───────────────────────────────────────────────────
  const trendLineData = useMemo(() => {
    if (results.length === 0) return null;
    return {
      labels: results.map((_, idx) => `#${idx + 1}`),
      datasets: [
        {
          label: 'Session Accuracy',
          data: results.map(r => r.accuracy || 0),
          borderColor: 'rgb(79, 70, 229)',
          backgroundColor: 'rgba(79, 70, 229, 0.08)',
          borderWidth: 3,
          pointBackgroundColor: 'rgb(79, 70, 229)',
          pointBorderColor: '#FFF',
          pointBorderWidth: 2,
          pointRadius: 5,
          pointHoverRadius: 7,
          fill: true,
          tension: 0.3
        }
      ]
    };
  }, [results]);

  const subjectBarData = useMemo(() => {
    if (results.length === 0) return null;
    const subjectMap = {};
    results.forEach(res => {
      if (!res.subjectId) return;
      if (!subjectMap[res.subjectId]) {
        subjectMap[res.subjectId] = { sum: 0, count: 0 };
      }
      subjectMap[res.subjectId].sum += res.accuracy || 0;
      subjectMap[res.subjectId].count += 1;
    });

    const labels = [];
    const values = [];
    const colors = ['rgba(79, 70, 229, 0.85)', 'rgba(16, 185, 129, 0.85)', 'rgba(245, 158, 11, 0.85)', 'rgba(239, 68, 68, 0.85)'];

    Object.entries(subjectMap).forEach(([subId, data], index) => {
      const s = subjects.find(sub => sub.id === subId);
      labels.push(s ? s.name : 'Unknown');
      values.push(Math.round(data.sum / data.count));
    });

    return {
      labels,
      datasets: [
        {
          label: 'Average Accuracy',
          data: values,
          backgroundColor: colors.slice(0, labels.length),
          borderRadius: 8
        }
      ]
    };
  }, [results, subjects]);

  const pieData = useMemo(() => {
    return {
      labels: ['Correct', 'Incorrect', 'Skipped'],
      datasets: [
        {
          data: [
            questionBreakdown.correct,
            questionBreakdown.wrong,
            questionBreakdown.skipped
          ],
          backgroundColor: [
            'rgba(16, 185, 129, 0.85)', // emerald
            'rgba(239, 68, 68, 0.85)',  // red
            'rgba(156, 163, 175, 0.85)'  // gray
          ],
          borderWidth: 0
        }
      ]
    };
  }, [questionBreakdown]);

  // Chart Options
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        min: 0,
        max: 100,
        ticks: { color: '#9CA3AF', font: { weight: 'bold', size: 10 } },
        grid: { color: 'rgba(156, 163, 175, 0.08)' }
      },
      x: {
        ticks: { color: '#9CA3AF', font: { weight: 'bold', size: 10 } },
        grid: { display: false }
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 10,
          font: { weight: 'bold', size: 11 },
          color: '#6B7280'
        }
      }
    }
  };

  // ── History Filter / Sort / Search Logic ────────────────────────────────────
  const processedHistory = useMemo(() => {
    let list = [...results];

    // Filter by subject
    if (historySubjectFilter !== 'all') {
      list = list.filter(r => r.subjectId === historySubjectFilter);
    }

    // Search term matching (subject or test score)
    if (historySearch.trim()) {
      const term = historySearch.toLowerCase().trim();
      list = list.filter(r => {
        const sub = subjects.find(s => s.id === r.subjectId);
        const subName = sub ? sub.name.toLowerCase() : '';
        return subName.includes(term) || r.score.toString() === term;
      });
    }

    // Sort mappings
    return list.sort((a, b) => {
      if (historySortKey === 'date_desc') {
        return (b.submittedAt || '').localeCompare(a.submittedAt || '');
      }
      if (historySortKey === 'score_desc') {
        return (b.score || 0) - (a.score || 0);
      }
      if (historySortKey === 'accuracy_desc') {
        return (b.accuracy || 0) - (a.accuracy || 0);
      }
      return 0;
    });
  }, [results, historySearch, historySubjectFilter, historySortKey, subjects]);

  const formatTime = (s) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  if (loading) {
    return <PageLoader label="Analyzing your learning diagnostics..." />;
  }

  // ── Empty State Design ─────────────────────────────────────────────────────
  if (totalAttempted === 0) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <Card className="p-16 flex flex-col items-center justify-center space-y-6 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-xl">
          <div className="p-5 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 rounded-full border border-indigo-100 dark:border-indigo-900/20">
            <Activity className="w-12 h-12" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-gray-950 dark:text-white tracking-tight">No Performance Data Yet</h2>
            <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 max-w-sm mx-auto leading-relaxed">
              Complete mock assessments to generate real-time performance analytics, learning trends, and insights.
            </p>
          </div>
          <Button onClick={() => navigate('/student/dashboard')} variant="gradient">
            Attempt First Mock Test
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 px-2 sm:px-6">
      
      {/* ── Title Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/20 text-indigo-750 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/20 text-xxs font-black tracking-wider uppercase mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Learning Diagnostics Center
          </div>
          <h1 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">Academic Performance</h1>
          <p className="text-sm font-semibold text-gray-500 dark:text-gray-450 mt-1">
            Data-driven summary based on your last {totalAttempted} test attempts.
          </p>
        </div>

        <Button
          onClick={fetchData}
          variant="outline"
          size="sm"
          icon={<RotateCcw className="w-3.5 h-3.5" />}
        >
          Refresh Insights
        </Button>
      </div>

      {/* ── Student Rank & Summary KPI Grid ─────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        
        {/* Metric Card 1: Total Attempted */}
        <Card className="p-5 flex flex-col justify-between border-indigo-100/50 bg-indigo-50/15 dark:bg-indigo-950/5 dark:border-indigo-950/20 h-full">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Completed</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/30 text-indigo-650 dark:text-indigo-400 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-gray-950 dark:text-white block leading-none">{totalAttempted}</span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Mock Assessments</span>
          </div>
        </Card>

        {/* Metric Card 2: Average Accuracy */}
        <Card className="p-5 flex flex-col justify-between border-purple-100/50 bg-purple-50/15 dark:bg-purple-950/5 dark:border-purple-950/20 h-full">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Accuracy</span>
            <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950/30 text-purple-650 dark:text-purple-400 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-gray-950 dark:text-white block leading-none">{stats.avgAccuracy}%</span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Overall Average</span>
          </div>
        </Card>

        {/* Metric Card 3: Scores range */}
        <Card className="p-5 flex flex-col justify-between border-emerald-100/50 bg-emerald-50/15 dark:bg-emerald-950/5 dark:border-emerald-950/20 h-full">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Scores Range</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/30 text-emerald-650 dark:text-emerald-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-gray-950 dark:text-white leading-none">{stats.peakScore}</span>
              <span className="text-xs text-gray-400 font-extrabold uppercase">Peak</span>
              <span className="text-lg font-bold text-gray-500 leading-none">/ {stats.lowestScore}</span>
              <span className="text-[10px] text-gray-400 font-bold uppercase">Low</span>
            </div>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Points Range</span>
          </div>
        </Card>

        {/* Metric Card 4: Global Standing */}
        <Card className="p-5 flex flex-col justify-between border-amber-100/50 bg-amber-50/15 dark:bg-amber-950/5 dark:border-amber-950/20 h-full">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-gray-400 dark:text-gray-550 uppercase tracking-widest">Standings</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/30 text-amber-650 dark:text-amber-400 flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-gray-950 dark:text-white block leading-none">
              {leaderboardRank ? `#${leaderboardRank}` : 'Unranked'}
            </span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider block mt-1">Global Platform Rank</span>
          </div>
        </Card>

      </div>

      {/* ── Actionable Insights Engine Cards ─────────────────────────────────── */}
      <Card className="p-6 bg-gradient-to-br from-indigo-950 to-indigo-900 border-none text-white shadow-xl shadow-indigo-150/10 dark:shadow-none">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-indigo-300 animate-pulse" />
          <h3 className="text-sm font-black uppercase tracking-wider text-indigo-200">Diagnostics Insights</h3>
        </div>
        <div className="space-y-3">
          {insights.map((insight, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.15 }}
              className="flex items-start gap-2.5 bg-white/5 border border-white/5 p-3.5 rounded-2xl text-xs font-semibold leading-relaxed"
            >
              <span>{insight}</span>
            </motion.div>
          ))}
        </div>
      </Card>

      {/* ── Chronological Performance Trends & Subject Analysis ────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Trend Line Chart */}
        <Card className="p-6 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4.5 h-4.5 text-indigo-650" />
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white">Accuracy Progression</h3>
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Chronological Trend</span>
            </div>
            <p className="text-xs text-gray-400 font-semibold mb-6">
              Track precision and scores over successive testing attempts to measure learning stability.
            </p>
          </div>
          <div className="h-60">
            {trendLineData && <Line data={trendLineData} options={chartOptions} />}
          </div>
        </Card>

        {/* Subject Average Bar Chart */}
        <Card className="p-6 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4.5 h-4.5 text-emerald-650" />
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white">Subject-wise Average</h3>
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Subject Comparison</span>
            </div>
            <p className="text-xs text-gray-400 font-semibold mb-6">
              Analyze strengths across mathematics, science, reasoning, and other disciplines.
            </p>
          </div>
          <div className="h-60">
            {subjectBarData && <Bar data={subjectBarData} options={chartOptions} />}
          </div>
        </Card>

      </div>

      {/* ── Strong & Weak Topics + Accuracy Distribution ─────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Strong Areas Card */}
        <Card className="p-5 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
            <CheckCircle className="w-4 h-4 text-emerald-500" />
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white">Strong Topics</h3>
          </div>
          {topicAnalysis.strong.length === 0 ? (
            <p className="text-xs font-semibold text-gray-400 italic py-4">No topics above 75% accuracy registered yet.</p>
          ) : (
            <div className="space-y-4 pt-1">
              {topicAnalysis.strong.map((item, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between items-center text-xs font-bold text-gray-850 dark:text-gray-205">
                    <span>{item.topic}</span>
                    <span className="text-emerald-650">{item.accuracy}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-50 dark:bg-gray-800 overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${item.accuracy}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Needs Practice Card */}
        <Card className="p-5 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm">
          <div className="flex items-center gap-2 mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
            <AlertCircle className="w-4 h-4 text-indigo-500" />
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white">Practice Recommended</h3>
          </div>
          {topicAnalysis.improvement.length === 0 ? (
            <p className="text-xs font-semibold text-gray-400 italic py-4">All topics are currently at strong skill levels.</p>
          ) : (
            <div className="space-y-4 pt-1">
              {topicAnalysis.improvement.map((item, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between items-center text-xs font-bold text-gray-850 dark:text-gray-205">
                    <span>{item.topic}</span>
                    <span className="text-indigo-650">{item.accuracy}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-50 dark:bg-gray-800 overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${item.accuracy}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Accuracy Doughnut Chart */}
        <Card className="p-5 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
            <Target className="w-4 h-4 text-purple-500" />
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white">Answer Accuracy</h3>
          </div>
          <div className="h-44 relative flex items-center justify-center">
            <Doughnut data={pieData} options={doughnutOptions} />
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-xxs font-bold text-gray-400 dark:text-gray-500 border-t border-gray-100 dark:border-gray-800/60 pt-3 mt-2">
            <div>
              <span className="block text-emerald-650 text-xs font-black">{questionBreakdown.correct}</span>
              Correct
            </div>
            <div>
              <span className="block text-red-500 text-xs font-black">{questionBreakdown.wrong}</span>
              Wrong
            </div>
            <div>
              <span className="block text-gray-500 text-xs font-black">{questionBreakdown.skipped}</span>
              Skipped
            </div>
          </div>
        </Card>

      </div>

      {/* ── Goals & Progress Tracking ────────────────────────────────────────── */}
      <Card className="p-6 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3.5 mb-5">
          <div className="flex items-center gap-2">
            <Zap className="w-4.5 h-4.5 text-indigo-650" />
            <h3 className="text-xs font-black uppercase tracking-wider text-gray-950 dark:text-white">Target Targets & Progress</h3>
          </div>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Motivational Milestones</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {goals.map((goal) => {
            const isCompleted = goal.percent >= 100;
            return (
              <div key={goal.id} className="p-4 bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-150 dark:border-gray-900/40 flex flex-col justify-between space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[80%]">
                      {goal.title}
                    </h4>
                    {isCompleted ? (
                      <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-450 uppercase tracking-wider shrink-0">
                        Achieved
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-indigo-100 text-indigo-800 dark:bg-indigo-950/20 dark:text-indigo-400 uppercase tracking-wider shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-500 font-semibold">{goal.desc}</p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-[10px] font-bold text-gray-450">
                    <span>Progress: {goal.current} / {goal.target}</span>
                    <span>{goal.percent}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${isCompleted ? 'bg-emerald-500' : 'bg-indigo-600'}`} 
                      style={{ width: `${goal.percent}%` }} 
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* ── Test History & Analytics Dashboard ────────────────────────────── */}
      <Card className="overflow-hidden bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-800 shadow-sm">
        
        {/* Controls Header */}
        <div className="px-6 py-5 border-b border-gray-150 dark:border-gray-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-black text-gray-950 dark:text-white text-base tracking-tight">Test Attempt History</h3>
            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mt-0.5">
              Filtered: {processedHistory.length} attempts
            </p>
          </div>

          {/* Interactive controls */}
          <div className="flex flex-wrap items-center gap-3">
            
            {/* Search Input */}
            <div className="relative">
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search score or subject..."
                className="pl-8 pr-3 py-1.5 bg-gray-50 dark:bg-gray-950 border border-gray-250 dark:border-gray-900/40 rounded-xl text-xxs font-bold text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-650 w-44"
              />
              <Search className="w-3 h-3 absolute left-2.5 top-2.5 text-gray-400" />
            </div>

            {/* Subject Filter */}
            <select
              value={historySubjectFilter}
              onChange={(e) => setHistorySubjectFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-gray-50 dark:bg-gray-950 border border-gray-250 dark:border-gray-900/40 rounded-xl text-xxs font-bold text-gray-700 dark:text-gray-300 focus:outline-none cursor-pointer"
            >
              <option value="all">All Subjects</option>
              {subjects.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>

            {/* Sort Key Selector */}
            <select
              value={historySortKey}
              onChange={(e) => setHistorySortKey(e.target.value)}
              className="px-2.5 py-1.5 bg-gray-50 dark:bg-gray-950 border border-gray-250 dark:border-gray-900/40 rounded-xl text-xxs font-bold text-gray-700 dark:text-gray-300 focus:outline-none cursor-pointer"
            >
              <option value="date_desc">Latest Date</option>
              <option value="score_desc">Highest Score</option>
              <option value="accuracy_desc">Highest Accuracy</option>
            </select>

          </div>
        </div>

        {/* History Table */}
        <div className="divide-y divide-gray-100 dark:divide-gray-800/40">
          <AnimatePresence mode="wait">
            {processedHistory.length === 0 ? (
              <motion.div
                key="history_empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-16 text-center text-xs font-bold text-gray-400 italic"
              >
                No matching attempt history found.
              </motion.div>
            ) : (
              processedHistory.map((r, idx) => {
                const sub = subjects.find(s => s.id === r.subjectId);
                const dateObj = r.submittedAt ? new Date(r.submittedAt) : null;
                const date = dateObj ? dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
                
                // Expiry Logic: question review details is preserved for 15 days
                const daysDiff = dateObj ? (Date.now() - dateObj.getTime()) / (1000 * 3600 * 24) : 0;
                const isExpired = daysDiff > 15;

                const isGood = r.accuracy >= 70;
                const isMid  = r.accuracy >= 40;

                return (
                  <motion.div
                    key={r.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.02 }}
                    onClick={() => navigate(`/student/result/${r.id}`)}
                    className="px-6 py-4 flex items-center gap-4 hover:bg-gray-50/50 dark:hover:bg-gray-850/15 cursor-pointer transition-colors group justify-between"
                  >
                    
                    <div className="flex items-center gap-4 min-w-0">
                      {/* Accuracy Percentage Indicator */}
                      <div className={`w-11 h-11 rounded-full flex items-center justify-center font-black text-xs shrink-0 border-2 ${
                        isGood ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400' :
                        isMid  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400' :
                                 'border-red-400 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400'
                      }`}>
                        {r.accuracy}%
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-gray-900 dark:text-gray-100 truncate">
                            {sub ? sub.name : 'Attempted Subject'}
                          </span>
                          {r.isCustomTest && (
                            <span className="text-[8px] font-black uppercase bg-purple-100 dark:bg-purple-950/30 text-purple-750 dark:text-purple-400 px-1.5 py-0.5 rounded-full shrink-0">
                              Custom Test
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-[9px] font-bold text-gray-400 dark:text-gray-500">
                          <span>{date}</span>
                          <span className="opacity-40">·</span>
                          <span className="text-gray-700 dark:text-gray-300 font-extrabold">{r.score} / {r.totalMarks} pts</span>
                          <span className="opacity-40">·</span>
                          <span className="flex items-center gap-0.5 text-emerald-600"><CheckCircle className="w-2.5 h-2.5" /> {r.correctAnswers}</span>
                          <span className="flex items-center gap-0.5 text-red-500"><AlertCircle className="w-2.5 h-2.5" /> {r.wrongAnswers}</span>
                          <span className="flex items-center gap-0.5"><Clock className="w-2.5 h-2.5" /> {formatTime(r.timeTaken)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isExpired ? (
                        <span className="px-2 py-0.5 rounded-full text-[8px] font-extrabold bg-gray-100 text-gray-450 dark:bg-gray-950/35 uppercase tracking-wide">
                          Preserved
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[8px] font-extrabold bg-green-50 text-green-700 dark:bg-green-950/15 dark:text-green-450 uppercase tracking-wide">
                          Active Review
                        </span>
                      )}
                      
                      <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-colors shrink-0" />
                    </div>

                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>

      </Card>

    </div>
  );
};

export default StudentAnalytics;
