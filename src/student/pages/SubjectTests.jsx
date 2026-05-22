import { motion } from 'framer-motion';
import {
    AlertCircle,
    ArrowLeft,
    BookOpen,
    CheckCircle2,
    Clock,
    HelpCircle,
    Inbox,
    Lock,
    Search,
    Sparkles,
    Target
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getActiveSubjects } from '../../admin/services/subjectService';
import { getTestsBySubject } from '../../admin/services/testService';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import PageLoader from '../../components/shared/PageLoader';
import Skeleton from '../../components/shared/Skeleton';
import UnlockSubjectModal from '../../components/shared/UnlockSubjectModal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { callCloudFunction } from '../../services/apiClient';
import { getUserAnalytics } from '../../services/userAnalyticsService';
import { hasSubjectAccess as checkSubjectAccess } from '../../utils/authHelpers';
import { getDemoAttemptForSubject, getUserSubscriptions } from '../services/studentService';


const SubjectTests = () => {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const { currentUser, userData } = useAuth();
  const toast = useToast();
  
  const [tests, setTests] = useState([]);
  const [filteredTests, setFilteredTests] = useState([]);
  const [subject, setSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('all');

  const [localUserData, setLocalUserData] = useState(userData);
  const [subscriptions, setSubscriptions] = useState([]);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);

  // Custom Test Builder states
  const [customNumQuestions, setCustomNumQuestions] = useState(10);
  const [customDifficulty, setCustomDifficulty] = useState('medium');
  const [customQuestionType, setCustomQuestionType] = useState('all');
  const [personalTrialTest, setPersonalTrialTest] = useState(null);
  const [generatingTrial, setGeneratingTrial] = useState(false);
  const [hasCompletedAnyTrial, setHasCompletedAnyTrial] = useState(false);

  // Results tracking state – maps testId -> { resultId, cleared }
  const [userResults, setUserResults] = useState({});

  // Demo states
  const [demoAttempt, setDemoAttempt] = useState(null);
  const [loadingDemo, setLoadingDemo] = useState(true);
  const [generatingDemo, setGeneratingDemo] = useState(false);
  const [demoStartError, setDemoStartError] = useState(null);
  const autoDemoStartedRef = useRef(false);

  const subjectUnlocked = () => isSubscribed(subjectId) || subject?.isFree;
  const isDemoEligible = () => (
    !!currentUser
    && !!subject
    && !subjectUnlocked()
    && !demoAttempt
    && !loadingDemo
  );

  const handleGenerateCustomTest = async () => {
    if (!currentUser) return;

    if (!subjectUnlocked() && hasCompletedAnyTrial) {
      toast.warning('Free trial limit reached. Please unlock full subject access to attempt more assessments.');
      return;
    }

    if (!subjectUnlocked() && personalTrialTest) {
      toast.warning("An active trial test is already in progress. Please complete it to generate a new one.");
      return;
    }

    setGeneratingTrial(true);

    try {
      const token = await currentUser.getIdToken();
      const response = await callCloudFunction('generateTest', {
        type: subjectUnlocked() ? 'custom' : 'trial',
        subjectId,
        difficulty: customDifficulty,
        numQuestions: customNumQuestions,
        subjectName: subject?.name,
      }, token);

      const newCustomTest = response.test;
      setTests((prev) => [newCustomTest, ...prev]);
      setFilteredTests((prev) => [newCustomTest, ...prev]);

      if (!subjectUnlocked()) {
        setPersonalTrialTest(newCustomTest);
      }

      toast.success(subjectUnlocked()
        ? 'Your custom practice paper is ready! Redirecting to test...'
        : 'Your custom trial test is generated! Redirecting to test...'
      );
      navigate(`/student/test/${response.testId}`);
    } catch (err) {
      console.error(err);
      toast.error(err.message || 'Failed to generate custom test.');
    } finally {
      setGeneratingTrial(false);
    }
  };

  const handleStartDemo = async () => {
    if (!currentUser || !subjectId) return;

    if (subjectUnlocked()) {
      toast.error('You already have access to this subject. Start full tests instead.');
      return;
    }

    if (demoAttempt) {
      toast.warning('You have already used your free demo for this subject. Unlock full access to continue.');
      return;
    }

    setGeneratingDemo(true);
    setDemoStartError(null);

    try {
      const token = await currentUser.getIdToken();
      const response = await callCloudFunction('generateTest', {
        type: 'demo',
        subjectId,
        subjectName: subject?.name,
      }, token);

      navigate(`/student/test/${response.testId}`, { replace: true });
    } catch (err) {
      console.error(err);
      setDemoStartError(err.message || 'Failed to generate demo test. Please try again.');
      toast.error(err.message || 'Failed to generate demo test. Please try again.');
      autoDemoStartedRef.current = false;
    } finally {
      setGeneratingDemo(false);
    }
  };


  useEffect(() => {
    if (userData) {
      setLocalUserData(userData);
    }
  }, [userData]);

  const isSubscribed = (subId) => {
    const subMeta = subId === subjectId ? subject : null;
    return checkSubjectAccess(localUserData || userData, subscriptions, subId, subMeta?.isFree);
  };

  const handleSubscribe = () => {
    setIsUnlockModalOpen(true);
  };

  useEffect(() => {
    const fetchSubjectAndTests = async () => {
      try {
        setLoading(true);
        const subjects = await getActiveSubjects();
        const currSubject = subjects.find(s => s.id === subjectId);
        setSubject(currSubject);
        if (currSubject) {
          document.title = currSubject.metaTitle || `${currSubject.name} Mock Tests - Practice Assessments`;
          const metaDesc = document.querySelector('meta[name="description"]');
          if (metaDesc) {
            metaDesc.setAttribute('content', currSubject.metaDescription || `Practice mock tests and assessments for ${currSubject.name} to master the concepts.`);
          }
        }

        const testsData = await getTestsBySubject(subjectId);
        // Filter out personal-trial placeholder docs from main list
        const adminTests = testsData.filter(t => !t.isPersonalTrial);
        setTests(adminTests);
        setFilteredTests(adminTests);

        if (currentUser) {
          setSubscriptions(await getUserSubscriptions(currentUser.uid, localUserData || userData));

          setLoadingDemo(true);
          try {
            const attempt = await getDemoAttemptForSubject(
              currentUser.uid,
              subjectId,
              localUserData || userData
            );
            setDemoAttempt(attempt);
          } catch (demoErr) {
            console.error('Error checking demo status:', demoErr);
          } finally {
            setLoadingDemo(false);
          }


          // Find personal trial test (user generated)
          const trial = testsData.find(t =>
            t.isPersonalTrial === true &&
            (t.generatedByEmail === currentUser.email || t.generatedByUid === currentUser.uid)
          );
          if (trial) setPersonalTrialTest(trial);

          const analytics = await getUserAnalytics(currentUser.uid);
          const resultsMap = {};
          Object.entries(analytics?.recentAttempts || {}).forEach(([testId, resultId]) => {
            resultsMap[testId] = { resultId, cleared: true };
          });
          setUserResults(resultsMap);
          setHasCompletedAnyTrial((analytics?.testsAttempted || 0) > 0 || !!trial);
        }
      } catch (error) {
        console.error('Error fetching subject tests:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSubjectAndTests();
  }, [subjectId, currentUser]);

  useEffect(() => {
    let filtered = tests;
    if (searchTerm) {
      filtered = filtered.filter(t => t.testName.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    if (difficultyFilter !== 'all') {
      filtered = filtered.filter(t => t.difficulty === difficultyFilter);
    }
    setFilteredTests(filtered);
  }, [searchTerm, difficultyFilter, tests]);

  // Auto-start demo: one 10-question test per subject — skip listing/builder UI
  useEffect(() => {
    if (loading || loadingDemo || !subject || !currentUser || !subjectId) return;
    if (!isDemoEligible() || autoDemoStartedRef.current || generatingDemo) return;

    const sessionKey = `demo_auto_start_${currentUser.uid}_${subjectId}`;
    if (sessionStorage.getItem(sessionKey)) return;

    autoDemoStartedRef.current = true;
    sessionStorage.setItem(sessionKey, '1');
    handleStartDemo().catch(() => {
      sessionStorage.removeItem(sessionKey);
    });
  }, [loading, loadingDemo, subject, demoAttempt, currentUser, subjectId, subscriptions]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setDifficultyFilter('all');
  };

  const demoLoaderContent = useMemo(() => {
    const subjectLabel = subject?.name ? `"${subject.name}"` : 'this subject';

    if (generatingDemo) {
      return {
        label: 'Creating your free demo test',
        hint: `10 questions for ${subjectLabel}: 3 easy, 4 medium, and 3 hard. Time limit: 10 minutes.`,
        steps: [
          'Loading questions from the bank…',
          'Picking 3 easy, 4 medium, and 3 hard…',
          'Saving your demo test…',
          'Opening your test…',
        ],
      };
    }
    if (loadingDemo) {
      return {
        label: 'Checking demo availability',
        hint: `You get one free 10-question demo per subject. Checking your status for ${subjectLabel}.`,
        steps: [
          'Verifying your account…',
          'Checking if you already used this demo…',
        ],
      };
    }
    if (loading) {
      return {
        label: 'Loading subject details',
        hint: `Setting up your free demo for ${subjectLabel}.`,
        steps: ['Fetching subject information…'],
      };
    }
    return {
      label: 'Starting your free demo',
      hint: '10 questions • 10 minutes • 3 easy, 4 medium, 3 hard',
      steps: ['Preparing your personalised demo test…'],
    };
  }, [loading, loadingDemo, generatingDemo, subject?.name]);

  if (loading || loadingDemo || generatingDemo || (isDemoEligible() && !demoStartError)) {
    return (
      <PageLoader
        label={demoLoaderContent.label}
        hint={demoLoaderContent.hint}
        steps={demoLoaderContent.steps}
      />
    );
  }

  if (!subject) {
    return (
      <div className="text-center py-12">
        <Card className="p-8 max-w-sm mx-auto space-y-4">
          <Inbox className="w-12 h-12 text-gray-400 mx-auto" />
          <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Subject Not Found</h2>
          <Button onClick={() => navigate('/student/dashboard')} variant="primary" fullWidth>
            Return to Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  if (demoStartError && !subjectUnlocked() && !demoAttempt) {
    return (
      <div className="text-center py-12">
        <Card className="p-8 max-w-md mx-auto space-y-4">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">Could not start demo</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">{demoStartError}</p>
          <Button onClick={() => {
            autoDemoStartedRef.current = false;
            if (currentUser && subjectId) {
              sessionStorage.removeItem(`demo_auto_start_${currentUser.uid}_${subjectId}`);
            }
            handleStartDemo();
          }} variant="primary" fullWidth>
            Try Again
          </Button>
          <Button onClick={() => navigate('/student/dashboard')} variant="outline" fullWidth>
            Back to Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  // Demo already used for this subject — show unlock only (no builder / empty mock list)
  if (!subjectUnlocked() && demoAttempt) {
    return (
      <div className="space-y-6">
        <Card className="p-6 md:p-8">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="mb-4 p-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-500 border border-gray-100 dark:border-gray-800/40"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="space-y-2">
              <h2 className="text-xl font-black text-gray-900 dark:text-white">Demo completed for {subject.name}</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                You have used your one free 10-question demo for this subject. Unlock full access for all mock papers and practice tools.
              </p>
            </div>
            <Button onClick={handleSubscribe} variant="gradient" icon={<Sparkles className="w-4 h-4" />}>
              Unlock Full Subject
            </Button>
          </div>
        </Card>
        <UnlockSubjectModal
          isOpen={isUnlockModalOpen}
          onClose={() => setIsUnlockModalOpen(false)}
          subject={subject}
          onSuccess={() => window.location.reload()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      
      {/* Header card */}
      <Card className="p-6 md:p-8 bg-white dark:bg-gray-900 border border-gray-150 dark:border-gray-900/40 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center space-x-5">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="p-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 border border-gray-100 dark:border-gray-800/40 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl flex items-center justify-center text-3xl border border-indigo-100/40">
            {subject.icon || '📚'}
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-950 dark:text-white leading-tight">{subject.name}</h1>
            <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">{tests.filter(t => !t.isPersonalTrial).length} available papers</p>
          </div>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row gap-3.5 shrink-0">
          <div className="relative">
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="pl-4 pr-10 py-3 rounded-xl border border-gray-300 dark:border-gray-800 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-155 focus:border-indigo-500 transition appearance-none cursor-pointer"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
              ▼
            </div>
          </div>
          
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search mock papers..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-11 pr-4 py-3 rounded-xl border border-gray-300 dark:border-gray-800 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm font-semibold outline-none focus:ring-2 focus:ring-indigo-155 focus:border-indigo-500 transition"
            />
          </div>
        </div>
      </Card>

      {/* Custom Practice Test Builder — paid / free subjects only */}
      {subjectUnlocked() && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl border border-indigo-100 dark:border-indigo-950/40 bg-gradient-to-r from-indigo-50/70 via-white to-purple-50/70 dark:from-indigo-950/20 dark:via-gray-900 dark:to-purple-950/20 p-6 md:p-8 shadow-sm flex flex-col gap-6"
        >
          {/* Ambient light drops */}
          <div className="absolute -right-16 -top-16 w-36 h-36 bg-purple-200/20 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -left-16 -bottom-16 w-36 h-36 bg-indigo-200/20 rounded-full blur-2xl pointer-events-none" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-150/40 pb-4">
            <div className="space-y-1.5 z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-100/50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 text-xs font-black uppercase tracking-wider">
                <Sparkles className="w-3 h-3 text-amber-500 fill-current" /> Practice Exam Builder
              </div>
              <h2 className="text-xl md:text-2xl font-black text-gray-950 dark:text-white leading-tight">
                Practice Exam Builder
              </h2>
              <p className="text-xs font-semibold text-gray-550 dark:text-gray-400 max-w-2xl">
                Design a custom practice session by adjusting question parameters. Monthly Practice Limit: You can generate up to 15 custom practice exams per 28-day period.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 z-10">
            {/* Control 1: Question Count */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-500 dark:text-gray-400 block uppercase tracking-wider">
                📝 Question Count
              </span>
              <div className="relative">
                <select
                  value={customNumQuestions}
                  onChange={(e) => setCustomNumQuestions(Number(e.target.value))}
                  disabled={generatingTrial}
                  className="pl-4 pr-10 py-3.5 w-full rounded-xl border border-gray-300 dark:border-gray-800 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition appearance-none cursor-pointer shadow-sm"
                >
                  <option value="5">5 Questions (5 Mins)</option>
                  <option value="10">10 Questions (10 Mins)</option>
                  <option value="15">15 Questions (15 Mins)</option>
                  <option value="20">20 Questions (20 Mins)</option>
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-xs">
                  ▼
                </div>
              </div>
            </div>

            {/* Control 2: Difficulty Level */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-500 dark:text-gray-400 block uppercase tracking-wider">
                ⚡ Difficulty Level
              </span>
              <div className="relative">
                <select
                  value={customDifficulty}
                  onChange={(e) => setCustomDifficulty(e.target.value)}
                  disabled={generatingTrial}
                  className="pl-4 pr-10 py-3.5 w-full rounded-xl border border-gray-300 dark:border-gray-800 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition appearance-none cursor-pointer shadow-sm"
                >
                  <option value="easy">Easy Level</option>
                  <option value="medium">Medium Level</option>
                  <option value="hard">Hard Level</option>
                  <option value="mix">Mixed Level (All)</option>
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-xs">
                  ▼
                </div>
              </div>
            </div>

            {/* Control 3: Format */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-gray-500 dark:text-gray-400 block uppercase tracking-wider">
                🎯 Question Format
              </span>
              <div className="relative">
                <select
                  value={customQuestionType}
                  onChange={(e) => setCustomQuestionType(e.target.value)}
                  disabled={generatingTrial}
                  className="pl-4 pr-10 py-3.5 w-full rounded-xl border border-gray-300 dark:border-gray-800 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500 transition appearance-none cursor-pointer shadow-sm"
                >
                  <option value="all">Single Choice MCQs</option>
                  <option value="mix">Mixed Types</option>
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-xs">
                  ▼
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 z-10 border-t border-gray-150/40 pt-4 mt-1">
            <Button
              onClick={handleGenerateCustomTest}
              isLoading={generatingTrial}
              variant="primary"
              icon={<Sparkles className="w-4.5 h-4.5 animate-pulse" />}
            >
              Generate Practice Exam
            </Button>
          </div>
        </motion.div>
      )}

      {/* Tests Grid list */}
      {filteredTests.length === 0 ? (
        <Card className="p-16 text-center border-gray-200/60 flex flex-col items-center justify-center space-y-4">
          <Inbox className="w-12 h-12 text-gray-300" />
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">No Mock Papers Available</h3>
          <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">No mock papers matching your active filters were found.</p>
          <Button variant="outline" size="sm" onClick={handleResetFilters}>
            Reset Filters
          </Button>
        </Card>
      ) : (
        <motion.div 
          layout
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredTests.map((test) => {
            const subjectUnlocked = isSubscribed(subjectId) || subject?.isFree;
            const hasExplicitSample = tests.some(t => t.isSample === true || t.testName?.toLowerCase().includes('sample'));
            const isSampleTest = test.isSample === true || test.testName?.toLowerCase().includes('sample') || (!hasExplicitSample && test.id === tests[0]?.id);
            const freeSampleAvailable = !subjectUnlocked && !hasCompletedAnyTrial && !demoAttempt;
            const testUnlocked = subjectUnlocked || (isSampleTest && freeSampleAvailable);

            // ── Prior Result Lookup ─────────────────────────────────────────
            const priorResult = userResults[test.id];
            const hasTaken = !!priorResult;
            const isCleared = priorResult?.cleared === true;
            // ───────────────────────────────────────────────────────────────

            return (
              <motion.div
                layout
                key={test.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
              >
                <Card 
                  hover={testUnlocked} 
                  className={`p-6 h-full flex flex-col justify-between border bg-white dark:bg-gray-900 transition-all ${
                    testUnlocked
                      ? 'border-gray-150 dark:border-gray-900/40' 
                      : 'border-gray-200 dark:border-gray-800 opacity-80'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-lg font-black text-gray-950 dark:text-white leading-snug line-clamp-2 flex-1 mr-3">
                        {test.testName}
                      </h3>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className={`px-2.5 py-0.5 text-xxs font-bold rounded-full uppercase border ${
                          test.difficulty === 'easy' ? 'bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 border-green-150' :
                          test.difficulty === 'medium' ? 'bg-yellow-50 dark:bg-yellow-950/20 text-yellow-700 dark:text-yellow-400 border-yellow-150' :
                          'bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border-red-150'
                        }`}>
                          {test.difficulty}
                        </span>
                        {hasTaken && (
                          <span className="px-2 py-0.5 text-[10px] font-black uppercase rounded bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border border-emerald-150 flex items-center gap-0.5">
                            ✅ Completed
                          </span>
                        )}
                        {!subjectUnlocked && isSampleTest && !hasTaken && (
                          freeSampleAvailable ? (
                            <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100/30 flex items-center gap-0.5 animate-pulse">
                              🎁 Sample Test
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-[10px] font-black uppercase rounded bg-red-50 dark:bg-red-950/20 text-red-650 dark:text-red-405 border border-red-150">
                              🔒 Demo Limit Reached
                            </span>
                          )
                        )}
                        {!testUnlocked && !hasTaken && (
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-gray-50 dark:bg-gray-850 text-gray-400 border border-gray-150 dark:border-gray-800 flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5" /> Locked
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="space-y-3 mb-6">
                      <div className="flex items-center text-sm font-semibold text-gray-600 dark:text-gray-400">
                        <Clock className="w-4 h-4 mr-2.5 text-gray-400 shrink-0" />
                        {test.duration} Minutes
                      </div>
                      <div className="flex items-center text-sm font-semibold text-gray-600 dark:text-gray-400">
                        <HelpCircle className="w-4 h-4 mr-2.5 text-gray-400 shrink-0" />
                        {test.totalQuestions} Questions
                      </div>
                      <div className="flex items-center text-sm font-semibold text-gray-600 dark:text-gray-400">
                        <Target className="w-4 h-4 mr-2.5 text-gray-400 shrink-0" />
                        {test.totalMarks} Total Marks
                      </div>
                    </div>
                  </div>
                  
                  {/* ── Action Button Logic ───────────────────────────────── */}
                  {hasTaken ? (
                    // Previously taken — show Review or Completed (expired)
                    isCleared ? (
                      <Button
                        variant="outline"
                        fullWidth
                        disabled
                        icon={<BookOpen className="w-4 h-4" />}
                      >
                        Completed (Review Expired)
                      </Button>
                    ) : (
                      <Button
                        onClick={() => navigate(`/student/result/${priorResult.resultId}`)}
                        variant="success"
                        fullWidth
                        icon={<BookOpen className="w-4 h-4" />}
                      >
                        View Detailed Results
                      </Button>
                    )
                  ) : testUnlocked ? (
                    <Button
                      onClick={() => navigate(`/student/test/${test.id}`)}
                      variant={!subjectUnlocked && isSampleTest ? "success" : "primary"}
                      fullWidth
                      icon={<Sparkles className="w-4 h-4" />}
                    >
                      {!subjectUnlocked && isSampleTest ? "Practice Sample Paper" : "Attempt Mock Test"}
                    </Button>
                  ) : (
                    <Button
                      onClick={handleSubscribe}
                      variant="outline"
                      fullWidth
                      icon={<Lock className="w-3.5 h-3.5" />}
                    >
                      {!subjectUnlocked && isSampleTest ? 'Monthly Limit Reached — Unlock Full Access' : 'Unlock Full Access'}
                    </Button>
                  )}
                  {/* ─────────────────────────────────────────────────────── */}
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* Unlock Subject Modal */}
      <UnlockSubjectModal
        isOpen={isUnlockModalOpen}
        onClose={() => setIsUnlockModalOpen(false)}
        subject={subject}
        onSuccess={async () => {
          if (currentUser) {
            const activeSub = await getUserSubscriptions(currentUser.uid);
            setSubscriptions(activeSub);
          }
        }}
      />

    </div>
  );
};

export default SubjectTests;
