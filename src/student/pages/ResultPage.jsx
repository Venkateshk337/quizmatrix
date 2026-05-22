import confetti from 'canvas-confetti';
import {
    ArcElement,
    Chart as ChartJS,
    Legend,
    Tooltip
} from 'chart.js';
import { collection, doc, documentId, getDoc, getDocs, query, where } from 'firebase/firestore';
import {
    AlertCircle,
    ArrowLeft,
    Bookmark,
    CheckCircle,
    Clock,
    HelpCircle,
    RefreshCw,
    Sparkles,
    TrendingUp
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import Skeleton from '../../components/shared/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { db } from '../../firebase/config';
import { getUserBookmarks, toggleBookmark } from '../services/bookmarkService';
import { isUserSubscribedForSubject } from '../services/studentService';

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend
);

const ResultPage = () => {
  const { resultId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [result, setResult] = useState(null);
  const [test, setTest] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const { currentUser } = useAuth();
  const toast = useToast();
  const [bookmarks, setBookmarks] = useState({}); // { questionId: bookmarkId }

  useEffect(() => {
    const fetchResult = async () => {
      // ── Handle Ephemeral Demo Tests (passed via router state) ─────────
      if (resultId === 'demo' && location.state?.resultData) {
        setResult(location.state.resultData);
        setTest(location.state.testData);
        setQuestions(location.state.questions || []);
        
        if (location.state.resultData.accuracy >= 70) {
          triggerConfetti();
        }
        setLoading(false);
        return;
      }
      
      try {
        setLoading(true);
        let resData = null;

        // Attempt to load result from localStorage (used for recent submissions and demos)
        const localResult = localStorage.getItem(`latest_result_${resultId}`);
        if (localResult) {
          resData = JSON.parse(localResult);
        } else {
          // Fallback to Firestore for legacy data
          const resultDoc = await getDoc(doc(db, 'results', resultId));
          if (resultDoc.exists()) {
            resData = resultDoc.data();
          }
        }

        if (resData) {
          // ── Lazy 15-day Data Retention Cleanup ──────────────────────────
          const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;
          const submittedAt = resData.submittedAt ? new Date(resData.submittedAt).getTime() : 0;
          const isExpired = Date.now() - submittedAt > FIFTEEN_DAYS_MS;

          if (isExpired && !resData.cleared) {
            resData = { ...resData, selectedAnswers: undefined, cleared: true };
          }
          // ────────────────────────────────────────────────────────────────

          setResult({ id: resultId, ...resData });
          
          if (resData.testId && !resData.cleared) {
            const testDoc = await getDoc(doc(db, 'tests', resData.testId));
            if (testDoc.exists()) {
              const testData = testDoc.data();
              setTest({ id: testDoc.id, ...testData });
            } else {
              setTest({ id: resData.testId, testName: 'Deleted Assessment' });
            }

            // Fetch questions using questionIds stored on the result (fallback to testData if missing)
            const qIds = resData.questionIds || (testDoc.exists() ? testDoc.data().questionIds : []);
            const subjectForQs = resData.subjectId || (testDoc.exists() ? testDoc.data().subject : null);
            if (qIds?.length > 0 && subjectForQs) {
              const { getQuestionsByIds } = await import('../../services/questionPoolService');
              const questionsList = await getQuestionsByIds(subjectForQs, qIds);
              const sortedQuestions = qIds.map((id) => questionsList.find((q) => q.id === id)).filter(Boolean);
              setQuestions(sortedQuestions);
            }
          }
          
          if (resData.accuracy >= 70 && !resData.cleared) {
            triggerConfetti();
          }
          
          if (currentUser) {
            const userMarks = await getUserBookmarks(currentUser.uid);
            const marksMap = {};
            userMarks.forEach(b => {
              marksMap[b.questionId] = b.id;
            });
            setBookmarks(marksMap);
          }
        }
      } catch (error) {
        const { handleError } = await import('../../utils/errorHandler');
        handleError(error, toast, 'Failed to load result. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchResult();
  }, [resultId]);

  const triggerConfetti = () => {
    // School burst confetti
    const duration = 2.5 * 1000;
    const end = Date.now() + duration;

    (function frame() {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.8 }
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.8 }
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    }());
  };

  const handleToggleBookmark = async (qId, subjectId) => {
    if (!currentUser) return;
    const currentBookmarkId = bookmarks[qId];
    // Optimistic UI update
    if (currentBookmarkId) {
      setBookmarks(prev => {
        const next = { ...prev };
        delete next[qId];
        return next;
      });
    } else {
      setBookmarks(prev => ({ ...prev, [qId]: 'temp' }));
    }
    
    const res = await toggleBookmark(currentUser.uid, qId, subjectId, currentBookmarkId);
    if (res.success && res.action === 'added') {
      setBookmarks(prev => ({ ...prev, [qId]: res.bookmarkId }));
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 pt-12">
        <Skeleton variant="rect" height="h-44" />
        <Skeleton variant="rect" height="h-60" />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="text-center py-12">
        <Card className="p-8 max-w-sm mx-auto space-y-4">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Result Not Found</h2>
          <Button onClick={() => navigate('/student/dashboard')} variant="primary" fullWidth>
            Return to Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  const chartData = {
    labels: ['Correct', 'Wrong', 'Skipped'],
    datasets: [
      {
        data: [result.correctAnswers, result.wrongAnswers, result.skippedAnswers],
        backgroundColor: [
          '#10B981', // green
          '#EF4444', // red
          '#6B7280', // gray
        ],
        borderWidth: 0,
      },
    ],
  };

  const isPass = result.accuracy >= 50;
  const isExcellent = result.accuracy >= 80;

  // Custom feedback recommendations based on data
  const getRecommendation = () => {
    if (isExcellent) return "Outstanding! You have mastered this paper. Focus on maintaining speed, then unlock more advanced tests.";
    if (isPass) return "Good attempt! Review your incorrect answers to identify specific calculation or logical mistakes, and try again.";
    return "Keep practicing! Review basic concepts, retry simpler tests in this subject, and focus on slow, accurate option selections.";
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate('/student/dashboard')}
            className="p-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 border border-gray-100 dark:border-gray-800/40 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-black text-gray-950 dark:text-white tracking-tight">Assessment Summary</h1>
        </div>
      </div>

      {/* Pass / Fail gradient banner */}
      <Card className="overflow-hidden border border-gray-150 dark:border-gray-850 bg-white dark:bg-gray-950 shadow-sm">
        <div className={`p-10 text-white text-center relative overflow-hidden transition-all duration-550 ${
          isExcellent 
            ? 'bg-gradient-to-br from-indigo-600 via-purple-650 to-pink-600 shadow-lg' 
            : isPass 
              ? 'bg-gradient-to-br from-emerald-500 via-teal-550 to-cyan-600 shadow-lg' 
              : 'bg-gradient-to-br from-rose-600 via-red-500 to-orange-550 shadow-lg'
        }`}>
          {/* Confetti bubble visuals */}
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none animate-pulse" />
          
          <div className="relative z-10 space-y-3 flex flex-col items-center">
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-4xl shadow-inner backdrop-blur-md mb-2">
              {isExcellent ? '🏆' : isPass ? '🎉' : '💪'}
            </div>
            
            <h2 className="text-3xl font-black tracking-tight drop-shadow-sm">
              {isExcellent ? 'Excellent Performance!' : isPass ? 'Strong Performance!' : 'Areas for Improvement'}
            </h2>
            <p className="text-indigo-50 font-bold max-w-lg leading-relaxed text-sm">
              You scored <span className="text-white text-xl font-black">{result.score}</span> out of {result.totalMarks} points in <span className="text-white font-bold">"{test?.testName || 'the test'}"</span>.
            </p>
          </div>
        </div>

        {/* Breakdown details */}
        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          
          {/* Stats overview */}
          <div className="space-y-6">
            <h3 className="text-lg font-black text-gray-950 dark:text-white tracking-tight">Metrics Scorecard</h3>
            <div className="grid grid-cols-2 gap-4">
              <Card className="p-4 bg-gray-50/50 dark:bg-gray-800/20 hover:bg-gray-50/80 dark:hover:bg-gray-850/30 border border-gray-150 dark:border-gray-850/50 flex flex-col justify-between h-24 transition-colors">
                <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Accuracy Rate</span>
                <span className="text-2xl font-black text-indigo-650 dark:text-indigo-400">{result.accuracy}%</span>
              </Card>
              <Card className="p-4 bg-gray-50/50 dark:bg-gray-800/20 hover:bg-gray-50/80 dark:hover:bg-gray-850/30 border border-gray-150 dark:border-gray-855/50 flex flex-col justify-between h-24 transition-colors">
                <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Duration Attempted</span>
                <span className="text-2xl font-black text-gray-800 dark:text-white flex items-center gap-1.5">
                  <Clock className="w-5 h-5 text-gray-450 shrink-0" />
                  {formatTime(result.timeTaken)}
                </span>
              </Card>
              <Card className="p-4 bg-emerald-50/30 dark:bg-emerald-950/10 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 border border-emerald-100/30 dark:border-emerald-900/20 flex flex-col justify-between h-24 transition-colors">
                <span className="text-xxs font-bold text-emerald-600 dark:text-emerald-500 uppercase tracking-wide">Correct Items</span>
                <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                  {result.correctAnswers}
                </span>
              </Card>
              <Card className="p-4 bg-red-50/30 dark:bg-red-950/10 hover:bg-red-50/50 dark:hover:bg-red-950/20 border border-red-100/30 dark:border-red-900/20 flex flex-col justify-between h-24 transition-colors">
                <span className="text-xxs font-bold text-red-650 dark:text-red-500 uppercase tracking-wide">Wrong Answers</span>
                <span className="text-2xl font-black text-red-700 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-red-500" />
                  {result.wrongAnswers}
                </span>
              </Card>
              <Card className="p-4 bg-gray-50/50 dark:bg-gray-800/20 hover:bg-gray-50/80 dark:hover:bg-gray-850/30 border border-gray-150 dark:border-gray-855/50 flex flex-col justify-between h-24 col-span-2 transition-colors">
                <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wide">Skipped Questions</span>
                <span className="text-2xl font-black text-gray-800 dark:text-white flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-gray-405 shrink-0" />
                  {result.skippedAnswers}
                </span>
              </Card>
            </div>
          </div>

          {/* Graphical Doughnut chart representation */}
          <div className="flex flex-col items-center justify-center">
            <h3 className="text-lg font-black text-gray-950 dark:text-white mb-6 text-center tracking-tight">Question Distribution</h3>
            <div className="w-60 h-60 relative flex items-center justify-center">
              <Doughnut 
                data={chartData} 
                options={{
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false }
                  },
                  cutout: '76%'
                }}
              />
              
              {/* Inner score absolute circle */}
              <div className="absolute text-center space-y-0.5">
                <span className="text-3xl font-black text-gray-950 dark:text-white font-mono">
                  {result.correctAnswers}
                </span>
                <span className="text-xs font-bold text-gray-400 dark:text-gray-500 block">
                  / {result.totalQuestions} Correct
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Dynamic Recommendations card panel */}
        <div className="px-8 py-6 bg-gradient-to-tr from-indigo-50/20 to-purple-50/20 dark:from-indigo-950/10 dark:to-purple-950/10 border-t border-gray-150 dark:border-gray-900/40">
          <div className="flex gap-4.5 items-start">
            <div className="p-2.5 bg-white dark:bg-gray-900 rounded-xl shadow-sm text-indigo-650 shrink-0 border border-indigo-100/40 dark:border-indigo-950/50">
              <Sparkles className="w-5 h-5 fill-current text-indigo-650 dark:text-indigo-400" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-black text-indigo-955 dark:text-indigo-400 uppercase tracking-widest">Mastery Tip</h4>
              <p className="text-xs font-semibold text-gray-650 dark:text-gray-400 leading-relaxed">
                {getRecommendation()}
              </p>
            </div>
          </div>
        </div>

        {/* Questions Review list key */}
        {result.cleared ? (
          // ── Expired / Cleared State ────────────────────────────────────
          <div className="px-8 py-10 border-t border-gray-150 dark:border-gray-900/40 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 flex items-center justify-center text-3xl">
              🗄️
            </div>
            <div className="space-y-1.5 max-w-sm">
              <h4 className="text-base font-black text-gray-900 dark:text-white">Review Data Expired</h4>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 leading-relaxed">
                Detailed question review for this assessment was automatically erased after <strong>15 days</strong> to keep your account storage optimised. Your score and statistics are preserved above.
              </p>
            </div>
          </div>
          // ───────────────────────────────────────────────────────────────
        ) : questions.length > 0 ? (
          <div className="px-8 py-8 border-t border-gray-150 dark:border-gray-900/40 space-y-6">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-indigo-650 dark:text-indigo-400" />
              <h3 className="text-lg font-black text-gray-950 dark:text-white tracking-tight">Solutions & Explanations</h3>
            </div>
            
            <div className="space-y-8">
              {questions.map((q, idx) => {
                const chosenOption = result.selectedAnswers?.[q.id];
                const correctOption = q.answer;
                const isCorrect = chosenOption === correctOption;
                const isSkipped = !chosenOption;

                return (
                  <div key={q.id} className="p-6 bg-gray-50/30 dark:bg-gray-800/10 rounded-2xl border border-gray-150 dark:border-gray-850/40 space-y-4">
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex items-start gap-3">
                        <span className="flex items-center justify-center w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 text-xs font-black shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <h4 className="text-sm md:text-base font-bold text-gray-900 dark:text-white leading-relaxed inline">
                            {q.question}
                          </h4>
                          <button 
                            onClick={() => handleToggleBookmark(q.id, result.subjectId)}
                            className={`ml-2 inline-flex items-center p-1 rounded-lg transition-colors ${bookmarks[q.id] ? 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'text-gray-400 hover:text-indigo-500 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                            title={bookmarks[q.id] ? "Remove Bookmark" : "Save Question"}
                          >
                            <Bookmark className={`w-4 h-4 ${bookmarks[q.id] ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      </div>
                      
                      <div className="shrink-0">
                        {isSkipped ? (
                          <span className="px-2.5 py-1 text-xxs font-black tracking-wider uppercase rounded bg-gray-100 dark:bg-gray-850 text-gray-500 dark:text-gray-450 border border-gray-200 dark:border-gray-700">
                            ⚪ Skipped
                          </span>
                        ) : isCorrect ? (
                          <span className="px-2.5 py-1 text-xxs font-black tracking-wider uppercase rounded bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border border-emerald-150 dark:border-emerald-900/30">
                            ✅ Correct
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 text-xxs font-black tracking-wider uppercase rounded bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border border-red-150 dark:border-red-900/30">
                            ❌ Incorrect
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-9">
                      {q.options.map((option, oIdx) => {
                        const isChosen = chosenOption === option;
                        const isRight = correctOption === option;
                        
                        let cardStyle = "border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300";
                        if (isRight) {
                          cardStyle = "border-emerald-500 dark:border-emerald-600 bg-emerald-50/30 dark:bg-emerald-950/15 text-emerald-900 dark:text-emerald-350 font-bold ring-1 ring-emerald-500/10";
                        } else if (isChosen && !isRight) {
                          cardStyle = "border-red-405 dark:border-red-600 bg-red-50/30 dark:bg-red-950/15 text-red-900 dark:text-red-350 font-bold ring-1 ring-red-500/10";
                        }

                        return (
                          <div key={oIdx} className={`p-3.5 rounded-xl border flex items-center gap-3 text-xs md:text-sm transition-all hover:translate-x-0.5 duration-150 ${cardStyle}`}>
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xxs ${
                              isRight ? 'bg-emerald-500 text-white font-black' :
                              isChosen ? 'bg-red-500 text-white font-black' : 'border border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-500'
                            }`}>
                              {isRight ? '✓' : isChosen ? '✗' : String.fromCharCode(65 + oIdx)}
                            </div>
                            <span className="leading-relaxed">{option}</span>
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && q.explanation.trim() !== '' && (
                      <div className="mt-3 pl-9 text-xs font-semibold text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-900/40 p-3 rounded-xl border border-gray-100 dark:border-gray-850">
                        <strong className="text-indigo-650 dark:text-indigo-400">Solution Guide:</strong> {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Footer actions */}
        <div className="p-6 bg-gray-50 dark:bg-gray-900/40 border-t border-gray-150 dark:border-gray-900/40 flex flex-wrap gap-4 justify-center items-center">
          <Button 
            variant="outline" 
            onClick={() => navigate(`/student/subject/${result.subjectId}/tests`)}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            Practice More Papers
          </Button>

          {/* Retake logic: allow paid users to retake, prevent demo retakes */}
          {result.isDemo ? (
            <Button variant="outline" onClick={() => navigate(`/student/dashboard?unlock=${result.subjectId}`)}>
              Demo Completed — Unlock to Retake
            </Button>
          ) : (
            <Button
              variant="gradient"
              onClick={async () => {
                if (!currentUser) return navigate('/student/login');
                const hasAccess = await isUserSubscribedForSubject(currentUser.uid, result.subjectId);
                if (!hasAccess) return navigate(`/student/dashboard?unlock=${result.subjectId}`);
                // Allow immediate retake of the same test document
                navigate(`/student/test/${result.testId || test?.id}`);
              }}
              icon={<RefreshCw className="w-4 h-4" />}
            >
              Retake Test
            </Button>
          )}

          <Button 
            variant="gradient"
            onClick={() => navigate('/student/analytics')}
            icon={<TrendingUp className="w-4.5 h-4.5" />}
          >
            View Performance Diagnostics
          </Button>
        </div>

      </Card>

    </div>
  );
};

export default ResultPage;
