import {
    Award,
    BookOpen,
    Flame,
    Sparkles,
    TrendingUp,
    PlayCircle,
    Target,
    Zap,
    TrendingDown,
    Crown,
    AlertTriangle,
    ArrowRight
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getActiveSubjects } from '../../admin/services/subjectService';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import PageLoader from '../../components/shared/PageLoader';
import UnlockSubjectModal from '../../components/shared/UnlockSubjectModal';
import { useAuth } from '../../context/AuthContext';
import { hasSubjectAccess, isAdmin } from '../../utils/authHelpers';
import { invalidateProfileOnLogin } from '../../services/accessService';
import { getFullAccessPrice } from '../../services/pricingConfigService';
import { getUserAnalytics } from '../../services/userAnalyticsService';
import { getUserSubscriptions, updateStreak } from '../services/studentService';

const StudentDashboard = () => {
  const { currentUser, userData, reloadUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subscriptions, setSubscriptions] = useState([]);
  const [localUserData, setLocalUserData] = useState(userData);
  const [demoSubjects, setDemoSubjects] = useState(new Set());
  const [dashboardError, setDashboardError] = useState(null);
  const [nextRankScore, setNextRankScore] = useState(null);

  const [selectedUnlockSubject, setSelectedUnlockSubject] = useState(null);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [unlockMode, setUnlockMode] = useState('single');
  const [fullAccessMonthlyPrice, setFullAccessMonthlyPrice] = useState(10);

  const initDashboard = async () => {
    try {
      setLoading(true);
      setDashboardError(null);

      const activeSubjects = await getActiveSubjects();
      setSubjects(activeSubjects);

      if (!currentUser) {
        setSubscriptions([]);
        return;
      }

      const analytics = await getUserAnalytics(currentUser.uid);
      await updateStreak(currentUser.uid, analytics);

      const subs = await getUserSubscriptions(currentUser.uid, userData);
      setSubscriptions(subs);

      const totalScore = userData?.totalScore ?? analytics?.totalScore ?? 0;
      setNextRankScore(analytics?.nextRankTarget || totalScore + 50);
    } catch (err) {
      console.error('Error initializing student dashboard:', err);
      setDashboardError(err.message || 'Unable to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    initDashboard();
  }, [currentUser]);

  useEffect(() => {
    getFullAccessPrice('monthly', true).then((price) => setFullAccessMonthlyPrice(price || 10));
  }, []);

  useEffect(() => {
    const demoTaken = { ...(userData?.demoTaken || {}) };
    Object.keys(userData?.demoUsed || {}).forEach((id) => { if (!demoTaken[id]) demoTaken[id] = true; });
    const setIds = new Set(Object.keys(demoTaken).filter((subjectId) => demoTaken[subjectId] === true));
    setDemoSubjects(setIds);
  }, [userData]);

  useEffect(() => {
    if (userData) {
      setLocalUserData(userData);
    }
  }, [userData]);

  useEffect(() => {
    document.title = "Student Dashboard - Practice assessments and mock tests";
  }, []);

  useEffect(() => {
    if (!loading && subjects.length > 0) {
      const params = new URLSearchParams(location.search);
      const unlockId = params.get('unlock');
      if (unlockId) {
        const foundSubject = subjects.find(s => s.id === unlockId);
        if (foundSubject) {
          setSelectedUnlockSubject(foundSubject);
          setIsUnlockModalOpen(true);
          navigate(location.pathname, { replace: true });
        }
      }
    }
  }, [location.search, subjects, loading, navigate]);

  const hasActiveSubjectAccess = (subjectItem) => {
    return hasSubjectAccess(localUserData || userData, subscriptions, subjectItem?.id, subjectItem?.isFree);
  };

  const isSubjectExpired = (subject) => {
    if (!subject) return false;
    if (hasActiveSubjectAccess(subject)) return false;
    return subscriptions.some(
      (sub) =>
        (sub.subjectId === subject.id || sub.subjectId === 'all') &&
        sub.expiryDate &&
        new Date(sub.expiryDate) < new Date()
    );
  };
  
  const getNearestExpiry = () => {
    if (subscriptions.length === 0) return null;
    const expiries = subscriptions.map(s => new Date(s.expiryDate).getTime());
    const minExpiry = Math.min(...expiries);
    return new Date(minExpiry);
  };
  
  const nearestExpiry = getNearestExpiry();
  const daysToExpiry = nearestExpiry ? Math.ceil((nearestExpiry - new Date()) / (1000 * 60 * 60 * 24)) : null;

  const isPaidUser = isAdmin(localUserData || userData) || subscriptions.length > 0;

  if (loading) {
    return (
      <PageLoader
        compact
        label="Loading your dashboard"
        hint="Fetching subjects, subscriptions, and your latest progress."
        steps={[
          'Loading available subjects…',
          'Checking your subscriptions…',
          'Updating your streak…',
          'Almost ready…',
        ]}
      />
    );
  }

  const { currentTest, recommendationCache } = localUserData || {};

  return (
    <div className="space-y-6 animate-in fade-in duration-300 w-full min-w-0 overflow-x-hidden">
      
      {/* Demo vs Paid Welcome Section */}
      {!isPaidUser ? (
        <div className="grid gap-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-gray-900 to-indigo-900 p-5 sm:p-8 lg:p-10 text-white shadow-xl flex flex-col sm:flex-row justify-between items-center">
            <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="space-y-3 relative z-10 text-center sm:text-left">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-white backdrop-blur-md">
                <Crown className="w-3.5 h-3.5 fill-current text-yellow-400" /> Free Trial
              </span>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight mt-2">
                Welcome, {localUserData?.name?.split(' ')[0] || 'Student'}!
              </h1>
              <p className="text-indigo-200 text-sm font-medium max-w-md mt-1">
                Try a free demo and explore the platform's basic analytics and sample subjects.
              </p>
            </div>
            
            <div className="relative z-10 mt-6 sm:mt-0 flex flex-col items-center sm:items-end gap-3">
              {demoSubjects.size > 0 ? (
                <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl text-center">
                  <p className="font-bold text-lg">Demo Completed</p>
                  <p className="text-xs text-indigo-200 mt-1">You scored {localUserData?.lastScore || 0}% on your trial.</p>
                  <Button
                    variant="light"
                    onClick={() => {
                      setUnlockMode('all');
                      setSelectedUnlockSubject(null);
                      setIsUnlockModalOpen(true);
                    }}
                    className="mt-3 font-black px-6"
                  >
                    Unlock Full Access — ₹{fullAccessMonthlyPrice}/mo
                  </Button>
                </div>
              ) : (
                <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl text-center">
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-200">Available Features</p>
                  <ul className="text-sm font-semibold mt-2 space-y-1 text-left">
                    <li>✔ Demo tests</li>
                    <li>✔ Subject preview</li>
                    <li>✔ Basic analytics</li>
                  </ul>
                  <Button
                    variant="gold"
                    onClick={() => {
                      setUnlockMode('all');
                      setSelectedUnlockSubject(null);
                      setIsUnlockModalOpen(true);
                    }}
                    className="mt-4 font-black px-6"
                  >
                    Unlock Full Access — ₹{fullAccessMonthlyPrice}/mo
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 items-stretch">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-650 via-purple-650 to-pink-650 p-6 sm:p-8 text-white shadow-xl flex flex-col justify-between">
            <div className="absolute top-0 right-0 -mt-6 -mr-6 w-44 h-44 bg-white/10 rounded-full blur-3xl pointer-events-none" />
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center relative z-10 gap-4">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xxs font-bold bg-white/20 text-white backdrop-blur-md">
                  <Sparkles className="w-3 h-3 fill-current text-yellow-300" /> Pro Dashboard
                </span>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-1">
                  Ready to excel, {localUserData?.name?.split(' ')[0] || 'Student'}?
                </h1>
                <p className="text-indigo-100 text-xs sm:text-sm font-medium">
                  Keep your {localUserData?.streakCount || 0}-day streak alive. Log in daily!
                </p>
              </div>
              
              {daysToExpiry !== null && daysToExpiry <= 7 && (
                <div className="bg-red-500/20 border border-red-500/50 backdrop-blur-md p-3 rounded-xl flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-200 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-red-100">Subscription expires in {daysToExpiry} days.</p>
                    <button
                      onClick={() => {
                        setUnlockMode('all');
                        setSelectedUnlockSubject(null);
                        setIsUnlockModalOpen(true);
                      }}
                      className="text-xs font-black text-white underline mt-0.5"
                    >
                      Renew Now
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stats Block / Performance Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 w-full min-w-0">
        {[
          { label: 'Active Streak', value: `${localUserData?.streakCount || 0} Days`, color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/25 border-orange-100 dark:border-orange-950/30', icon: <Flame className="w-5 h-5 fill-current" /> },
          { label: 'Total Score', value: `${localUserData?.totalScore || 0} pts`, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/25 border-indigo-100 dark:border-indigo-950/30', icon: <TrendingUp className="w-5 h-5" /> },
          { label: 'Tests Attempted', value: `${localUserData?.testsAttempted || 0} done`, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/25 border-emerald-100 dark:border-emerald-950/30', icon: <BookOpen className="w-5 h-5" /> },
          { label: 'Reward Points', value: `${localUserData?.rewardPoints || 0} pts`, color: 'text-pink-600 bg-pink-50 dark:bg-pink-950/25 border-pink-100 dark:border-pink-950/30', icon: <Award className="w-5 h-5" /> }
        ].map((item, idx) => (
          <Card key={idx} className="p-4 sm:p-5 min-w-0 w-full overflow-hidden border border-gray-150 dark:border-gray-900/40 shadow-sm">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 border ${item.color.split(' ')[1]} ${item.color.split(' ')[2]} ${item.color.split(' ')[0]}`}>
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] sm:text-xxs text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wide leading-snug">
                  {item.label}
                </p>
                <p className="text-sm sm:text-lg font-black text-gray-900 dark:text-white mt-0.5 truncate">
                  {item.value}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Continue Test Action Card */}
      {currentTest && currentTest.testId && (
        <Card className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 border border-emerald-200 dark:border-emerald-900/50 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900 rounded-full flex items-center justify-center shrink-0">
                <PlayCircle className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h3 className="font-black text-emerald-950 dark:text-emerald-100 text-lg">Continue Previous Test</h3>
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  {currentTest.testName} • {Math.floor(currentTest.remainingTime / 60)} mins remaining
                </p>
              </div>
            </div>
            <Button onClick={() => navigate(`/student/test/${currentTest.testId}`)} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold whitespace-nowrap border-none">
              Resume Test <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </Card>
      )}

      {/* Paid User Recommendations */}
      {isPaidUser && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* Smart Difficulty Recommendation */}
          <Card className="p-5 border-l-4 border-l-purple-500 bg-white dark:bg-gray-900">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-5 h-5 text-purple-500" />
              <h3 className="font-bold text-gray-900 dark:text-white">Recommended Next Test</h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">Based on your recent performance score of {localUserData?.lastScore || 0}%.</p>
            <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-100 dark:border-purple-900/30">
              <p className="font-black text-purple-900 dark:text-purple-100 text-sm capitalize">{recommendationCache?.difficulty || 'Medium'} Difficulty Practice</p>
            </div>
          </Card>

          {/* Weak Topic Recommendation */}
          <Card className="p-5 border-l-4 border-l-amber-500 bg-white dark:bg-gray-900">
            <div className="flex items-center gap-2 mb-2">
              <TrendingDown className="w-5 h-5 text-amber-500" />
              <h3 className="font-bold text-gray-900 dark:text-white">Improve Weak Areas</h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">Topics where your accuracy is below 60%.</p>
            <div className="flex flex-wrap gap-2">
              {recommendationCache?.weakTopics?.length > 0 ? (
                recommendationCache.weakTopics.map((topic, i) => (
                  <span key={i} className="px-2 py-1 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-xs font-bold rounded-md border border-amber-200 dark:border-amber-800/40">
                    {topic}
                  </span>
                ))
              ) : (
                <span className="text-sm font-semibold text-gray-500">You're doing great! No specific weak topics.</span>
              )}
            </div>
          </Card>

          {/* Daily Goal & Leaderboard */}
          <Card className="p-5 border-l-4 border-l-blue-500 bg-white dark:bg-gray-900">
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-5 h-5 text-blue-500" />
              <h3 className="font-bold text-gray-900 dark:text-white">Today's Goal</h3>
            </div>
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Complete 1 Test to maintain momentum.</p>
            
            <div className="pt-3 border-t border-gray-100 dark:border-gray-800">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-gray-500">Your Score: {localUserData?.totalScore || 0}</span>
                <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                  Next Rank: {nextRankScore ? `+${Math.max(0, nextRankScore - (localUserData?.totalScore || 0))} pts` : '+50 pts'}
                </span>
              </div>
            </div>
          </Card>

        </div>
      )}

      {/* Main Content Grid: Subjects & Preview Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Side: Structured Subjects & Tests */}
        <div className="lg:col-span-3 space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">Structured Subjects</h2>
            <span className="text-xxs font-bold text-gray-400 dark:text-gray-500">{subjects.length} active subject pathways</span>
          </div>

          {subjects.length === 0 ? (
            <Card className="p-8 text-center border-dashed border-2 border-gray-250 dark:border-gray-800">
              <p className="text-xs font-bold text-gray-450 dark:text-gray-400">No subject courses are available on the platform currently.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {subjects.map((sub) => {
                const unlocked = hasActiveSubjectAccess(sub);
                const expired = isSubjectExpired(sub);
                return (
                  <Card key={sub.id} className="flex flex-col justify-between border border-gray-200/80 dark:border-gray-900/40 hover:border-indigo-300 dark:hover:border-indigo-900/30 overflow-hidden relative group transition-all duration-200 shadow-sm">
                    {unlocked && (
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500" />
                    )}

                    <div className="p-5 space-y-4">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <h3 className="font-extrabold text-gray-900 dark:text-white text-base leading-snug">{sub.name}</h3>
                          <div className="text-xxs font-bold uppercase tracking-wide text-gray-500">
                            {unlocked ? 'Active' : expired ? 'Expired' : 'Locked'}
                          </div>
                        </div>
                        <p className="text-gray-500 dark:text-gray-400 text-xs mt-1 leading-relaxed">
                          {sub.description || 'Practice and improve your skills.'}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 bg-gray-50/50 dark:bg-gray-900/20 border-t border-gray-150 dark:border-gray-900/40">
                      {unlocked ? (
                        <Button onClick={() => navigate(`/student/subject/${sub.id}/tests`)} fullWidth variant="primary">Enter Subject</Button>
                      ) : (
                        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 sm:gap-3">
                          {demoSubjects.has(sub.id) ? (
                            <button className="px-3 py-2 text-xs font-bold bg-gray-100 text-gray-600 rounded-lg w-full" disabled>Demo Used</button>
                          ) : (
                            <Button onClick={() => navigate(`/student/subject/${sub.id}/tests`)} fullWidth variant="outline">Demo</Button>
                          )}
                          <Button
                            onClick={() => {
                              setUnlockMode('single');
                              setSelectedUnlockSubject(sub);
                              setIsUnlockModalOpen(true);
                            }}
                            fullWidth
                            variant="primary"
                          >
                            {expired ? 'Renew' : 'Unlock'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <UnlockSubjectModal
        isOpen={isUnlockModalOpen}
        unlockMode={unlockMode}
        subjectNames={subjects.filter((s) => !s.isFree).map((s) => s.name)}
        onClose={() => {
          setIsUnlockModalOpen(false);
          setSelectedUnlockSubject(null);
          setUnlockMode('single');
        }}
        subject={selectedUnlockSubject}
        onSuccess={async () => {
          if (currentUser?.uid) {
            invalidateProfileOnLogin(currentUser.uid);
            await reloadUser?.();
          }
          initDashboard();
        }}
      />
    </div>
  );
};

export default StudentDashboard;
