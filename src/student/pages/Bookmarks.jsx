import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, documentId, query, collection, where, getDocs } from 'firebase/firestore';
import { getUserBookmarks, toggleBookmark } from '../services/bookmarkService';
import { Bookmark, Inbox, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react';
import Card from '../../components/shared/Card';
import Loader from '../../admin/components/Loader';
import Button from '../../components/shared/Button';

const Bookmarks = () => {
  const { currentUser } = useAuth();
  const [bookmarks, setBookmarks] = useState([]);
  const [questions, setQuestions] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    const fetchSavedQuestions = async () => {
      if (!currentUser) return;
      setLoading(true);
      try {
        const userMarks = await getUserBookmarks(currentUser.uid);
        setBookmarks(userMarks);

        if (userMarks.length > 0) {
          const qIds = userMarks.map(b => b.questionId);
          // Firestore 'in' queries only support up to 30 items. Batching if needed.
          const batches = [];
          for (let i = 0; i < qIds.length; i += 30) {
            batches.push(qIds.slice(i, i + 30));
          }

          let fetchedQuestions = {};
          for (const batch of batches) {
            const qQuery = query(collection(db, 'questions'), where(documentId(), 'in', batch));
            const qSnap = await getDocs(qQuery);
            qSnap.forEach(doc => {
              fetchedQuestions[doc.id] = { id: doc.id, ...doc.data() };
            });
          }
          setQuestions(fetchedQuestions);
        }
      } catch (error) {
        console.error("Error loading bookmarks:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSavedQuestions();
  }, [currentUser]);

  const handleRemoveBookmark = async (bookmarkId, e) => {
    e.stopPropagation();
    try {
      setBookmarks(prev => prev.filter(b => b.id !== bookmarkId));
      await toggleBookmark(currentUser.uid, null, null, bookmarkId);
    } catch (error) {
      console.error(error);
    }
  };

  if (loading) return <div className="p-12"><Loader text="Loading your saved questions..." /></div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
          <Bookmark className="w-6 h-6 fill-current" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Saved Questions</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm font-semibold mt-1">Review your bookmarked concepts.</p>
        </div>
      </div>

      {bookmarks.length === 0 ? (
        <Card className="p-16 text-center border-dashed border-2 border-gray-200 dark:border-gray-800 bg-gray-50/20 dark:bg-gray-900/10">
          <Inbox className="w-12 h-12 text-gray-350 dark:text-gray-650 mx-auto mb-4" />
          <h3 className="text-lg font-black text-gray-900 dark:text-white">No bookmarked questions available</h3>
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mt-2 max-w-sm mx-auto leading-relaxed">
            Click the bookmark icon during a mock test or review session to save challenging problems here for future practice.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {bookmarks.map(bookmark => {
            const q = questions[bookmark.questionId];
            if (!q) return null; // Question might have been deleted by admin
            const isExpanded = expandedId === bookmark.id;

            return (
              <Card key={bookmark.id} className="overflow-hidden border border-gray-150 dark:border-gray-800/60 transition-all hover:border-indigo-200">
                <div 
                  className="p-5 flex items-start gap-4 cursor-pointer bg-white dark:bg-gray-900"
                  onClick={() => setExpandedId(isExpanded ? null : bookmark.id)}
                >
                  <div className="mt-1">
                    <ChevronRight className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-90 text-indigo-500' : ''}`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start gap-4">
                      <h4 className="text-base font-bold text-gray-900 dark:text-white leading-relaxed line-clamp-2">
                        {q.question}
                      </h4>
                      <button 
                        onClick={(e) => handleRemoveBookmark(bookmark.id, e)}
                        className="p-2 -mt-2 -mr-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors shrink-0"
                        title="Remove Bookmark"
                      >
                        <Bookmark className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <span className={`px-2 py-0.5 text-xxs font-bold rounded-full uppercase border ${
                        q.difficulty === 'easy' ? 'bg-green-50 text-green-700 border-green-150' :
                        q.difficulty === 'medium' ? 'bg-yellow-50 text-yellow-700 border-yellow-150' :
                        'bg-red-50 text-red-700 border-red-150'
                      }`}>
                        {q.difficulty}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold text-gray-500 bg-gray-50 border border-gray-200 rounded-full">
                        Saved: {bookmark.savedAt ? new Date(bookmark.savedAt.toMillis()).toLocaleDateString() : 'Recently'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Expanded Answer Key */}
                {isExpanded && (
                  <div className="p-5 border-t border-gray-150 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/20">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                      {q.options.map((opt, i) => {
                        const isCorrect = opt === q.answer;
                        return (
                          <div key={i} className={`p-3 rounded-xl border flex items-center gap-3 text-sm ${
                            isCorrect 
                              ? 'border-emerald-500 bg-emerald-50/40 text-emerald-900 font-bold' 
                              : 'border-gray-200 bg-white text-gray-700'
                          }`}>
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xxs ${
                              isCorrect ? 'bg-emerald-500 text-white font-black' : 'border border-gray-300 text-gray-400'
                            }`}>
                              {isCorrect ? '✓' : String.fromCharCode(65 + i)}
                            </div>
                            <span className="leading-relaxed">{opt}</span>
                          </div>
                        );
                      })}
                    </div>
                    
                    {q.explanation && (
                      <div className="p-3 bg-white dark:bg-gray-900 rounded-xl border border-indigo-100 dark:border-indigo-950 text-xs text-gray-600 dark:text-gray-400 font-semibold flex gap-2">
                        <AlertCircle className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-indigo-900 dark:text-indigo-400 block mb-1">Explanation:</strong>
                          {q.explanation}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Bookmarks;
