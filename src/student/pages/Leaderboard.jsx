import { collection, getDocs } from 'firebase/firestore';
import { AnimatePresence, motion } from 'framer-motion';
import {
    BookOpen,
    Clock,
    Info,
    Lock,
    RefreshCw,
    Search,
    ShieldCheck,
    Target,
    TrendingUp,
    Trophy,
    Zap
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import PageLoader from '../../components/shared/PageLoader';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import { getCachedLeaderboard } from '../../services/leaderboardCacheService';
import { isAdmin } from '../../utils/authHelpers';
import { getUserSubscriptions } from '../services/studentService';

// ── Time range filter helpers ────────────────────────────────────────────────
const getStartDateForRange = (range) => {
  const now = new Date();
  if (range === 'daily') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  }
  if (range === 'weekly') {
    return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  }
  if (range === 'monthly') {
    return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  return null; // all-time
};

// ── Privacy-Safe Name Masking Helper ─────────────────────────────────────────
const maskName = (name) => {
  if (!name) return 'Student';
  const parts = name.trim().split(' ');
  if (parts.length === 1) {
    const first = parts[0];
    if (first.length <= 2) return first;
    return `${first.substring(0, 1)}***${first.substring(first.length - 1)}`;
  }
  const firstName = parts[0];
  const lastName = parts[parts.length - 1];
  return `${firstName.substring(0, 1)}*** ${lastName.substring(0, 1)}.`;
};

// ── Academic Recognition Badges ──────────────────────────────────────────────
const RankBadge = ({ index }) => {
  if (index === 0) return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-700 border border-amber-250 dark:bg-amber-950/20 dark:text-amber-400">
      🥇 Gold Performer
    </span>
  );
  if (index === 1) return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-slate-50 text-slate-700 border border-slate-205 dark:bg-slate-900/20 dark:text-slate-400">
      🥈 Silver Performer
    </span>
  );
  if (index === 2) return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-orange-50 text-orange-700 border border-orange-250 dark:bg-orange-950/20 dark:text-orange-400">
      🥉 Bronze Performer
    </span>
  );
  return (
    <span className="text-gray-400 dark:text-gray-500 font-extrabold text-sm pl-2">
      #{index + 1}
    </span>
  );
};

