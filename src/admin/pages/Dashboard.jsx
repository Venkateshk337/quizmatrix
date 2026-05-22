import React, { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { getAllSubjects } from '../services/subjectService';
import { getAllChallenges } from '../services/challengeService';
import { maintenanceService } from '../services/maintenanceService';
import Card from '../../components/shared/Card';
import Skeleton from '../../components/shared/Skeleton';
import Button from '../../components/shared/Button';
import Loader from '../components/Loader';
import { 
  BookOpen, 
  HelpCircle, 
  FileSpreadsheet, 
  DollarSign, 
  TrendingUp, 
  Users,
  ChevronRight,
  ShieldCheck,
  Zap,
  Layers
} from 'lucide-react';

const Dashboard = () => {
  const { isDark } = useTheme();
  const toast = useToast();
  const [stats, setStats] = useState({
    totalQuestions: 0,
    totalTests: 0,
    totalStudents: 0,
    activeSubscriptions: 0,
    totalRevenue: 0,
    activeChallenges: 0
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);

        const summary = await maintenanceService.getAnalyticsSummary();

        let activeChallengeCount = 0;
        try {
          const challenges = await getAllChallenges();
          activeChallengeCount = challenges.filter((c) => c.active).length;
        } catch (challengeErr) {
          console.warn('Challenges unavailable for dashboard stats:', challengeErr);
        }

        if (summary.success) {
          const s = summary.data;
          setStats({
            totalQuestions: s.totalQuestions || 0,
            totalTests: s.totalTests || 0,
            totalStudents: s.totalStudents || 0,
            activeSubscriptions: s.activeSubscriptions || 0,
            totalRevenue: s.totalRevenue || 0,
            activeChallenges: activeChallengeCount,
          });
        } else {
          toast.error('Unable to fetch platform statistics.');
        }

      } catch (error) {
        console.error('Error fetching admin statistics:', error);
        toast.error('Unable to load dashboard data. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (loading) {
    return (
      <Loader
        text="Loading admin dashboard"
        hint="Aggregating platform statistics from the database."
        steps={['Fetching user counts…', 'Calculating revenue…', 'Loading activity data…']}
      />
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-gray-900 via-indigo-950 to-purple-950 p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-44 h-44 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xxs font-extrabold bg-white/10 uppercase tracking-widest text-indigo-250 backdrop-blur-md">
            <ShieldCheck className="w-3.5 h-3.5" /> Security Verified Administrator
          </span>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight mt-1">Platform Operations Control</h2>
          <p className="text-gray-300 font-semibold max-w-xl text-xs sm:text-sm leading-relaxed">
            Oversee user management, subscription revenue flow, mock assessments, question databases, and system performance metrics.
          </p>
        </div>
      </div>

      {/* Simplified Operational Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* Total Users / Students */}
        <Card className="p-6 border border-gray-250 dark:border-gray-900/40 premium-shadow flex items-start justify-between">
          <div className="space-y-4">
            <div>
              <span className="text-xxs font-extrabold text-gray-450 uppercase tracking-widest">Platform Users</span>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                {stats.totalStudents} <span className="text-xs font-bold text-gray-450">Active Students</span>
              </h3>
            </div>
            <p className="text-xxs text-gray-500 dark:text-gray-400 font-medium">
              Registered learner profiles registered on ApexPrep.
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100/35 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-indigo-650" />
          </div>
        </Card>

        {/* Revenue */}
        <Card className="p-6 border border-gray-250 dark:border-gray-900/40 premium-shadow flex items-start justify-between">
          <div className="space-y-4">
            <div>
              <span className="text-xxs font-extrabold text-gray-455 uppercase tracking-widest">Total Income</span>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                ₹{stats.totalRevenue.toLocaleString()}
              </h3>
            </div>
            <p className="text-xxs text-gray-500 dark:text-gray-400 font-medium">
              Accumulated earnings securely processed through subscription checkouts.
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100/35 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 text-emerald-650" />
          </div>
        </Card>

        {/* Active Subscriptions */}
        <Card className="p-6 border border-gray-250 dark:border-gray-900/40 premium-shadow flex items-start justify-between">
          <div className="space-y-4">
            <div>
              <span className="text-xxs font-extrabold text-gray-455 uppercase tracking-widest">Active memberships</span>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                {stats.activeSubscriptions} <span className="text-xs font-bold text-gray-455">Subscribers</span>
              </h3>
            </div>
            <p className="text-xxs text-gray-500 dark:text-gray-400 font-medium">
              Learners with full premium access privileges to tests and challenges.
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100/35 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 text-purple-650" />
          </div>
        </Card>

        {/* Test statistics */}
        <Card className="p-6 border border-gray-250 dark:border-gray-900/40 premium-shadow flex items-start justify-between">
          <div className="space-y-4">
            <div>
              <span className="text-xxs font-extrabold text-gray-455 uppercase tracking-widest">Mock Assessments</span>
              <h3 className="text-xl font-black text-gray-900 dark:text-white mt-1">
                {stats.totalTests} Tests / {stats.totalQuestions} MCQs
              </h3>
            </div>
            <p className="text-xxs text-gray-500 dark:text-gray-400 font-medium">
              Comprehensive structured questions currently loaded in the database.
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100/35 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5 text-blue-650" />
          </div>
        </Card>

        {/* Platform Challenge Analytics */}
        <Card className="p-6 border border-gray-250 dark:border-gray-900/40 premium-shadow flex items-start justify-between">
          <div className="space-y-4">
            <div>
              <span className="text-xxs font-extrabold text-gray-455 uppercase tracking-widest">Active Challenges</span>
              <h3 className="text-xl font-black text-gray-900 dark:text-white mt-1">
                {stats.activeChallenges} Challenges
              </h3>
            </div>
            <p className="text-xxs text-gray-500 dark:text-gray-400 font-medium">
              Time-bound student points contests currently live.
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100/35 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-amber-505" />
          </div>
        </Card>
      </div>

      {/* Quick Action Matrix links (Simplified and reduced noise) */}
      <div className="space-y-4">
        <h3 className="text-lg font-black text-gray-900 dark:text-white tracking-tight">System Navigation Matrix</h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Subject Syllabus', desc: 'Manage curriculum subjects', path: '/admin/subjects', color: 'bg-indigo-50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 border-indigo-100/40 dark:border-indigo-900/30' },
            { label: 'Add Question', desc: 'Populate MCQ test questions', path: '/admin/add-question', color: 'bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 border-green-100/40 dark:border-green-900/30' },
            { label: 'Challenge Board', desc: 'Create Point systems', path: '/admin/daily-challenges', color: 'bg-amber-50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 border-amber-100/40 dark:border-amber-900/30' },
            { label: 'Pricing Tiers', desc: 'Configure subscription packages', path: '/admin/pricing', color: 'bg-purple-50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400 border-purple-100/40 dark:border-purple-900/30' }
          ].map((action, i) => (
            <Link key={i} to={action.path} className="block group">
              <Card hover className={`p-4 h-full border flex justify-between items-start gap-4 ${action.color} premium-shadow`}>
                <div className="space-y-1">
                  <h4 className="font-extrabold text-xs leading-snug group-hover:underline">{action.label}</h4>
                  <p className="text-[10px] font-semibold opacity-70 leading-normal">{action.desc}</p>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Card>
            </Link>
          ))}
        </div>
      </div>

    </div>
  );
};

export default Dashboard;
