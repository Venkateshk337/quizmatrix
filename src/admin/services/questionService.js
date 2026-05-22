import { db } from '../../firebase/config';
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import { invalidateQuestionPoolCache } from '../../services/questionPoolService';

const POOLS = 'questionPools';
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const CHUNK_SIZE = 150;

const chunkDocId = (subjectId, difficulty, index) => `${subjectId}_${difficulty}_${index}`;
const metaDocId = (subjectId) => `${subjectId}_meta`;

const loadChunks = async (subjectId) => {
  const pool = { easy: [], medium: [], hard: [], version: 1, isDeleted: false };
  const metaSnap = await getDoc(doc(db, POOLS, metaDocId(subjectId)));
  if (metaSnap.exists()) {
    pool.version = metaSnap.data().version || 1;
    pool.isDeleted = metaSnap.data().isDeleted === true;
  }

  const chunkSnap = await getDocs(query(
    collection(db, POOLS),
    where('subjectId', '==', subjectId),
    where('type', '==', 'chunk')
  ));

  if (!chunkSnap.empty) {
    chunkSnap.forEach((d) => {
      const data = d.data();
      if (pool[data.difficulty] && Array.isArray(data.questions)) {
        pool[data.difficulty].push(...data.questions);
      }
    });
    return pool;
  }

  const legacy = await getDoc(doc(db, POOLS, subjectId));
  if (legacy.exists()) {
    const data = legacy.data();
    pool.easy = data.easy || [];
    pool.medium = data.medium || [];
    pool.hard = data.hard || [];
    pool.version = data.version || 1;
  }
  return pool;
};

const persistChunks = async (subjectId, pool) => {
  const metaSnap = await getDoc(doc(db, POOLS, metaDocId(subjectId)));
  const nextVersion = (metaSnap.exists() ? (metaSnap.data().version || 1) : 0) + 1;

  const existing = await getDocs(query(
    collection(db, POOLS),
    where('subjectId', '==', subjectId),
    where('type', '==', 'chunk')
  ));
  await Promise.all(existing.docs.map((d) => deleteDoc(d.ref)));

  for (const difficulty of DIFFICULTIES) {
    const questions = pool[difficulty] || [];
    let chunkIndex = 1;
    for (let i = 0; i < questions.length; i += CHUNK_SIZE) {
      const slice = questions.slice(i, i + CHUNK_SIZE);
      await setDoc(doc(db, POOLS, chunkDocId(subjectId, difficulty, chunkIndex)), {
        type: 'chunk',
        subjectId,
        difficulty,
        chunkIndex,
        questions: slice,
        version: nextVersion,
        updatedAt: new Date().toISOString(),
      });
      chunkIndex++;
    }
  }

  await setDoc(doc(db, POOLS, metaDocId(subjectId)), {
    type: 'meta',
    subjectId,
    version: nextVersion,
    isDeleted: false,
    updatedAt: new Date().toISOString(),
  }, { merge: true });

  invalidateQuestionPoolCache(subjectId);
};

export const getAllQuestions = async () => {
  try {
    const metaSnap = await getDocs(query(collection(db, POOLS), where('type', '==', 'meta')));
    let allQuestions = [];
    for (const metaDoc of metaSnap.docs) {
      const subjectId = metaDoc.data().subjectId || metaDoc.id.replace(/_meta$/, '');
      const pool = await loadChunks(subjectId);
      allQuestions = [...allQuestions, ...pool.easy, ...pool.medium, ...pool.hard].map((q) => ({
        ...q,
        subject: q.subject || subjectId,
      }));
    }
    return allQuestions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    console.error('Error fetching questions:', error);
    return [];
  }
};

export const getQuestionsBySubject = async (subjectId) => {
  try {
    const pool = await loadChunks(subjectId);
    return [...pool.easy, ...pool.medium, ...pool.hard].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    console.error('Error fetching questions by subject:', error);
    return [];
  }
};

export const createQuestion = async (questionData) => {
  try {
    const { subject, difficulty } = questionData;
    const diff = DIFFICULTIES.includes(difficulty) ? difficulty : 'medium';
    const newQuestion = {
      ...questionData,
      id: questionData.id || `Q_${Date.now()}${Math.random().toString(36).substr(2, 5)}`,
      subject,
      difficulty: diff,
      createdAt: new Date().toISOString(),
    };

    const pool = await loadChunks(subject);
    pool[diff].push(newQuestion);
    await persistChunks(subject, pool);
    return newQuestion;
  } catch (error) {
    console.error('Error creating question:', error);
    throw new Error('Failed to create question');
  }
};

export const updateQuestion = async (questionId, questionData) => {
  try {
    const subject = questionData.subject;
    const pool = await loadChunks(subject);
    let updated = false;

    DIFFICULTIES.forEach((diff) => {
      const idx = pool[diff].findIndex((q) => q.id === questionId);
      if (idx !== -1) {
        const nextDiff = DIFFICULTIES.includes(questionData.difficulty)
          ? questionData.difficulty
          : diff;
        const merged = { ...pool[diff][idx], ...questionData, difficulty: nextDiff };
        pool[diff].splice(idx, 1);
        pool[nextDiff].push(merged);
        updated = true;
      }
    });

    if (!updated) throw new Error('Question not found');
    await persistChunks(subject, pool);
  } catch (error) {
    console.error('Error updating question:', error);
    throw new Error('Failed to update question');
  }
};

export const deleteQuestion = async (questionId) => {
  try {
    const metaSnap = await getDocs(query(collection(db, POOLS), where('type', '==', 'meta')));
    for (const metaDoc of metaSnap.docs) {
      const subjectId = metaDoc.data().subjectId;
      const pool = await loadChunks(subjectId);
      let changed = false;
      DIFFICULTIES.forEach((diff) => {
        const before = pool[diff].length;
        pool[diff] = pool[diff].filter((q) => q.id !== questionId);
        if (pool[diff].length !== before) changed = true;
      });
      if (changed) {
        await persistChunks(subjectId, pool);
        return;
      }
    }
  } catch (error) {
    console.error('Error deleting question:', error);
    throw new Error('Failed to delete question');
  }
};

export const rebuildQuestionPool = async (subjectId) => {
  const pool = await loadChunks(subjectId);
  await persistChunks(subjectId, pool);
};

export const bulkDeleteQuestions = async (questionIds) => {
  if (!questionIds?.length) return;

  const idSet = new Set(questionIds);
  try {
    const metaSnap = await getDocs(query(collection(db, POOLS), where('type', '==', 'meta')));
    const persistTasks = [];

    for (const metaDoc of metaSnap.docs) {
      const subjectId = metaDoc.data().subjectId;
      const pool = await loadChunks(subjectId);
      let changed = false;

      DIFFICULTIES.forEach((diff) => {
        const before = pool[diff].length;
        pool[diff] = pool[diff].filter((q) => !idSet.has(q.id));
        if (pool[diff].length !== before) changed = true;
      });

      if (changed) {
        persistTasks.push(persistChunks(subjectId, pool));
      }
    }

    await Promise.all(persistTasks);
  } catch (error) {
    console.error('Error bulk deleting questions:', error);
    throw new Error('Failed to delete questions');
  }
};

export const searchQuestions = async (searchTerm) => {
  const allQs = await getAllQuestions();
  return allQs.filter((q) =>
    (q.question && q.question.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (q.topic && q.topic.toLowerCase().includes(searchTerm.toLowerCase()))
  );
};
