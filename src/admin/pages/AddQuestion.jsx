// Add Question Page
// Form to add new maths questions to Firestore (Single or Bulk Import)
import React, { useState } from 'react';
import { db } from '../../firebase/config';
import { collection, addDoc, doc, setDoc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import { getActiveSubjects } from '../services/subjectService';
import { logActivity } from '../../utils/auditLogger';

const AddQuestion = () => {
  const [activeTab, setActiveTab] = useState('single'); // 'single' or 'bulk'
  const [subjects, setSubjects] = useState([]);
  const [formData, setFormData] = useState({
    customId: '',
    subject: '',
    question: '',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    answer: '',
    topic: '',
    difficulty: 'easy',
    marks: 1,
    explanation: '',
    timerOverride: '',
    tags: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [bulkImportSubject, setBulkImportSubject] = useState('auto');
  const [previewQuestions, setPreviewQuestions] = useState([]); // Questions parsed from JSON awaiting review
  const [duplicateCount, setDuplicateCount] = useState(0); // Counter for skipped duplicate questions

  // Fetch subjects on load
  React.useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const data = await getActiveSubjects();
        setSubjects(data);
        if (data.length > 0) {
          setFormData(prev => ({ ...prev, subject: data[0].id }));
        }
      } catch (err) {
        console.error('Failed to fetch subjects:', err);
      }
    };
    fetchSubjects();
  }, []);

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle single question form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setLoading(true);

    // Validate form
    if (
      !formData.subject ||
      !formData.question ||
      !formData.optionA ||
      !formData.optionB ||
      !formData.optionC ||
      !formData.optionD ||
      !formData.answer ||
      !formData.topic
    ) {
      setError('Please fill in all required fields');
      setLoading(false);
      return;
    }

    // Validate answer is one of the options
    const options = [formData.optionA, formData.optionB, formData.optionC, formData.optionD];
    if (!options.includes(formData.answer)) {
      setError('Correct answer must be one of the options');
      setLoading(false);
      return;
    }

    try {
      // Validate Custom Doc ID uniqueness if provided
      if (formData.customId.trim()) {
        const docRef = doc(db, 'questions', formData.customId.trim());
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setError('Document ID already exists. Please enter a unique ID or leave empty to auto-generate.');
          setLoading(false);
          return;
        }
      }

      // Prepare question data
      const questionData = {
        subject: formData.subject,
        question: formData.question,
        options: [formData.optionA, formData.optionB, formData.optionC, formData.optionD],
        answer: formData.answer,
        difficulty: formData.difficulty,
        topic: formData.topic,
        marks: parseInt(formData.marks),
        explanation: formData.explanation.trim(),
        timerOverride: formData.timerOverride ? parseInt(formData.timerOverride) : 0,
        tags: formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        createdAt: new Date(),
      };

      // Add to Firestore
      if (formData.customId.trim()) {
        await setDoc(doc(db, 'questions', formData.customId.trim()), questionData);
      } else {
        await addDoc(collection(db, 'questions'), questionData);
      }

      // Show success message
      setSuccessMsg('Question added successfully!');
      setSuccess(true);
      
      // Log question creation
      await logActivity('Add Question', { 
        questionText: questionData.question, 
        difficulty: questionData.difficulty, 
        subject: questionData.subject 
      });

      // Reset form
      setFormData({
        customId: '',
        subject: subjects.length > 0 ? subjects[0].id : '',
        question: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        answer: '',
        topic: '',
        difficulty: 'easy',
        marks: 1,
        explanation: '',
        timerOverride: '',
        tags: '',
      });

      // Hide success message after 3 seconds
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError('Failed to add question. Please try again.');
      console.error('Error adding question:', err);
    } finally {
      setLoading(false);
    }
  };

  // Text normalization helper for high-performance duplicate comparison
  const normalizeText = (text) => {
    if (!text) return '';
    return text.toString().toLowerCase().replace(/\s+/g, ' ').trim();
  };

  // Custom robust, double-quote and newline compliant CSV parser
  const parseCSV = (text) => {
    const lines = [];
    let row = [""];
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      const next = text[i + 1];

      if (c === '"') {
        if (inQuotes && next === '"') {
          // Double quotes escape inside quoted field
          row[row.length - 1] += '"';
          i++;
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        row.push('');
      } else if ((c === '\r' || c === '\n') && !inQuotes) {
        if (c === '\r' && next === '\n') {
          i++;
        }
        lines.push(row);
        row = [''];
      } else {
        row[row.length - 1] += c;
      }
    }
    if (row.length > 1 || row[0] !== '') {
      lines.push(row);
    }
    return lines;
  };

  // Handle parsing, validation and high-performance O(1) duplicate checks when JSON or CSV is uploaded
  const handleBulkImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setError('');
    setSuccess(false);
    setLoading(true);
    setPreviewQuestions([]);
    setDuplicateCount(0);

    const isCSV = file.name.endsWith('.csv');

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        let importedData = [];

        if (isCSV) {
          const csvLines = parseCSV(event.target.result);
          if (csvLines.length < 2) {
            throw new Error('CSV file must have a header row and at least one data row.');
          }

          const headers = csvLines[0].map(h => h.trim().toLowerCase());

          // Helper to find column index from potential header names
          const getColIdx = (names) => {
            return headers.findIndex(h => names.includes(h));
          };

          const subjectIdx = getColIdx(['subject']);
          const questionIdx = getColIdx(['question', 'question text', 'questioncontent']);
          const optionAIdx = getColIdx(['optiona', 'option a', 'a']);
          const optionBIdx = getColIdx(['optionb', 'option b', 'b']);
          const optionCIdx = getColIdx(['optionc', 'option c', 'c']);
          const optionDIdx = getColIdx(['optiond', 'option d', 'd']);
          const answerIdx = getColIdx(['answer', 'correct answer', 'correctoption']);
          const difficultyIdx = getColIdx(['difficulty']);
          const topicIdx = getColIdx(['topic']);
          const marksIdx = getColIdx(['marks', 'mark']);
          const explanationIdx = getColIdx(['explanation', 'solution', 'solutionguide']);
          const timerOverrideIdx = getColIdx(['timeroverride', 'timer']);
          const tagsIdx = getColIdx(['tags']);

          if (questionIdx === -1 || optionAIdx === -1 || optionBIdx === -1 || optionCIdx === -1 || optionDIdx === -1 || answerIdx === -1) {
            throw new Error('CSV must contain headers for: question, optionA, optionB, optionC, optionD, and answer.');
          }

          for (let i = 1; i < csvLines.length; i++) {
            const row = csvLines[i];
            if (row.length < 5 || (row.length === 1 && row[0] === '')) continue; // Skip empty rows

            const question = row[questionIdx]?.trim() || '';
            if (!question) continue;

            const options = [
              row[optionAIdx]?.trim() || '',
              row[optionBIdx]?.trim() || '',
              row[optionCIdx]?.trim() || '',
              row[optionDIdx]?.trim() || ''
            ];

            importedData.push({
              subject: subjectIdx !== -1 ? row[subjectIdx]?.trim() : '',
              question,
              options,
              answer: row[answerIdx]?.trim() || '',
              difficulty: difficultyIdx !== -1 ? row[difficultyIdx]?.trim() || 'easy' : 'easy',
              topic: topicIdx !== -1 ? row[topicIdx]?.trim() || 'General' : 'General',
              marks: marksIdx !== -1 ? parseInt(row[marksIdx]) || 1 : 1,
              explanation: explanationIdx !== -1 ? row[explanationIdx]?.trim() || '' : '',
              timerOverride: timerOverrideIdx !== -1 ? parseInt(row[timerOverrideIdx]) || 0 : 0,
              tags: tagsIdx !== -1 ? row[tagsIdx] : ''
            });
          }
        } else {
          importedData = JSON.parse(event.target.result);
          if (!Array.isArray(importedData)) {
            throw new Error('Invalid format. The JSON file root must be an array of question objects.');
          }
        }

        if (importedData.length === 0) {
          throw new Error('The imported file contains no elements.');
        }

        // 1. Query Firestore for all existing questions to build O(1) lookup Set of active questions
        const questionsSnap = await getDocs(collection(db, 'questions'));
        const existingLookup = new Set();
        questionsSnap.forEach((doc) => {
          const qData = doc.data();
          if (qData.subject && qData.question) {
            const lookupKey = `${qData.subject}_${normalizeText(qData.question)}`;
            existingLookup.add(lookupKey);
          }
        });

        // 2. Pre-scan JSON to auto-detect and auto-create any new subjects if they don't exist yet
        let workingSubjects = [...subjects];
        if (bulkImportSubject === 'auto') {
          const uniqueSubjectsInImport = Array.from(
            new Set(importedData.map((q) => q.subject).filter(Boolean))
          );

          for (const rawSubject of uniqueSubjectsInImport) {
            const match = workingSubjects.find(
              (sub) =>
                sub.id.toLowerCase() === rawSubject.toLowerCase() ||
                sub.name.toLowerCase() === rawSubject.toLowerCase()
            );

            if (!match) {
              const safeCustomId = rawSubject.trim().toLowerCase().replace(/[^a-z0-9]/g, '_') || 'auto_subject';

              const newSubjectData = {
                name: rawSubject.trim(),
                description: `Auto-generated subject for ${rawSubject.trim()} questions`,
                icon: '📚',
                monthlyPrice: 0,
                yearlyPrice: 0,
                isFree: true,
                isActive: true,
                createdAt: new Date(),
              };

              const subjectDocRef = doc(db, 'subjects', safeCustomId);
              const subjectDocSnap = await getDoc(subjectDocRef);
              if (!subjectDocSnap.exists()) {
                await setDoc(subjectDocRef, newSubjectData);
              }

              workingSubjects.push({
                id: safeCustomId,
                ...newSubjectData,
              });
            }
          }

          setSubjects(workingSubjects);
        }

        // 3. Process, validate, and check for duplicates in parsed questions
        const parsedList = [];
        let duplicatesFound = 0;

        for (let i = 0; i < importedData.length; i++) {
          const q = importedData[i];
          const indexMsg = `at index ${i}`;

          if (!q.question) throw new Error(`Missing 'question' text ${indexMsg}.`);
          if (!q.answer) throw new Error(`Missing correct 'answer' ${indexMsg}.`);
          if (!q.topic) throw new Error(`Missing 'topic' name ${indexMsg}.`);
          if (!Array.isArray(q.options) || q.options.length !== 4) {
            throw new Error(`'options' must be a valid array with exactly 4 option strings ${indexMsg}.`);
          }
          if (!q.options.includes(q.answer)) {
            throw new Error(`Correct 'answer' value ("${q.answer}") must match one of the 4 strings inside the 'options' array ${indexMsg}.`);
          }

          // Determine target subject ID
          let resolvedSubjectId = '';
          let resolvedSubjectName = '';
          if (bulkImportSubject !== 'auto') {
            resolvedSubjectId = bulkImportSubject;
            resolvedSubjectName = workingSubjects.find(s => s.id === bulkImportSubject)?.name || 'Unknown';
          } else {
            if (!q.subject) {
              throw new Error(`Missing 'subject' ID/Name ${indexMsg}. Since "Auto-Detect" is active, each question must have a 'subject' property. Alternatively, select a target subject above to assign them automatically.`);
            }

            const matchedSubject = workingSubjects.find(
              (sub) =>
                sub.id.toLowerCase() === q.subject.toLowerCase() ||
                sub.name.toLowerCase() === q.subject.toLowerCase()
            );

            if (matchedSubject) {
              resolvedSubjectId = matchedSubject.id;
              resolvedSubjectName = matchedSubject.name;
            } else {
              throw new Error(`Could not resolve subject "${q.subject}" ${indexMsg} to an existing active subject ID or name.`);
            }
          }

          // Check for duplication in normalized lookup Set in O(1) time
          const lookupKey = `${resolvedSubjectId}_${normalizeText(q.question)}`;
          const isDuplicate = existingLookup.has(lookupKey);
          if (isDuplicate) {
            duplicatesFound++;
          }

          parsedList.push({
            subject: resolvedSubjectId,
            subjectName: resolvedSubjectName,
            question: q.question,
            options: q.options,
            answer: q.answer,
            difficulty: q.difficulty || 'easy',
            topic: q.topic,
            marks: Number(q.marks || 1),
            explanation: q.explanation || '',
            timerOverride: Number(q.timerOverride || 0),
            tags: Array.isArray(q.tags) ? q.tags : (q.tags ? q.tags.toString().split(',').map(t => t.trim()).filter(Boolean) : []),
            isDuplicate,
          });
        }

        setPreviewQuestions(parsedList);
        setDuplicateCount(duplicatesFound);
      } catch (err) {
        setError(`Import failed: ${err.message}`);
        console.error('Bulk import error:', err);
      } finally {
        setLoading(false);
        e.target.value = ''; // Clear file input
      }
    };

    reader.readAsText(file);
  };

  // Handle saving only unique questions to Firestore database, automatically rejecting duplicates
  const handleSaveBulkImport = async () => {
    setError('');
    setSuccess(false);
    setLoading(true);

    try {
      const uniqueQuestions = previewQuestions.filter((q) => !q.isDuplicate);

      if (uniqueQuestions.length === 0) {
        throw new Error('There are no unique new questions to upload.');
      }

      // Convert preview list schema to database layout
      const questionsToUpload = uniqueQuestions.map((q) => ({
        subject: q.subject,
        question: q.question,
        options: q.options,
        answer: q.answer,
        difficulty: q.difficulty,
        topic: q.topic,
        marks: q.marks,
        explanation: q.explanation || null,
        timerOverride: q.timerOverride || null,
        tags: q.tags || [],
        createdAt: new Date(),
      }));

      // Firestore batch operation (supports up to 500 operations per call)
      const batchCount = Math.ceil(questionsToUpload.length / 450);
      for (let batchIdx = 0; batchIdx < batchCount; batchIdx++) {
        const batch = writeBatch(db);
        const start = batchIdx * 450;
        const end = Math.min(start + 450, questionsToUpload.length);

        for (let i = start; i < end; i++) {
          const newDocRef = doc(collection(db, 'questions'));
          batch.set(newDocRef, questionsToUpload[i]);
        }
        await batch.commit();
      }

      setSuccessMsg(`🎉 Successfully imported ${questionsToUpload.length} questions! (Skipped ${duplicateCount} repeating duplicate questions)`);
      setSuccess(true);
      
      // Log bulk question import
      await logActivity('Add Question', { 
        count: questionsToUpload.length, 
        importType: 'bulk' 
      });
      
      setPreviewQuestions([]); // Clear preview state
      setDuplicateCount(0);
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      setError(`Failed to save questions: ${err.message}`);
      console.error('Error saving bulk questions:', err);
    } finally {
      setLoading(false);
    }
  };

  // Download example format template JSON
  const downloadTemplate = () => {
    const sampleSubject = subjects.length > 0 ? subjects[0].id : 'mathematics_major';
    const sampleTemplate = [
      {
        subject: sampleSubject,
        question: "In a right-angled triangle, if base = 3cm and perpendicular = 4cm, find the hypotenuse.",
        options: ["3cm", "4cm", "5cm", "6cm"],
        answer: "5cm",
        difficulty: "easy",
        topic: "Trigonometry"
      },
      {
        subject: sampleSubject,
        question: "Find the value of x if 3x - 12 = 18.",
        options: ["6", "10", "12", "15"],
        answer: "10",
        difficulty: "medium",
        topic: "Algebra"
      }
    ];

    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(sampleTemplate, null, 2));
    const downloadLink = document.createElement('a');
    downloadLink.setAttribute('href', dataUri);
    downloadLink.setAttribute('download', 'maths_questions_import_template.json');
    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
  };

  // Reset form
  const handleReset = () => {
    setFormData({
      customId: '',
      subject: subjects.length > 0 ? subjects[0].id : '',
      question: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      answer: '',
      topic: '',
      difficulty: 'easy',
      marks: 1,
    });
    setError('');
    setSuccess(false);
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        {/* Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Question Management</h2>
          <p className="text-gray-600">Create questions individually or import them in bulk using a structured JSON file or CSV file</p>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-gray-200 mb-8">
          <button
            onClick={() => { setActiveTab('single'); setError(''); setSuccess(false); }}
            className={`flex-1 py-4 text-center font-semibold text-sm border-b-2 transition-all ${activeTab === 'single'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            ✍️ Single Question Form
          </button>
          <button
            onClick={() => { setActiveTab('bulk'); setError(''); setSuccess(false); }}
            className={`flex-1 py-4 text-center font-semibold text-sm border-b-2 transition-all ${activeTab === 'bulk'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            📥 Bulk Import (JSON)
          </button>
        </div>

        {/* Success Alert */}
        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-green-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <p className="text-green-600 font-medium">{successMsg}</p>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start">
              <span className="mr-2 mt-0.5">⚠️</span>
              <p className="text-red-650 text-sm font-semibold">{error}</p>
            </div>
          </div>
        )}

        {/* TAB 1: Single Question creation */}
        {activeTab === 'single' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Custom Document ID */}
              <div>
                <label htmlFor="customId" className="block text-sm font-medium text-gray-700 mb-2">
                  Document ID <span className="text-gray-400 font-normal text-xs">(Optional - auto-generated if left empty)</span>
                </label>
                <input
                  type="text"
                  id="customId"
                  name="customId"
                  value={formData.customId}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  placeholder="e.g. maths_trig_q1"
                />
              </div>

              {/* Subject Dropdown */}
              <div>
                <label htmlFor="subject" className="block text-sm font-medium text-gray-700 mb-2">
                  Subject <span className="text-red-500">*</span>
                </label>
                <select
                  id="subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  required
                >
                  {subjects.length === 0 && <option value="">No active subjects</option>}
                  {subjects.map(sub => (
                    <option key={sub.id} value={sub.id}>{sub.name}</option>
                  ))}
                </select>
              </div>

              {/* Question Text */}
              <div>
                <label htmlFor="question" className="block text-sm font-medium text-gray-700 mb-2">
                  Question Text <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="question"
                  name="question"
                  value={formData.question}
                  onChange={handleChange}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition resize-none"
                  placeholder="Enter the question here..."
                  required
                />
              </div>

              {/* Options Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Option A */}
                <div>
                  <label htmlFor="optionA" className="block text-sm font-medium text-gray-700 mb-2">
                    Option A <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="optionA"
                    name="optionA"
                    value={formData.optionA}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    placeholder="Enter option A"
                    required
                  />
                </div>

                {/* Option B */}
                <div>
                  <label htmlFor="optionB" className="block text-sm font-medium text-gray-700 mb-2">
                    Option B <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="optionB"
                    name="optionB"
                    value={formData.optionB}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    placeholder="Enter option B"
                    required
                  />
                </div>

                {/* Option C */}
                <div>
                  <label htmlFor="optionC" className="block text-sm font-medium text-gray-700 mb-2">
                    Option C <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="optionC"
                    name="optionC"
                    value={formData.optionC}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    placeholder="Enter option C"
                    required
                  />
                </div>

                {/* Option D */}
                <div>
                  <label htmlFor="optionD" className="block text-sm font-medium text-gray-700 mb-2">
                    Option D <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="optionD"
                    name="optionD"
                    value={formData.optionD}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    placeholder="Enter option D"
                    required
                  />
                </div>
              </div>

              {/* Correct Answer */}
              <div>
                <label htmlFor="answer" className="block text-sm font-medium text-gray-700 mb-2">
                  Correct Answer <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="answer"
                  name="answer"
                  value={formData.answer}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  placeholder="Enter the correct answer (must match one of the options)"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  The correct answer must exactly match one of the options above
                </p>
              </div>

              {/* Topic and Difficulty */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Topic */}
                <div>
                  <label htmlFor="topic" className="block text-sm font-medium text-gray-700 mb-2">
                    Topic <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="topic"
                    name="topic"
                    value={formData.topic}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    placeholder="e.g., Multiplication, Algebra, Geometry"
                    required
                  />
                </div>

                {/* Difficulty */}
                <div>
                  <label htmlFor="difficulty" className="block text-sm font-medium text-gray-700 mb-2">
                    Difficulty <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="difficulty"
                    name="difficulty"
                    value={formData.difficulty}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    required
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              {/* Marks */}
              <div>
                <label htmlFor="marks" className="block text-sm font-medium text-gray-700 mb-2">
                  Marks <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  id="marks"
                  name="marks"
                  value={formData.marks}
                  onChange={handleChange}
                  min="1"
                  max="10"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  required
                />
              </div>

              {/* Explanation */}
              <div>
                <label htmlFor="explanation" className="block text-sm font-medium text-gray-700 mb-2">
                  Solution Explanation <span className="text-gray-400 font-normal text-xs">(Optional)</span>
                </label>
                <textarea
                  id="explanation"
                  name="explanation"
                  value={formData.explanation}
                  onChange={handleChange}
                  rows={3}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition resize-none font-sans"
                  placeholder="Enter detailed step-by-step solution guide steps..."
                />
              </div>

              {/* Timer Override & Tags Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Timer Override */}
                <div>
                  <label htmlFor="timerOverride" className="block text-sm font-medium text-gray-700 mb-2">
                    Timer Override (Seconds) <span className="text-gray-400 font-normal text-xs">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    id="timerOverride"
                    name="timerOverride"
                    value={formData.timerOverride}
                    onChange={handleChange}
                    min="0"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    placeholder="e.g. 120 (0 = default)"
                  />
                </div>

                {/* Tags */}
                <div>
                  <label htmlFor="tags" className="block text-sm font-medium text-gray-700 mb-2">
                    Tags <span className="text-gray-400 font-normal text-xs">(Comma-separated)</span>
                  </label>
                  <input
                    type="text"
                    id="tags"
                    name="tags"
                    value={formData.tags}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    placeholder="e.g. algebra, core, trigonometry"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 sm:space-x-4 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:flex-1 bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-300 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? 'Adding...' : 'Add Question'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  className="w-full sm:w-auto px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 focus:ring-4 focus:ring-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed text-center"
                >
                  Reset
                </button>
              </div>
            </form>

            {/* LIVE STUDENT VIEW PREVIEW */}
            <div className="border border-indigo-100 dark:border-gray-800 rounded-2xl p-6 bg-gray-50/50 dark:bg-gray-900/10 space-y-4 lg:sticky lg:top-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-650 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                  </span>
                  Live Student View Preview
                </span>
                <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 rounded text-[10px] font-bold uppercase">
                  {formData.difficulty.toUpperCase()}
                </span>
              </div>

              <div className="p-6 bg-white dark:bg-gray-950 rounded-xl border border-gray-150 dark:border-gray-850 shadow-sm space-y-4">
                <div className="flex items-start gap-2.5">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 text-xs font-black shrink-0">
                    1
                  </span>
                  <div className="space-y-2 w-full">
                    <h4 className="text-sm md:text-base font-bold text-gray-900 dark:text-white leading-relaxed break-words whitespace-pre-wrap">
                      {formData.question || 'What is the sum of 2 + 2?'}
                    </h4>

                    {formData.tags && (
                      <div className="flex flex-wrap gap-1">
                        {formData.tags.split(',').map((t, idx) => {
                          const tag = t.trim();
                          if (!tag) return null;
                          return (
                            <span key={idx} className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded text-[9px] font-bold">
                              #{tag}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 pl-8">
                  {[formData.optionA, formData.optionB, formData.optionC, formData.optionD].map((opt, oIdx) => {
                    const label = String.fromCharCode(65 + oIdx);
                    const isCorrect = formData.answer === opt && opt !== '';
                    return (
                      <div
                        key={oIdx}
                        className={`p-3 rounded-xl border text-xs md:text-sm flex items-center gap-3 transition-all duration-150 ${
                          isCorrect
                            ? 'border-emerald-500 bg-emerald-50/20 text-emerald-900 dark:text-emerald-300 font-bold shadow-sm'
                            : 'border-gray-250 dark:border-gray-800 bg-gray-50/30 dark:bg-gray-900/20 text-gray-650 dark:text-gray-405'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-xxs font-bold ${
                          isCorrect ? 'bg-emerald-500 text-white' : 'border border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-500'
                        }`}>
                          {isCorrect ? '✓' : label}
                        </div>
                        <span className="leading-relaxed break-words">{opt || `Option ${label}`}</span>
                      </div>
                    );
                  })}
                </div>

                {formData.explanation && formData.explanation.trim() !== '' && (
                  <div className="mt-3 pl-8 text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/40 p-3 rounded-xl border border-gray-150 dark:border-gray-850">
                    <strong className="text-indigo-650 dark:text-indigo-400">Solution Guide:</strong> {formData.explanation}
                  </div>
                )}
              </div>

              {formData.timerOverride && (
                <div className="p-3 bg-amber-50/40 dark:bg-amber-950/10 rounded-xl border border-amber-100/40 text-xxs text-amber-800 dark:text-amber-400 font-bold flex items-center gap-1.5">
                  ⏱️ Custom timer limit override: {formData.timerOverride} seconds for this question
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Bulk Import JSON or CSV */}
        {activeTab === 'bulk' && (
          <div className="space-y-6">
            {previewQuestions.length > 0 ? (
              /* INTERACTIVE IMPORT PREVIEW CONTAINER */
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="p-6 bg-indigo-50/50 border-b border-indigo-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-indigo-950">📋 Import Preview & Review</h3>
                    <p className="text-xs text-gray-650 mt-1">
                      Review parsed questions before publishing. Repeating duplicates will be skipped to prevent double entries.
                    </p>
                  </div>

                  {/* Status Badges */}
                  <div className="flex items-center space-x-3 shrink-0">
                    <span className="px-3 py-1.5 bg-green-50 text-green-700 text-xs font-bold rounded-lg border border-green-200">
                      Ready to Upload: {previewQuestions.length - duplicateCount}
                    </span>
                    {duplicateCount > 0 && (
                      <span className="px-3 py-1.5 bg-red-50 text-red-700 text-xs font-bold rounded-lg border border-red-200">
                        Duplicates (Skipped): {duplicateCount}
                      </span>
                    )}
                  </div>
                </div>

                {/* Question Preview Table */}
                <div className="overflow-x-auto max-h-[380px] overflow-y-auto border-b border-gray-150">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-gray-50 text-gray-700 sticky top-0 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 font-bold uppercase tracking-wider">Subject</th>
                        <th className="px-4 py-3 font-bold uppercase tracking-wider">Question Content</th>
                        <th className="px-4 py-3 font-bold uppercase tracking-wider">Topic</th>
                        <th className="px-4 py-3 font-bold uppercase tracking-wider text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-gray-700">
                      {previewQuestions.map((q, idx) => (
                        <tr key={idx} className={`hover:bg-gray-50/50 transition-colors ${q.isDuplicate ? 'bg-red-50/10' : ''}`}>
                          <td className="px-4 py-3 shrink-0">
                            <span className="bg-gray-100 px-2 py-1 rounded text-xxs font-bold text-gray-800 border border-gray-200 uppercase tracking-wider">
                              {q.subjectName || q.subject}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium text-gray-800 leading-relaxed max-w-sm truncate" title={q.question}>
                            {q.question}
                          </td>
                          <td className="px-4 py-3 text-gray-500 font-bold font-mono text-xxs tracking-wider uppercase shrink-0">
                            {q.topic}
                          </td>
                          <td className="px-4 py-3 text-center shrink-0">
                            {q.isDuplicate ? (
                              <span className="px-3 py-1.5 bg-red-100 text-red-800 font-extrabold rounded-full text-[10px] inline-block tracking-wide">
                                ⚠️ Duplicate (Skipped)
                              </span>
                            ) : (
                              <span className="px-3 py-1.5 bg-green-100 text-green-800 font-extrabold rounded-full text-[10px] inline-block tracking-wide">
                                ✅ Ready
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Import Footer Actions */}
                <div className="p-6 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => { setPreviewQuestions([]); setDuplicateCount(0); }}
                    disabled={loading}
                    className="w-full sm:w-auto px-5 py-3 bg-white border border-gray-300 text-gray-700 font-bold text-xs rounded-lg hover:bg-gray-50 transition-all shrink-0"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBulkImport}
                    disabled={loading || previewQuestions.length === duplicateCount}
                    className="w-full sm:w-auto px-5 py-3 bg-indigo-650 text-white font-bold text-xs rounded-lg hover:bg-indigo-750 transition-all shrink-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shadow-sm"
                  >
                    {loading ? (
                      'Uploading to database...'
                    ) : (
                      `🚀 Publish ${previewQuestions.length - duplicateCount} Unique Questions`
                    )}
                  </button>
                </div>
              </div>
            ) : (
              /* UPLOAD FORM PANEL AND SCHEMA INSTRUCTIONS */
              <>
                <div className="bg-indigo-50/50 rounded-xl border border-indigo-100 p-6">
                  <h3 className="text-lg font-bold text-indigo-950 mb-2">📂 Upload JSON or CSV File</h3>
                  <p className="text-sm text-gray-650 mb-4">
                    Instantly import dozens or hundreds of math questions directly into the system. Ensure your file matches the schema below.
                  </p>

                  {/* Subject Selection Override (Auto subject ID generation) */}
                  <div className="mb-6 bg-white p-4 rounded-xl border border-indigo-100 shadow-sm">
                    <label htmlFor="bulkImportSubject" className="block text-xs font-bold text-indigo-900 uppercase tracking-wider mb-2">
                      Target Subject (Auto-Assign ID)
                    </label>
                    <select
                      id="bulkImportSubject"
                      value={bulkImportSubject}
                      onChange={(e) => setBulkImportSubject(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    >
                      <option value="auto">✨ Auto-Detect Case-Insensitive (Match Import "subject" to ID/Name)</option>
                      {subjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          🎯 Auto-Generate ID: {sub.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-xxs text-gray-500 mt-2 leading-relaxed">
                      {bulkImportSubject === 'auto'
                        ? 'Matches the "subject" column/field in your file with the active database Subject Name or ID automatically.'
                        : 'Assigns the subject ID automatically to ALL imported questions. You do not even need to write the "subject" field in your CSV/JSON!'}
                    </p>
                  </div>

                  {/* Upload Input Area */}
                  <div className="flex flex-col items-center justify-center border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-white rounded-xl p-8 text-center transition-all cursor-pointer relative group">
                    <input
                      type="file"
                      accept=".json,.csv"
                      onChange={handleBulkImport}
                      disabled={loading}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                    />

                    {loading ? (
                      <div className="flex flex-col items-center space-y-3">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
                        <p className="text-sm text-gray-650 font-medium">Validating and matching questions to database...</p>
                      </div>
                    ) : (
                      <>
                        <span className="text-4xl mb-3 text-indigo-500 group-hover:scale-110 transition-transform">📄</span>
                        <p className="text-sm font-bold text-indigo-900">Click to upload or drag JSON or CSV file</p>
                        <p className="text-xs text-gray-500 mt-1">Requires valid JSON array file (.json) or Comma-separated CSV (.csv)</p>
                      </>
                    )}
                  </div>
                </div>

                {/* Template Downloader Section */}
                <div className="flex flex-col md:flex-row sm:items-center sm:justify-between p-5 bg-gray-50 rounded-xl border border-gray-150 gap-4">
                  <div>
                    <h4 className="text-sm font-bold text-gray-800">Need a template file?</h4>
                    <p className="text-xs text-gray-500">Download a pre-filled, perfectly formatted JSON or CSV question template.</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={downloadTemplate}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-750 text-white rounded-lg text-xs font-bold transition flex items-center justify-center shrink-0 w-full sm:w-auto"
                    >
                      📥 Download JSON Template
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const sampleSubject = subjects.length > 0 ? subjects[0].id : 'mathematics_major';
                        const csvContent = [
                          'subject,question,optionA,optionB,optionC,optionD,answer,difficulty,topic,marks,explanation,timerOverride,tags',
                          `"${sampleSubject}","In a right-angled triangle, if base = 3cm and perpendicular = 4cm, find the hypotenuse.","3cm","4cm","5cm","6cm","5cm","easy","Trigonometry",1,"Use Pythagorean theorem: 3^2 + 4^2 = 5^2",0,"geometry,right-angle"`,
                          `"${sampleSubject}","Find the value of x if 3x - 12 = 18.","6","10","12","15","10","medium","Algebra",1,"Add 12 to both sides, then divide by 3",0,"algebra,linear"`
                        ].join('\n');

                        const dataUri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent);
                        const downloadLink = document.createElement('a');
                        downloadLink.setAttribute('href', dataUri);
                        downloadLink.setAttribute('download', 'maths_questions_import_template.csv');
                        document.body.appendChild(downloadLink);
                        downloadLink.click();
                        downloadLink.remove();
                      }}
                      className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center shrink-0 w-full sm:w-auto"
                    >
                      📥 Download CSV Template
                    </button>
                  </div>
                </div>

                {/* Formatting Guide */}
                <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
                  <div className="p-4 bg-gray-50 border-b border-gray-200">
                    <h4 className="text-sm font-bold text-gray-800">📋 Format Schema Guidelines</h4>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div>
                        <h5 className="font-bold text-gray-700 uppercase mb-2">Required Fields / Headers:</h5>
                        <ul className="list-disc pl-4 space-y-1.5 text-gray-600">
                          <li><code className="text-indigo-600 font-bold">subject</code>: ID of the subject (e.g. <code className="bg-gray-100 px-1 rounded">mathematics_major</code>)</li>
                          <li><code className="text-indigo-600 font-bold">question</code>: Plain question content/instructions</li>
                          <li><code className="text-indigo-600 font-bold">optionA, optionB, optionC, optionD</code>: The 4 choice options</li>
                          <li><code className="text-indigo-600 font-bold">answer</code>: The exact text of the correct choice</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-bold text-gray-700 uppercase mb-2">Optional Fields / Headers:</h5>
                        <ul className="list-disc pl-4 space-y-1.5 text-gray-600">
                          <li><code className="text-indigo-600 font-bold">difficulty</code>: <code className="bg-gray-100 px-1 rounded">"easy"</code>, <code className="bg-gray-100 px-1 rounded">"medium"</code>, <code className="bg-gray-100 px-1 rounded">"hard"</code> (default: easy)</li>
                          <li><code className="text-indigo-600 font-bold">topic</code>: Maths subtopic name (e.g., Algebra)</li>
                          <li><code className="text-indigo-600 font-bold">explanation</code>: Detailed solutions</li>
                          <li><code className="text-indigo-600 font-bold">timerOverride</code>: Time limit override in seconds</li>
                          <li><code className="text-indigo-600 font-bold">tags</code>: Comma separated tags (e.g. trig, pythagorean)</li>
                        </ul>
                      </div>
                    </div>

                    <div className="border border-gray-150 rounded-lg p-4 bg-gray-950 text-gray-100 text-xs overflow-x-auto max-h-72 custom-scrollbar">
                      <pre className="font-mono">{`subject,question,optionA,optionB,optionC,optionD,answer,difficulty,topic,marks,explanation,timerOverride,tags
"${subjects.length > 0 ? subjects[0].id : 'mathematics_major'}","What is the result of 15 * 6?","75","90","105","120","90","easy","Multiplication",1,"Simple arithmetic",0,"math,multiplication"`}</pre>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
          </div>
    </div>
      );
};

      export default AddQuestion;