const Leaderboard = () => {
  const { currentUser, userData } = useAuth();
  const [hasAccess, setHasAccess] = useState(false);
  
  // Filtering States
  const [activeRange, setActiveRange] = useState('alltime'); // 'daily', 'weekly', 'monthly', 'alltime'
  const [selectedSubject, setSelectedSubject] = useState('all'); // 'all' (Overall), or specific subjectName
  const [searchTerm, setSearchTerm] = useState('');
  
  // Data States
  const [rawEntries, setRawEntries] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Load raw leaderboard data and subjects list
  const loadData = useCallback(async (isSilent = false) => {
    if (isSilent) setRefreshing(true);
    else setLoading(true);

    try {
      const subscriptions = currentUser ? await getUserSubscriptions(currentUser.uid) : [];
      const access = isAdmin(userData) || subscriptions.length > 0;
      setHasAccess(access);

      if (!access) {
        setRawEntries([]);
        setSubjects([]);
        return;
      }

      // 1. Fetch subjects to populate filtering list
      const subjectsSnap = await getDocs(collection(db, 'subjects'));
      const activeSubjects = subjectsSnap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(s => s.isActive);
      setSubjects(activeSubjects);

      const subjectIds = activeSubjects.map((s) => s.id);
      const leaderboardData = await getCachedLeaderboard(subjectIds, isSilent);
      setRawEntries(leaderboardData.map((e) => ({
        ...e,
        subject: activeSubjects.find((s) => s.id === e.subjectId)?.name || e.subjectId,
      })));
    } catch (err) {
      console.error('Leaderboard load failed:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Process data: Apply time-range filter, subject grouping, strict sorting
  const getProcessedLeaderboard = () => {
    let list = [...rawEntries];

    // 1. Apply date filters (Daily, Weekly, Monthly)
    const rangeStart = getStartDateForRange(activeRange);
    if (rangeStart) {
      list = list.filter(e => e.timestamp >= rangeStart);
    }

    // 2. Apply Subject Isolation or Overall Aggregation
    if (selectedSubject !== 'all') {
      // Direct subject filter
      list = list.filter(e => e.subject === selectedSubject);
    } else {
      // Overall Aggregation: Sum scores/time and average accuracies per student
      const userAggregation = {};
      list.forEach(e => {
        if (!e.uid) return;
        if (!userAggregation[e.uid]) {
          userAggregation[e.uid] = {
            uid: e.uid,
            studentName: e.studentName,
            score: 0,
            accuracySum: 0,
            count: 0,
            timeTaken: 0,
            timestamp: e.timestamp
          };
        }
        const user = userAggregation[e.uid];
        user.score += e.score || 0;
        user.accuracySum += e.accuracy || 0;
        user.count += 1;
        user.timeTaken += e.timeTaken || 0;
        if (e.timestamp > user.timestamp) {
          user.timestamp = e.timestamp;
        }
      });

      list = Object.values(userAggregation).map(user => ({
        uid: user.uid,
        studentName: user.studentName,
        subject: 'Overall',
        score: user.score,
        accuracy: Math.round(user.accuracySum / user.count),
        timeTaken: user.timeTaken,
        timestamp: user.timestamp
      }));
    }

    // 3. Dynamic Tie-Breaking Sort Logic:
    //    Priority: Higher Score -> Higher Accuracy -> Less Time Taken -> Latest Test Submission
    const sorted = list.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      if (a.timeTaken !== b.timeTaken) return a.timeTaken - b.timeTaken;
      return new Date(b.timestamp) - new Date(a.timestamp);
    });

    // 4. Apply real-time search filters
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      return sorted
        .map((e, index) => ({ ...e, originalRank: index + 1 }))
        .filter((e) => 
          maskName(e.studentName).toLowerCase().includes(term) ||
          e.subject.toLowerCase().includes(term) ||
          e.originalRank.toString() === term
        );
    }

    return sorted.map((e, index) => ({ ...e, originalRank: index + 1 }));
  };

  const processedList = getProcessedLeaderboard();
  
  // Find current student's performance metrics
  const myRecord = processedList.find(e => e.uid === currentUser?.uid);
  const myRank = myRecord ? myRecord.originalRank : null;

  // Simple academic insights panel stats
  const topScore = processedList.length > 0 ? processedList[0].score : 0;
  const avgAccuracy = processedList.length > 0 
    ? Math.round(processedList.reduce((acc, curr) => acc + curr.accuracy, 0) / processedList.length) 
    : 0;

  if (loading) {
    return (
      <PageLoader
        label="Loading leaderboard"
        hint="Ranking students by score for the selected subject."
        steps={['Fetching rankings…', 'Applying filters…']}
      />
    );
  }

  if (!hasAccess) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="glass-panel border-indigo-150/40 dark:border-gray-800/40 p-8 sm:p-12 shadow-2xl relative overflow-hidden rounded-3xl"
        >
          {/* Decorative gradients */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Locked Badge Icon */}
          <div className="relative mx-auto flex items-center justify-center p-5 bg-gradient-to-tr from-indigo-50 to-indigo-100 dark:from-indigo-950/20 dark:to-indigo-900/30 text-indigo-650 dark:text-indigo-400 rounded-full w-24 h-24 border border-indigo-150/30 dark:border-indigo-900/20 shadow-lg shadow-indigo-100/20 dark:shadow-none mb-6">
            <Lock className="w-10 h-10 animate-pulse" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100/40 dark:border-indigo-900/25 text-xxs font-black tracking-wider uppercase mb-4">
            🏆 Subject Access Required
          </div>

          <h2 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight sm:text-4xl max-w-lg mx-auto leading-tight">
            Unlock subject access to view full leaderboards
          </h2>
          <p className="mt-4 text-sm font-semibold text-gray-500 dark:text-gray-400 max-w-xl mx-auto leading-relaxed">
            Leaderboard rankings are available once you have access to at least one subject. Unlock the subject you need to start comparing performance.
          </p>

          {/* Pricing link CTA */}
          <div className="mt-8 flex flex-col sm:flex-row justify-center items-center gap-4">
            <Link to="/student/pricing">
              <Button variant="gradient" size="lg" icon={<Trophy className="w-5 h-5" />}>
                View Access Plans
              </Button>
            </Link>
            <Link to="/student/dashboard">
              <Button variant="outline" size="lg">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-2 sm:px-6">
      
      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/20 text-xxs font-black tracking-wider uppercase mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> High Integrity Leaderboard
          </div>
          <h2 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">Leaderboard Rankings</h2>
          <p className="text-sm font-semibold text-gray-500 mt-1">
            Official academic performance metrics based on validated exam attempts.
          </p>
        </div>

        <Button
          onClick={() => loadData(true)}
          variant="outline"
          size="sm"
          isLoading={refreshing}
          icon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          {refreshing ? 'Updating Standings...' : 'Refresh Standings'}
        </Button>
      </div>

      {/* ── Student Insight Dashboard Panel ──────────────────────────────────── */}
      {processedList.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-650 dark:text-indigo-400 rounded-2xl border border-indigo-100 dark:border-indigo-900/20">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Your Rank</span>
              <span className="text-xl font-black text-gray-900 dark:text-white mt-0.5 block">
                {myRank ? `#${myRank}` : 'Unranked'}
              </span>
            </div>
          </Card>

          <Card className="p-5 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-650 dark:text-emerald-400 rounded-2xl border border-emerald-100 dark:border-emerald-900/20">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Peak Score</span>
              <span className="text-xl font-black text-gray-900 dark:text-white mt-0.5 block">
                {topScore} pts
              </span>
            </div>
          </Card>

          <Card className="p-5 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-purple-50 dark:bg-purple-950/20 text-purple-650 dark:text-purple-400 rounded-2xl border border-purple-100 dark:border-purple-900/20">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Avg. Accuracy</span>
              <span className="text-xl font-black text-gray-900 dark:text-white mt-0.5 block">
                {avgAccuracy}%
              </span>
            </div>
          </Card>
        </div>
      )}

      {/* ── Filters & Category Panel ─────────────────────────────────────────── */}
      <Card className="p-4 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3 justify-between">
          
          {/* Time range tabs */}
          <div className="flex flex-wrap items-center gap-1.5 bg-gray-50 dark:bg-gray-950 p-1 rounded-2xl border border-gray-150 dark:border-gray-900/40">
            {[
              { key: 'alltime', label: 'All-Time' },
              { key: 'daily', label: 'Daily' },
              { key: 'weekly', label: 'Weekly' },
              { key: 'monthly', label: 'Monthly' }
            ].map(range => (
              <button
                key={range.key}
                onClick={() => setActiveRange(range.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                  activeRange === range.key
                    ? 'bg-white dark:bg-gray-900 text-indigo-750 dark:text-white shadow-sm border border-gray-100 dark:border-gray-800'
                    : 'text-gray-500 dark:text-gray-450 hover:text-gray-850 dark:hover:text-gray-250'
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>

          {/* Subject Dropdown & Search Grid */}
          <div className="flex flex-col sm:flex-row gap-3">
            
            {/* Subject Selector */}
            <div className="w-full sm:w-48 relative">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full pl-3 pr-8 py-2 bg-gray-50 dark:bg-gray-950 border border-gray-250 dark:border-gray-900/40 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-650 transition cursor-pointer appearance-none"
              >
                <option value="all">Overall Standings</option>
                {subjects.map(s => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
              <div className="absolute right-3 top-2.5 pointer-events-none text-gray-400">
                <BookOpen className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Live Search Bar */}
            <div className="w-full sm:w-60 relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by student name or rank..."
                className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-950 border border-gray-250 dark:border-gray-900/40 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-650 transition"
              />
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-400" />
            </div>

          </div>

        </div>
      </Card>

      {/* ── Rankings Table ───────────────────────────────────────────────────── */}
      <Card className="overflow-hidden bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-sm">
        <div className="overflow-x-auto custom-scrollbar">
          <div className="min-w-[720px]">
            {/* Table Head */}
            <div className="px-6 py-4 bg-gray-50 dark:bg-gray-950 border-b border-gray-150 dark:border-gray-900/40 grid grid-cols-12 gap-2 text-xxs font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
              <span className="col-span-1 text-center">Rank</span>
              <span className="col-span-4">Student</span>
              <span className="col-span-2 text-center">Subject</span>
              <span className="col-span-1.5 text-right">Score</span>
              <span className="col-span-1.5 text-right">Accuracy</span>
              <span className="col-span-2 text-right">Time Elapsed</span>
            </div>

            {/* Table Body */}
            <AnimatePresence mode="wait">
          {processedList.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-20 flex flex-col items-center justify-center text-center px-4 space-y-4"
            >
              <div className="p-4 bg-gray-50 dark:bg-gray-950 text-gray-400 rounded-full border border-gray-150/40">
                <Info className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {searchTerm ? 'No Matching Results' : 'No Rankings Available'}
                </h3>
                <p className="text-xs text-gray-400 dark:text-gray-500 max-w-xs leading-relaxed">
                  {searchTerm 
                    ? 'Refine your search spelling or switch filtering parameters.' 
                    : 'Complete assessments to appear on the leaderboard.'
                  }
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="divide-y divide-gray-100 dark:divide-gray-800/40"
            >
              {processedList.map((entry, idx) => {
                const isCurrentUser = currentUser?.uid === entry.uid;
                const isTop3 = entry.originalRank <= 3;
                
                return (
                  <motion.div
                    key={entry.id || entry.uid}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.02 }}
                    className={`px-6 py-4 grid grid-cols-12 gap-2 items-center text-sm font-semibold transition-colors duration-150 ${
                      isCurrentUser 
                        ? 'bg-indigo-50/45 dark:bg-indigo-950/15 border-l-2 border-indigo-650' 
                        : 'hover:bg-gray-50/45 dark:hover:bg-gray-850/15'
                    }`}
                  >
                    
                    {/* Rank Badge */}
                    <div className="col-span-1 flex justify-center min-w-0">
                      <RankBadge index={entry.originalRank - 1} />
                    </div>

                    {/* Student Identity (Privacy Safe Masking) */}
                    <div className="col-span-4 flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                        isCurrentUser 
                          ? 'bg-indigo-600 text-white' 
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                      }`}>
                        {entry.studentName?.charAt(0) || 'S'}
                      </div>
                      
                      <div className="min-w-0">
                        <span className={`block font-bold truncate ${
                          isCurrentUser ? 'text-indigo-900 dark:text-indigo-350' : 'text-gray-900 dark:text-gray-100'
                        }`}>
                          {maskName(entry.studentName)}
                        </span>
                        
                        {isCurrentUser && (
                          <span className="inline-block text-[9px] font-black uppercase tracking-wider text-indigo-750 dark:text-indigo-400 mt-0.5">
                            Active Session Account
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Subject category */}
                    <div className="col-span-2 text-center min-w-0">
                      <span className="inline-block px-2.5 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-xxs font-bold uppercase rounded border border-gray-200/50 truncate max-w-full">
                        {entry.subject}
                      </span>
                    </div>

                    {/* Score */}
                    <div className="col-span-1.5 text-right font-black text-gray-900 dark:text-white">
                      {entry.score}
                      <span className="text-[9px] font-bold text-gray-400 ml-0.5">pts</span>
                    </div>

                    {/* Accuracy */}
                    <div className="col-span-1.5 text-right">
                      <span className={`font-black ${
                        entry.accuracy >= 90 ? 'text-green-600 dark:text-green-400' :
                        entry.accuracy >= 70 ? 'text-indigo-650 dark:text-indigo-400' :
                        'text-gray-500'
                      }`}>
                        {entry.accuracy}%
                      </span>
                    </div>

                    {/* Time taken */}
                    <div className="col-span-2 text-right text-gray-500 font-semibold flex items-center justify-end gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      {Math.floor(entry.timeTaken / 60)}m {entry.timeTaken % 60}s
                    </div>

                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>

        {/* Footer */}
        {processedList.length > 0 && (
          <div className="px-6 py-4 bg-gray-50/50 dark:bg-gray-800/10 border-t border-gray-100 dark:border-gray-800/60 flex flex-col sm:flex-row justify-between items-center gap-3">
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" /> Deterministic ties resolved by score &gt; accuracy &gt; speed &gt; latest date.
            </span>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500">
              Computed for {processedList.length} unique learners
            </span>
          </div>
        )}

      </Card>
      
    </div>
  );
};

export default Leaderboard;
