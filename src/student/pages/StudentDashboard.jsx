import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getActiveSubjects } from '../../admin/services/subjectService';
import { updateStreak, getUserSubscription } from '../services/studentService';
import { db } from '../../firebase/config';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { motion } from 'framer-motion';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import Skeleton from '../../components/shared/Skeleton';
import { 
  Flame, 
  Award, 
  BookOpen, 
  TrendingUp, 
  CheckCircle2, 
  ArrowRight,
  Sparkles,
  Lock,
  PlayCircle,
  Clock,
  ShieldCheck,
  Trophy,
  History
} from 'lucide-react';

const StudentDashboard = () => {
  const { currentUser, userData } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState(null);
  const [recentResult, setRecentResult] = useState(null);
  const [leaderboardPreview, setLeaderboardPreview] = useState([]);
  const [localUserData, setLocalUserData] = useState(userData);

  useEffect(() => {
    const initDashboard = async () => {
      try {
        setLoading(true);
        if (currentUser) {
          // 1. Update active streak
          await updateStreak(currentUser.uid);
          
          // 2. Fetch Subscription Data
          const sub = await getUserSubscription(currentUser.uid);
          setSubscription(sub);

          // 3. Fetch Recent Score / Result
          const resultsQuery = query(
            collection(db, 'results'),
            where('userId', '==', currentUser.uid),
            orderBy('submittedAt', 'desc'),
            limit(1)
          );
          const resultsSnap = await getDocs(resultsQuery);
          if (!resultsSnap.empty) {
            const resultDoc = resultsSnap.docs[0];
            setRecentResult({ id: resultDoc.id, ...resultDoc.data() });
          }

          // 4. Fetch Leaderboard Preview (Top 3 Users) - Subscribed only
          const isSubscribed = currentUser?.email === 'peddu2004@gmail.com' || sub?.status === 'active';
          if (isSubscribed) {
            const leaderboardQuery = query(
              collection(db, 'leaderboard'),
              orderBy('score', 'desc'),
              orderBy('accuracy', 'desc'),
              limit(3)
            );
            const leaderboardSnap = await getDocs(leaderboardQuery);
            const lbData = leaderboardSnap.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
            }));
            setLeaderboardPreview(lbData);
          } else {
            setLeaderboardPreview([]);
          }
        }
        
        // 5. Fetch Active subjects
        const activeSubjects = await getActiveSubjects();
        setSubjects(activeSubjects);

      } catch (err) {
        console.error('Error initializing student dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    
    initDashboard();
  }, [currentUser]);

  useEffect(() => {
    if (userData) {
      setLocalUserData(userData);
    }
  }, [userData]);

  const isSubscribed = (subject) => {
    if (currentUser?.email === 'peddu2004@gmail.com') return true;
    if (subscription?.status === 'active') return true;
    
    // Lock everything if free trial has been exceeded
    const trialCount = localUserData?.trialTestsTaken || 0;
    if (trialCount >= 3) return false;
    
    return subject?.isFree === true;
  };

  const getSubscriptionStatus = () => {
    if (currentUser?.email === 'peddu2004@gmail.com') {
      return { 
        type: 'active', 
        label: 'Premium Active (Developer)', 
        desc: 'You have unlimited developer testing access. All premium paths are fully unlocked.',
        icon: <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
        bgColor: 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-250 dark:border-emerald-900/30 text-emerald-800 dark:text-emerald-300'
      };
    }
    
    if (subscription) {
      const now = new Date();
      const expiry = new Date(subscription.expiryDate);
      const timeDiff = expiry.getTime() - now.getTime();
      const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
      
      if (subscription.status === 'active' && daysDiff > 0) {
        if (daysDiff <= 7) {
          return { 
            type: 'warning', 
            label: `Premium expiring in ${daysDiff} day${daysDiff > 1 ? 's' : ''}`, 
            desc: `Your premium access will expire on ${expiry.toLocaleDateString()}. Please renew soon to prevent interruptions.`,
            icon: <Sparkles className="w-5 h-5 text-amber-500 fill-current animate-pulse" />,
            bgColor: 'bg-amber-50 dark:bg-amber-950/20 border-amber-250 dark:border-amber-900/30 text-amber-800 dark:text-amber-300'
          };
        }
        return { 
          type: 'active', 
          label: 'Premium Active', 
          desc: `You have unlimited access to all structured tests until ${expiry.toLocaleDateString()}.`,
          icon: <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />,
          bgColor: 'bg-indigo-50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/30 text-indigo-850 dark:text-indigo-300'
        };
      } else {
        return { 
          type: 'expired', 
          label: 'Subscription Expired', 
          desc: 'Your premium subscription has expired. Upgrade your membership now to unlock full access.',
          icon: <Lock className="w-5 h-5 text-rose-600 dark:text-rose-400" />,
          bgColor: 'bg-rose-50 dark:bg-rose-950/20 border-rose-250 dark:border-rose-900/30 text-rose-800 dark:text-rose-300'
        };
      }
    }
    
    // Free tier - count trial attempts
    const trialCount = localUserData?.trialTestsTaken || 0;
    if (trialCount < 3) {
      const remaining = 3 - trialCount;
      return { 
        type: 'trial', 
        label: `Trial Mode (${remaining} free test${remaining > 1 ? 's' : ''} left)`, 
        desc: `You are currently in Free Trial mode. You have used ${trialCount} out of 3 free mock tests.`,
        icon: <Clock className="w-5 h-5 text-purple-600 dark:text-purple-400" />,
        bgColor: 'bg-purple-50 dark:bg-purple-950/20 border-purple-250 dark:border-purple-900/30 text-purple-800 dark:text-purple-300'
      };
    } else {
      return { 
        type: 'trial_completed', 
        label: 'Free Trial Completed', 
        desc: 'Free access completed. Please upgrade to a premium plan to continue attempting tests.',
        icon: <Lock className="w-5 h-5 text-red-600 dark:text-red-400" />,
        bgColor: 'bg-red-50 dark:bg-red-950/20 border-red-250 dark:border-red-900/30 text-red-800 dark:text-red-300'
      };
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto py-8">
        <div className="flex flex-col items-center justify-center min-h-[40vh] space-y-4">
          <div className="w-12 h-12 border-4 border-indigo-650 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Preparing your dashboard...</p>
        </div>
      </div>
    );
  }

  const banner = getSubscriptionStatus();

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Dynamic Subscription & Trial Status Banner */}
      <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${banner.bgColor} transition-all duration-200 shadow-sm`}>
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="p-2.5 bg-white/70 dark:bg-black/20 rounded-xl shrink-0 border border-current/10">
            {banner.icon}
          </div>
          <div>
            <h4 className="text-sm font-extrabold tracking-tight">{banner.label}</h4>
            <p className="text-xs opacity-90 mt-0.5 font-semibold leading-relaxed">{banner.desc}</p>
          </div>
        </div>
        
        {/* Quick Action Button */}
        {(banner.type === 'trial' || banner.type === 'trial_completed' || banner.type === 'expired' || banner.type === 'warning') && (
          <button
            onClick={() => navigate('/student/pricing')}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 dark:hover:bg-indigo-600 text-xs font-black rounded-xl shadow-md transition-all shrink-0 uppercase tracking-wider self-start sm:self-auto"
          >
            Upgrade Plan
          </button>
        )}
      </div>

      {/* Top Section: Welcome Header & Subscription details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        
        {/* Welcome Block */}
        <div className="lg:col-span-2 relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-650 via-purple-650 to-pink-650 p-6 sm:p-8 text-white shadow-xl flex flex-col justify-between">
          <div className="absolute top-0 right-0 -mt-6 -mr-6 w-44 h-44 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 right-1/4 -mb-10 w-28 h-28 bg-purple-400/20 rounded-full blur-2xl pointer-events-none" />

          <div className="space-y-2 relative z-10">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xxs font-bold bg-white/20 text-white backdrop-blur-md">
              <Sparkles className="w-3 h-3 fill-current" /> Continuous Learning
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-1">
              Welcome back, {localUserData?.name?.split(' ')[0] || 'Student'}! 👋
            </h1>
            <p className="text-indigo-100 text-xs sm:text-sm font-medium max-w-md">
              Keep practicing to maintain your daily study routine. You have maintained a {localUserData?.streakCount || 0}-day active streak!
            </p>
          </div>
          
          <div className="mt-6 flex flex-wrap gap-3 relative z-10">
            <Link to="/student/challenge">
              <Button variant="secondary" size="md" className="bg-white hover:bg-gray-100 text-indigo-700 font-bold border-none shadow-md">
                Today's Challenge
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Active Subscription Widget */}
        <Card className="p-6 border border-gray-200 dark:border-gray-900/40 flex flex-col justify-between premium-shadow relative overflow-hidden">
          {subscription?.status === 'active' && (
            <div className="absolute top-0 right-0 w-20 h-20 bg-green-500/10 rounded-full blur-xl pointer-events-none" />
          )}
          
          <div className="space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xxs font-extrabold text-gray-400 uppercase tracking-widest">MEMBERSHIP</span>
                <h3 className="text-lg font-black text-gray-800 dark:text-white mt-0.5">
                  {subscription?.status === 'active' ? subscription.planName : 'Free Account'}
                </h3>
              </div>
              
              {subscription?.status === 'active' ? (
                <span className="px-2.5 py-0.5 bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 border border-green-150 dark:border-green-900/30 text-xxs font-bold rounded-full">
                  ACTIVE
                </span>
              ) : (
                <span className="px-2.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-500 border border-gray-250 dark:border-gray-700 text-xxs font-bold rounded-full">
                  FREE TIER
                </span>
              )}
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold leading-relaxed">
              {subscription?.status === 'active' 
                ? `You have premium unlimited access. Your plan automatically renews on ${new Date(subscription.expiryDate).toLocaleDateString()}.`
                : 'Upgrade your membership plan to unlock full access to all structured mock tests and assessments.'
              }
            </p>
          </div>

          <div className="mt-6">
            {subscription?.status === 'active' ? (
              <Button 
                variant="outline" 
                fullWidth 
                onClick={() => navigate('/student/subscription')}
              >
                Manage Subscription
              </Button>
            ) : (
              <Button 
                variant="primary" 
                fullWidth
                onClick={() => navigate('/student/pricing')}
                icon={<Sparkles className="w-4 h-4 text-amber-350 fill-current" />}
              >
                Go Premium
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Stats Block / Performance Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Active Streak', value: `${localUserData?.streakCount || 0} Days`, color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/25 border-orange-100 dark:border-orange-950/30', icon: <Flame className="w-5 h-5 fill-current" /> },
          { label: 'Total Score', value: `${localUserData?.totalScore || 0} pts`, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/25 border-indigo-100 dark:border-indigo-950/30', icon: <TrendingUp className="w-5 h-5" /> },
          { label: 'Tests Attempted', value: `${localUserData?.testsAttempted || 0} Complete`, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/25 border-emerald-100 dark:border-emerald-950/30', icon: <BookOpen className="w-5 h-5" /> },
          { label: 'Reward Points', value: `${localUserData?.rewardPoints || 0} Points`, color: 'text-pink-600 bg-pink-50 dark:bg-pink-950/25 border-pink-100 dark:border-pink-950/30', icon: <Award className="w-5 h-5" /> }
        ].map((item, idx) => (
          <Card key={idx} className="p-4 sm:p-5 flex items-center space-x-3.5 border border-gray-150 dark:border-gray-900/40 premium-shadow">
            <div className={`w-10 sm:w-11 h-10 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border ${item.color.split(' ')[1]} ${item.color.split(' ')[2]} ${item.color.split(' ')[0]}`}>
              {item.icon}
            </div>
            <div>
              <p className="text-xxs text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider">{item.label}</p>
              <p className="text-base sm:text-lg font-black text-gray-900 dark:text-white mt-0.5">{item.value}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Main Content Grid: Subjects & Preview Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Side: Structured Subjects & Tests */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">Structured Subjects</h2>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500">{subjects.length} active subject pathways</span>
          </div>

          {subjects.length === 0 ? (
            <Card className="p-8 text-center border-dashed border-2 border-gray-250 dark:border-gray-800">
              <p className="text-xs font-bold text-gray-450 dark:text-gray-400">No subject courses are available on the platform currently.</p>
              <p className="text-[10px] text-gray-400 mt-1">Please check back in a few hours.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {subjects.map((sub) => {
                const unlocked = isSubscribed(sub);
                return (
                  <Card key={sub.id} className="flex flex-col justify-between border border-gray-200/80 dark:border-gray-900/40 hover:border-indigo-300 dark:hover:border-indigo-900/30 overflow-hidden relative group transition-all duration-200 premium-shadow">
                    {unlocked && (
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500" />
                    )}

                    <div className="p-5 space-y-4">
                      <div className="flex justify-between items-start">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-lg border border-indigo-100/30 dark:border-indigo-950/20 flex items-center justify-center">
                          {sub.icon || '📚'}
                        </div>
                        
                        {unlocked ? (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 border border-green-150 dark:border-green-900/30 text-xxs font-bold rounded-full uppercase">
                            <CheckCircle2 className="w-3 h-3" /> Unlocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-50 dark:bg-gray-800 text-gray-550 border border-gray-200 dark:border-gray-700 text-xxs font-bold rounded-full uppercase">
                            <Lock className="w-3 h-3" /> Premium
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="font-extrabold text-gray-900 dark:text-white text-base leading-snug">{sub.name}</h3>
                        <p className="text-gray-450 dark:text-gray-400 text-xs mt-1.5 font-medium line-clamp-2 leading-relaxed">
                          {sub.description}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 bg-gray-50/50 dark:bg-gray-900/20 border-t border-gray-150 dark:border-gray-900/40 flex items-center justify-between">
                      {!unlocked ? (
                        <div className="text-sm font-black text-gray-800 dark:text-white">
                          ₹{sub.monthlyPrice} <span className="text-[10px] text-gray-400">/ mo</span>
                        </div>
                      ) : (
                        <div className="text-xs font-bold text-indigo-650 dark:text-indigo-400">Active Syllabus</div>
                      )}
                      
                      <button
                        onClick={() => navigate(`/student/subject/${sub.id}/tests`)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 ${
                          unlocked 
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-200/20 dark:shadow-none'
                            : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-850 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {unlocked ? 'Launch Tests' : 'Practice Sample'}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Performance Summary & Leaderboard Preview */}
        <div className="space-y-6">
          
          {/* Recent Test Score Block */}
          <div>
            <h2 className="text-lg font-black text-gray-900 dark:text-white tracking-tight mb-3 flex items-center gap-1.5">
              <History className="w-4.5 h-4.5 text-indigo-650" /> Recent Assessment
            </h2>
            
            {recentResult ? (
              <Card className="p-5 border border-gray-200/80 dark:border-gray-900/40 premium-shadow">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-extrabold text-sm text-gray-800 dark:text-white leading-snug truncate max-w-[160px]">
                      Test #{recentResult.testId?.substring(0,6) || 'Mock Assessment'}
                    </h3>
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 font-semibold">
                      Submitted {new Date(recentResult.submittedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                      {recentResult.score} / {recentResult.totalMarks}
                    </span>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Score</p>
                  </div>
                </div>

                <div className="h-px bg-gray-100 dark:bg-gray-800 my-4" />

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
                    <span className="text-[9px] font-bold text-gray-400 uppercase">Accuracy</span>
                    <p className="text-xs font-extrabold text-gray-800 dark:text-white mt-0.5">{Math.round(recentResult.accuracy || 0)}%</p>
                  </div>
                  <div className="p-2 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
                    <span className="text-[9px] font-bold text-gray-400 uppercase">Correct</span>
                    <p className="text-xs font-extrabold text-green-600 dark:text-green-500 mt-0.5">{recentResult.correctAnswers || 0}</p>
                  </div>
                  <div className="p-2 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
                    <span className="text-[9px] font-bold text-gray-400 uppercase">Duration</span>
                    <p className="text-xs font-extrabold text-gray-800 dark:text-white mt-0.5">{Math.round((recentResult.timeTaken || 0) / 60)} min</p>
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    onClick={() => navigate(`/student/result/${recentResult.id}`)}
                    className="text-xs font-bold text-indigo-650 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1"
                  >
                    View Breakdown
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Card>
            ) : (
              <Card className="p-6 text-center border border-dashed border-gray-250 dark:border-gray-850 bg-gray-50/20 dark:bg-gray-900/10">
                <p className="text-xs text-gray-450 dark:text-gray-400 font-bold leading-snug">No mock tests attempted yet.</p>
                <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">Launch a syllabus course test above to assess your starting score.</p>
              </Card>
            )}
          </div>

          {/* Leaderboard Rankings Preview */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-1.5">
                <Trophy className="w-4.5 h-4.5 text-amber-500" /> Leaderboard Rankings
              </h2>
              <Link to="/student/leaderboard" className="text-xxs font-bold text-indigo-650 hover:text-indigo-800 dark:text-indigo-400">
                View All
              </Link>
            </div>

            <Card className="p-4 border border-gray-200/80 dark:border-gray-900/40 premium-shadow">
              {!(currentUser?.email === 'peddu2004@gmail.com' || subscription?.status === 'active') ? (
                <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-full border border-indigo-100/40 dark:border-indigo-900/20">
                    <Lock className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-gray-900 dark:text-white">Standings Locked</h3>
                    <p className="text-[10px] text-gray-400 dark:text-gray-400 max-w-[200px] leading-relaxed mt-1">
                      Leaderboard access is a premium feature. Subscribe to compare scores and track rank!
                    </p>
                  </div>
                  <Link to="/student/pricing">
                    <Button variant="gradient" size="xs">
                      Unlock Now
                    </Button>
                  </Link>
                </div>
              ) : leaderboardPreview.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-xs text-gray-450 dark:text-gray-400 font-bold">No ranking records present yet.</p>
                  <p className="text-[10px] text-gray-400 mt-1">Take structured assessments to lock in your score ranking.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {leaderboardPreview.map((user, idx) => {
                    const badgeColors = [
                      'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200/50',
                      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-400 border-slate-200/50',
                      'bg-amber-60 bg-amber-50 dark:bg-orange-950/20 text-amber-800 dark:text-orange-400 border-orange-200/50'
                    ];

                    return (
                      <div 
                        key={user.id} 
                        className="flex items-center justify-between p-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-850/50 border border-transparent hover:border-gray-150 dark:hover:border-gray-800 transition-all duration-150"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className={`w-6 h-6 rounded-lg border font-black text-xs flex items-center justify-center shrink-0 ${badgeColors[idx] || 'bg-gray-50 dark:bg-gray-800'}`}>
                            {idx + 1}
                          </div>
                          
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-gray-900 dark:text-white truncate">
                              {user.studentName || 'Student'}
                            </h4>
                            <p className="text-[9px] font-semibold text-gray-400 uppercase tracking-wide truncate mt-0.5">
                              {user.subject}
                            </p>
                          </div>
                        </div>
                        
                        <div className="text-right shrink-0">
                          <p className="text-xs font-black text-gray-800 dark:text-white">{user.score} pts</p>
                          <p className="text-[9px] font-semibold text-gray-400">{Math.round(user.accuracy || 0)}% accuracy</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

        </div>

      </div>

    </div>
  );
};

export default StudentDashboard;
