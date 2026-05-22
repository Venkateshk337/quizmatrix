import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebase/config';
import { collection, addDoc, getDocs, getDoc, updateDoc, doc } from 'firebase/firestore';
import { 
  getAllSubjects, 
  createSubject, 
  updateSubject, 
  deleteSubject 
} from '../services/subjectService';
import ToastNotification from '../components/ToastNotification';
import ConfirmModal from '../components/ConfirmModal';
import Loader from '../components/Loader';
import SearchBar from '../components/SearchBar';

const Subjects = () => {
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState([]);
  const [filteredSubjects, setFilteredSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [currentSubject, setCurrentSubject] = useState({
    customId: '',
    name: '',
    description: '',
    icon: '📚',
    image: '',
    monthlyPrice: 0,
    threeMonthPrice: 0,
    isFree: false,
    isActive: true,
    metaTitle: '',
    metaDescription: ''
  });

  // Toast & Confirm Modal states
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [confirmModal, setConfirmModal] = useState({ show: false, subjectId: null, subjectName: '' });

  // Sample Test compulsory prompt states
  const [createdSubjectInfo, setCreatedSubjectInfo] = useState(null);
  const [showSampleTestPrompt, setShowSampleTestPrompt] = useState(false);
  const [generatingSample, setGeneratingSample] = useState(false);

  // Missing sample test warning states
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningSubject, setWarningSubject] = useState(null);
  const [linkTestId, setLinkTestId] = useState('');
  const [linking, setLinking] = useState(false);

  const handleLinkExistingTest = async () => {
    if (!linkTestId.trim() || !warningSubject) return;
    setLinking(true);
    try {
      const testRef = doc(db, 'tests', linkTestId.trim());
      const testSnap = await getDoc(testRef);
      if (!testSnap.exists()) {
        showToast('Test with this Document ID does not exist.', 'error');
        return;
      }

      const testData = testSnap.data();
      if (testData.subject !== warningSubject.id) {
        showToast(`This test belongs to a different subject (${testData.subjectName || testData.subject})`, 'error');
        return;
      }

      await updateDoc(testRef, {
        isSample: true
      });

      showToast('Successfully linked test as Free Sample Test!', 'success');
      setShowWarningModal(false);
      setLinkTestId('');
      fetchSubjects();
    } catch (err) {
      console.error(err);
      showToast('Failed to link test document.', 'error');
    } finally {
      setLinking(false);
    }
  };

  // Fetch subjects
  useEffect(() => {
    fetchSubjects();
  }, []);

  const fetchSubjects = async () => {
    try {
      setLoading(true);
      const data = await getAllSubjects();
      
      // Query tests to check which subjects have a sample test
      const testsSnapshot = await getDocs(collection(db, 'tests'));
      const subjectsWithSample = new Set();
      testsSnapshot.forEach(docSnap => {
        const testData = docSnap.data();
        if (testData.isSample === true || testData.testName?.toLowerCase().includes('sample')) {
          subjectsWithSample.add(testData.subject);
        }
      });

      const enrichedSubjects = data.map(sub => ({
        ...sub,
        hasSampleTest: subjectsWithSample.has(sub.id)
      }));

      setSubjects(enrichedSubjects);
      setFilteredSubjects(enrichedSubjects);
    } catch (error) {
      console.error(error);
      showToast('Failed to fetch subjects', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Search functionality
  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredSubjects(subjects);
    } else {
      const lowercasedTerm = searchTerm.toLowerCase();
      const filtered = subjects.filter(
        (sub) =>
          sub.name.toLowerCase().includes(lowercasedTerm) ||
          sub.description.toLowerCase().includes(lowercasedTerm)
      );
      setFilteredSubjects(filtered);
    }
  }, [searchTerm, subjects]);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const handleOpenModal = (mode, subject = null) => {
    setModalMode(mode);
    if (mode === 'edit' && subject) {
      setCurrentSubject({ 
        ...subject, 
        customId: subject.id,
        image: subject.image || '',
        metaTitle: subject.metaTitle || '',
        metaDescription: subject.metaDescription || ''
      });
    } else {
      setCurrentSubject({
        customId: '',
        name: '',
        description: '',
        icon: '📚',
        image: '',
        monthlyPrice: 0,
        threeMonthPrice: 0,
        isFree: false,
        isActive: true,
        metaTitle: '',
        metaDescription: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleSaveSubject = async (e) => {
    e.preventDefault();
    if (!currentSubject.name || !currentSubject.description) {
      showToast('Please fill all required fields', 'error');
      return;
    }

    try {
      setLoading(true);
      const { customId, ...subjectData } = currentSubject;
      if (modalMode === 'add') {
        const result = await createSubject(subjectData, customId);
        const newSubjectId = result.id;
        
        // Save created subject details for the compulsory sample test creation
        setCreatedSubjectInfo({
          id: newSubjectId,
          name: subjectData.name
        });
        setIsModalOpen(false);
        setShowSampleTestPrompt(true);
        showToast('Subject created successfully');
      } else {
        await updateSubject(currentSubject.id, subjectData);
        showToast('Subject updated successfully');
        setIsModalOpen(false);
      }
      fetchSubjects();
    } catch (error) {
      showToast(error.message, 'error');
      setLoading(false);
    }
  };

  const handleAutoGenerateSampleTest = async (subjectObj = null) => {
    const activeSub = subjectObj || createdSubjectInfo;
    if (!activeSub) return;
    setGeneratingSample(true);
    try {
      const subjectId = activeSub.id;
      const subjectName = activeSub.name;

      // 1. Create 5 compulsory sample questions for this subject
      const mockQuestions = [
        {
          subject: subjectId,
          question: `What is the primary study focus of ${subjectName}?`,
          options: ["Core foundational theories", "Historical timelines only", "Advanced industry jargon", "Random trivia concepts"],
          answer: "Core foundational theories",
          difficulty: "easy",
          topic: "Introduction",
          marks: 1
        },
        {
          subject: subjectId,
          question: `Which of the following is a key fundamental principle in ${subjectName}?`,
          options: ["Critical logical analysis", "Memorizing facts without understanding", "Ignoring data patterns", "Guesswork algorithms"],
          answer: "Critical logical analysis",
          difficulty: "easy",
          topic: "Core Principles",
          marks: 1
        },
        {
          subject: subjectId,
          question: `Why is starting with a sample assessment highly beneficial in ${subjectName}?`,
          options: ["To establish baseline understanding and diagnose skills", "To bypass learning entirely", "To receive a final grade instantly", "It has no learning value"],
          answer: "To establish baseline understanding and diagnose skills",
          difficulty: "easy",
          topic: "Diagnostic Review",
          marks: 1
        },
        {
          subject: subjectId,
          question: `What is the most effective study pattern for mastering topics in ${subjectName}?`,
          options: ["Active recall and spaced mock assessment practice", "Cramming the night before", "Reading textbooks passively", "Avoiding mock quizzes"],
          answer: "Active recall and spaced mock assessment practice",
          difficulty: "easy",
          topic: "Methodology",
          marks: 1
        },
        {
          subject: subjectId,
          question: `Which cognitive skill is most exercised during solving mock assessments in ${subjectName}?`,
          options: ["Application and problem solving", "Passive daydreaming", "Repetitive typing speed", "Speed-skimming texts"],
          answer: "Application and problem solving",
          difficulty: "easy",
          topic: "Skill Application",
          marks: 1
        }
      ];

      const { createQuestion } = await import('../services/questionService');
      const questionIds = [];
      for (const q of mockQuestions) {
        const created = await createQuestion(q);
        questionIds.push(created.id);
      }

      // 2. Create the Sample Test in tests collection with isSample: true
      const sampleTestData = {
        testName: "Sample Test",
        subject: subjectId,
        duration: 10,
        difficulty: "easy",
        questionIds: questionIds,
        totalMarks: 5,
        totalQuestions: 5,
        isSample: true,
        createdAt: new Date()
      };

      await addDoc(collection(db, 'tests'), sampleTestData);
      
      showToast('Compulsory 5-question Sample Test generated successfully!', 'success');
      setShowSampleTestPrompt(false);
      fetchSubjects();
    } catch (err) {
      console.error("Error generating sample test:", err);
      showToast('Failed to auto-generate sample test.', 'error');
    } finally {
      setGeneratingSample(false);
    }
  };

  const handleDeleteSubject = async () => {
    try {
      setLoading(true);
      await deleteSubject(confirmModal.subjectId);
      showToast('Subject deleted successfully');
      fetchSubjects();
    } catch (error) {
      showToast('Failed to delete subject', 'error');
      setLoading(false);
    } finally {
      setConfirmModal({ show: false, subjectId: null, subjectName: '' });
    }
  };

  const toggleSubjectStatus = async (subject) => {
    try {
      setLoading(true);
      await updateSubject(subject.id, { ...subject, isActive: !subject.isActive });
      showToast(`Subject ${!subject.isActive ? 'enabled' : 'disabled'} successfully`);
      fetchSubjects();
    } catch (error) {
      showToast('Failed to update subject status', 'error');
      setLoading(false);
    }
  };

  if (loading && subjects.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-center">
        <h1 className="text-2xl font-bold text-gray-800">Subject Management</h1>
        <button
          onClick={() => handleOpenModal('add')}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center w-full sm:w-auto"
        >
          <span className="mr-2">➕</span> Add Subject
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <SearchBar
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            placeholder="Search subjects..."
          />
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-700 text-sm border-b">
                <th className="p-4 font-semibold">Icon</th>
                <th className="p-4 font-semibold">Name</th>
                <th className="p-4 font-semibold">Description</th>
                <th className="p-4 font-semibold">Pricing</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSubjects.length > 0 ? (
                filteredSubjects.map((subject) => (
                  <tr key={subject.id} className="border-b hover:bg-gray-50 transition-colors">
                    <td className="p-4 text-2xl">{subject.icon}</td>
                    <td className="p-4 font-medium text-gray-800">
                      <div>{subject.name}</div>
                      {!subject.hasSampleTest && (
                        <button
                          onClick={() => {
                            setWarningSubject(subject);
                            setShowWarningModal(true);
                          }}
                          className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-100 hover:bg-amber-100/50 text-[10px] font-black transition animate-pulse"
                          title="Click to configure sample test"
                        >
                          ⚠️ Missing Free Sample Test
                        </button>
                      )}
                    </td>
                    <td className="p-4 text-gray-600 text-sm max-w-xs truncate">{subject.description}</td>
                    <td className="p-4 text-sm">
                      {subject.isFree ? (
                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">Free</span>
                      ) : (
                        <div className="text-gray-600">
                          <div>₹{subject.monthlyPrice}/mo</div>
                          <div className="text-xs">₹{subject.threeMonthPrice}/3mo</div>
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => toggleSubjectStatus(subject)}
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          subject.isActive 
                            ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        } transition-colors`}
                      >
                        {subject.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center space-x-2">
                        <button
                          onClick={() => handleOpenModal('edit', subject)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => setConfirmModal({ show: true, subjectId: subject.id, subjectName: subject.name })}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-gray-500">
                    No subjects found. Add a new subject to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50 shrink-0">
              <h3 className="text-xl font-bold text-gray-800">
                {modalMode === 'add' ? 'Add New Subject' : 'Edit Subject'}
              </h3>
              <button onClick={handleCloseModal} className="text-gray-500 hover:text-gray-700">
                ✖️
              </button>
            </div>
            
            <form onSubmit={handleSaveSubject} className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
              {modalMode === 'add' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Document ID <span className="text-gray-400 font-normal text-xs">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={currentSubject.customId || ''}
                    onChange={(e) => setCurrentSubject({...currentSubject, customId: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g. mathematics_major"
                  />
                </div>
              )}

              <div className="flex space-x-4">
                <div className="w-1/4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Icon</label>
                  <input
                    type="text"
                    required
                    value={currentSubject.icon}
                    onChange={(e) => setCurrentSubject({...currentSubject, icon: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-center text-xl"
                  />
                </div>
                <div className="w-3/4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                  <input
                    type="text"
                    required
                    value={currentSubject.name}
                    onChange={(e) => setCurrentSubject({...currentSubject, name: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="e.g. Mathematics"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  required
                  value={currentSubject.description}
                  onChange={(e) => setCurrentSubject({...currentSubject, description: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  rows="3"
                  placeholder="Short description of the subject"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject Image</label>
                <div className="space-y-2">
                  <div className="flex items-center space-x-3">
                    <label className="px-3 py-1.5 bg-gray-55 hover:bg-gray-100 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 cursor-pointer transition">
                      Upload File
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setCurrentSubject(prev => ({ ...prev, image: reader.result }));
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                    <span className="text-xs text-gray-500">Or enter URL below</span>
                  </div>
                  <input
                    type="text"
                    value={currentSubject.image || ''}
                    onChange={(e) => setCurrentSubject({...currentSubject, image: e.target.value})}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-xs"
                    placeholder="https://example.com/image.png or base64 data"
                  />
                  {currentSubject.image && (
                    <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-gray-200 mt-2 bg-gray-50 flex items-center justify-center">
                      <img src={currentSubject.image} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setCurrentSubject(prev => ({ ...prev, image: '' }))}
                        className="absolute top-0 right-0 bg-red-650 text-white rounded-full p-0.5 text-[8px] hover:bg-red-700 font-bold"
                        title="Remove image"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center space-x-2 py-2 border-t border-gray-100">
                <input
                  type="checkbox"
                  id="isFree"
                  checked={currentSubject.isFree}
                  onChange={(e) => setCurrentSubject({...currentSubject, isFree: e.target.checked})}
                  className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <label htmlFor="isFree" className="text-sm font-medium text-gray-700">
                  Make this subject Free
                </label>
              </div>

              {!currentSubject.isFree && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Monthly Price (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={currentSubject.monthlyPrice}
                      onChange={(e) => setCurrentSubject({...currentSubject, monthlyPrice: Number(e.target.value)})}
                      className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">3 Months Price (₹)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={currentSubject.threeMonthPrice}
                      onChange={(e) => setCurrentSubject({...currentSubject, threeMonthPrice: Number(e.target.value)})}
                      className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}

              <div className="border-t border-gray-150 pt-3">
                <details className="group">
                  <summary className="flex justify-between items-center font-semibold text-sm text-gray-700 cursor-pointer select-none">
                    <span>SEO Metadata (Optional)</span>
                    <span className="transition group-open:rotate-180 text-xs">▼</span>
                  </summary>
                  <div className="space-y-3 mt-3 animate-in fade-in duration-200">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-650 mb-1">Meta Title</label>
                      <input
                        type="text"
                        value={currentSubject.metaTitle || ''}
                        onChange={(e) => setCurrentSubject({...currentSubject, metaTitle: e.target.value})}
                        className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-xs"
                        placeholder="e.g. Master Algebra with Free Mock Tests"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-650 mb-1">Meta Description</label>
                      <textarea
                        value={currentSubject.metaDescription || ''}
                        onChange={(e) => setCurrentSubject({...currentSubject, metaDescription: e.target.value})}
                        className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-xs"
                        rows="2"
                        placeholder="Short summary describing the subject syllabus and tests"
                      />
                    </div>
                  </div>
                </details>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast.show && (
        <ToastNotification
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ show: false, message: '', type: 'success' })}
        />
      )}

      {/* Compulsory Sample Test Creation Prompt Modal */}
      {showSampleTestPrompt && (
        <div className="fixed inset-0 bg-black bg-opacity-65 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-gray-100 overflow-hidden transform scale-100 transition-all duration-300">
            <div className="p-8 text-center space-y-6">
              {/* Premium Animated Icon */}
              <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center text-3xl mx-auto shadow-inner border border-indigo-100/50">
                🎁
              </div>
              
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-gray-900 leading-tight">
                  Compulsory Sample Test Needed
                </h3>
                <p className="text-gray-600 text-sm font-medium max-w-sm mx-auto">
                  Every active subject requires a **5-question Free Sample Test** so students can preview and try assessments before subscribing.
                </p>
              </div>

              {/* Subject Info Label */}
              <div className="bg-indigo-50/50 border border-indigo-100/30 rounded-xl p-4 max-w-md mx-auto">
                <span className="text-xs font-bold text-indigo-500 uppercase tracking-wider block mb-1">NEW SUBJECT</span>
                <span className="text-lg font-black text-indigo-950">{createdSubjectInfo?.name}</span>
              </div>

              {/* Actions Grid */}
              <div className="flex flex-col gap-3 pt-4">
                <button
                  onClick={() => handleAutoGenerateSampleTest()}
                  disabled={generatingSample}
                  className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-indigo-200/50 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {generatingSample ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      Generating Sample Test...
                    </>
                  ) : (
                    <>⚡ Auto-Generate 5-Question Sample Test</>
                  )}
                </button>
                
                <button
                  onClick={() => {
                    setShowSampleTestPrompt(false);
                    navigate(`/admin/create-test?subject=${createdSubjectInfo?.id}&sample=true`);
                  }}
                  disabled={generatingSample}
                  className="w-full py-3.5 border-2 border-gray-200 hover:border-indigo-600 hover:bg-indigo-50/20 text-gray-700 hover:text-indigo-600 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  ✍️ Create Sample Test Manually
                </button>

                <button
                  onClick={() => setShowSampleTestPrompt(false)}
                  disabled={generatingSample}
                  className="w-full py-3.5 bg-gray-150 hover:bg-gray-200 text-gray-700 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  ⏭️ Skip & Configure Later
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {confirmModal.show && (
        <ConfirmModal
          isOpen={confirmModal.show}
          onClose={() => setConfirmModal({ show: false, subjectId: null, subjectName: '' })}
          onConfirm={handleDeleteSubject}
          title="Delete Subject"
          message={`Are you sure you want to delete "${confirmModal.subjectName}"? This action cannot be undone.`}
        />
      )}
      {/* Missing Sample Test Warning Modal */}
      {showWarningModal && warningSubject && (
        <div className="fixed inset-0 bg-black bg-opacity-65 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-gray-100 overflow-hidden animate-fadeIn">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50 shrink-0">
              <div>
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                  <span>⚠️</span> Missing Free Sample Test
                </h3>
                <p className="text-xs text-gray-500 mt-1">Configure a trial paper for {warningSubject.name}</p>
              </div>
              <button 
                onClick={() => {
                  setShowWarningModal(false);
                  setLinkTestId('');
                  setWarningSubject(null);
                }} 
                className="text-gray-500 hover:text-gray-700 font-bold"
              >
                ✖️
              </button>
            </div>

            <div className="p-8 space-y-6 overflow-y-auto max-h-[70vh]">
              <p className="text-gray-600 text-sm font-medium leading-relaxed">
                Students must try a sample assessment before unlocking or subscribing to <strong>{warningSubject.name}</strong>. Choose one of the following methods to resolve this warning:
              </p>

              {/* Method 1: Auto-generate */}
              <div className="p-4 bg-indigo-50/50 border border-indigo-100/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-black text-indigo-950">⚡ Method 1: Quick Auto-Generate</h4>
                  <p className="text-xxs font-semibold text-gray-500 max-w-xs">Create a standard 5-question Free trial paper instantly.</p>
                </div>
                <button
                  onClick={async () => {
                    await handleAutoGenerateSampleTest(warningSubject);
                    setShowWarningModal(false);
                    setWarningSubject(null);
                  }}
                  disabled={generatingSample}
                  className="px-3.5 py-2 bg-indigo-650 hover:bg-indigo-700 text-white text-xs font-black rounded-lg transition shrink-0 shadow-md hover:shadow-indigo-100"
                >
                  Auto-Generate
                </button>
              </div>

              {/* Method 2: Manual Create */}
              <div className="p-4 bg-emerald-50/50 border border-emerald-100/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-black text-emerald-950">✍️ Method 2: Create Test Normally</h4>
                  <p className="text-xxs font-semibold text-gray-500 max-w-xs">Navigate to the Test Builder to design a custom sample test.</p>
                </div>
                <button
                  onClick={() => {
                    setShowWarningModal(false);
                    navigate(`/admin/create-test?subject=${warningSubject.id}&sample=true`);
                  }}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg transition shrink-0 shadow-md hover:shadow-emerald-100"
                >
                  Create Custom
                </button>
              </div>

              {/* Method 3: Link Document ID */}
              <div className="p-4 bg-gray-50 border rounded-2xl space-y-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-black text-gray-800">🔗 Method 3: Link Existing by Doc ID</h4>
                  <p className="text-xxs font-semibold text-gray-500">Provide the Document ID of an existing test to configure it as the Free Sample Test.</p>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={linkTestId}
                    onChange={(e) => setLinkTestId(e.target.value)}
                    placeholder="Enter Test Document ID (e.g. X3Yp5uWOQme9YpvqSmRt)"
                    className="flex-1 p-2 border border-gray-300 rounded-lg text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                  />
                  <button
                    onClick={handleLinkExistingTest}
                    disabled={linking || !linkTestId.trim()}
                    className="px-3.5 py-2 bg-gray-850 hover:bg-gray-900 text-white text-xs font-bold rounded-lg transition shrink-0 disabled:opacity-50"
                  >
                    {linking ? 'Linking...' : 'Link Test'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Subjects;
