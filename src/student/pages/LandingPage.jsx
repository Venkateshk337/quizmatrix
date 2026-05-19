import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getActiveSubjects } from '../../admin/services/subjectService';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { 
  BookOpen, 
  Award, 
  Zap, 
  TrendingUp, 
  ShieldCheck, 
  CheckCircle, 
  ChevronRight, 
  Menu, 
  X, 
  Lock, 
  Clock, 
  Check, 
  Sparkles,
  ArrowRight,
  HelpCircle,
  GraduationCap,
  Mail,
  Shield,
  Activity,
  Laptop
} from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Mock test question state for the interactive CSS illustration
  const [selectedMockOption, setSelectedMockOption] = useState(null);
  const [mockTimeLeft, setMockTimeLeft] = useState('14:48');

  // Fetch active learning subjects
  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const active = await getActiveSubjects();
        setSubjects(active);
      } catch (err) {
        console.error('Error fetching subjects:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSubjects();
  }, []);

  // Track page scroll to toggle sticky navbar classes
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll when mobile hamburger menu drawer is active
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Smooth scroll to element IDs
  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      const offset = 80; // Navbar height offset
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = element.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (err) {
      console.error('Error logging out:', err);
    }
  };

  // Re-architected Features
  const features = [
    {
      icon: <BookOpen className="w-5 h-5 text-indigo-600" />,
      title: 'Subject-wise Tests',
      desc: 'Expertly structured modules aligned perfectly with school curricula and standardized competitive exams.'
    },
    {
      icon: <Zap className="w-5 h-5 text-indigo-600" />,
      title: 'Instant Scoring',
      desc: 'Get immediate grade reports, question-by-question metrics, and detailed step-by-step solutions.'
    },
    {
      icon: <TrendingUp className="w-5 h-5 text-indigo-600" />,
      title: 'Performance Tracking',
      desc: 'Visualize accuracy patterns, historic progression curves, and identify specific conceptual weak points.'
    },
    {
      icon: <Lock className="w-5 h-5 text-indigo-600" />,
      title: 'Secure Accounts',
      desc: 'Rest easy with secure password authentication and Firebase database isolation for all student logs.'
    },
    {
      icon: <Award className="w-5 h-5 text-indigo-600" />,
      title: 'Leaderboard Rankings',
      desc: 'Stay motivated with friendly regional and national boards tracking streaks and top scores.'
    }
  ];

  // Trust Building Pillars
  const trustPillars = [
    {
      icon: <Shield className="w-6 h-6 text-indigo-600" />,
      title: 'Industry-Standard Security',
      desc: 'Your data is secured using modern Firebase SSL encryption, authenticated accounts, and robust database rules protecting private information.'
    },
    {
      icon: <CheckCircle className="w-6 h-6 text-indigo-600" />,
      title: 'Vetted Quality Assessments',
      desc: 'Every practice quiz is designed and verified by maths educators to guarantee accurate questions, logical explanations, and zero syllabus mismatches.'
    },
    {
      icon: <Laptop className="w-6 h-6 text-indigo-600" />,
      title: 'Distraction-Free UX',
      desc: 'We prioritize learning outcomes over clicks. You will never encounter third-party advertisements, intrusive banners, or manipulative gamification traps.'
    },
    {
      icon: <Activity className="w-6 h-6 text-indigo-600" />,
      title: 'Evidence-Based Learning',
      desc: 'Build continuous learning habits. Our platform measures progression through persistent attempt histories and streak indicators to improve long-term recall.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-indigo-500 selection:text-white transition-colors duration-300">
      
      {/* 1. Navigation Bar */}
      <header 
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled 
            ? 'bg-white/90 backdrop-blur-md shadow-sm border-b border-slate-100 py-3' 
            : 'bg-transparent py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          {/* Logo */}
          <Link 
            to="/" 
            className="flex items-center gap-2.5 text-xl font-bold text-slate-900 tracking-tight"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <div className="bg-indigo-600 text-white p-2 rounded-xl flex items-center justify-center shadow-sm">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span>QuizMatrix</span>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center space-x-8">
            <button 
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors"
            >
              Home
            </button>
            <button 
              onClick={() => scrollToSection('subjects')}
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors"
            >
              Subjects
            </button>
            <button 
              onClick={() => scrollToSection('features')}
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors"
            >
              Benefits
            </button>
            <button 
              onClick={() => scrollToSection('pricing')}
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors"
            >
              Pricing
            </button>
            <button 
              onClick={() => scrollToSection('about')}
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors"
            >
              About
            </button>
          </nav>

          {/* Desktop Auth CTAs */}
          <div className="hidden md:flex items-center gap-4">
            {currentUser ? (
              <>
                <Link to="/student/dashboard">
                  <Button variant="primary" size="sm" className="font-semibold px-4.5 py-2">
                    Dashboard
                  </Button>
                </Link>
                <button 
                  onClick={handleLogout}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 border border-slate-200 hover:border-slate-350 px-3.5 py-2 rounded-xl transition-all"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link 
                  to="/login" 
                  className="text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
                >
                  Sign In
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm" className="font-semibold shadow-sm px-4.5 py-2">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Hamburger Menu Toggle (Mobile) */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-600 hover:text-slate-900 focus:outline-none"
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden bg-white border-b border-slate-100 shadow-lg overflow-hidden"
            >
              <div className="px-4 pt-2 pb-6 space-y-3.5">
                <button
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-left py-2 text-sm font-semibold text-slate-700 hover:text-indigo-600"
                >
                  Home
                </button>
                <button
                  onClick={() => scrollToSection('subjects')}
                  className="block w-full text-left py-2 text-sm font-semibold text-slate-700 hover:text-indigo-600"
                >
                  Subjects
                </button>
                <button
                  onClick={() => scrollToSection('features')}
                  className="block w-full text-left py-2 text-sm font-semibold text-slate-700 hover:text-indigo-600"
                >
                  Benefits
                </button>
                <button
                  onClick={() => scrollToSection('pricing')}
                  className="block w-full text-left py-2 text-sm font-semibold text-slate-700 hover:text-indigo-600"
                >
                  Pricing
                </button>
                <button
                  onClick={() => scrollToSection('about')}
                  className="block w-full text-left py-2 text-sm font-semibold text-slate-700 hover:text-indigo-600"
                >
                  About
                </button>
                
                <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
                  {currentUser ? (
                    <>
                      <Link to="/student/dashboard" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="primary" fullWidth className="font-semibold text-center">
                          Dashboard
                        </Button>
                      </Link>
                      <Button variant="outline" fullWidth onClick={handleLogout} className="font-semibold text-center">
                        Sign Out
                      </Button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="outline" fullWidth className="font-semibold text-center">
                          Sign In
                        </Button>
                      </Link>
                      <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="primary" fullWidth className="font-semibold text-center shadow-sm">
                          Get Started
                        </Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* 2. Professional Hero Section */}
      <section className="relative pt-32 pb-20 md:pt-40 md:pb-28 lg:pb-36 overflow-hidden">
        {/* Subtle decorative mesh background without huge neon bubbles */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.03),transparent_40%)] pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            
            {/* Value Proposition Column */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 fill-indigo-200" />
                <span>Professional Online Testing Suite</span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[46px] font-extrabold tracking-tight text-slate-900 leading-tight">
                Practice Maths Tests & <br />
                <span className="text-indigo-600">Improve Your Score</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-650 max-w-xl mx-auto lg:mx-0 font-normal leading-relaxed">
                Track performance, compete fairly, and learn with structured assessments built by academic experts. Designed to build true knowledge, exam speed, and scoring confidence.
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-3">
                <Button 
                  variant="primary" 
                  size="lg" 
                  onClick={() => navigate(currentUser ? '/student/dashboard' : '/register')} 
                  className="font-semibold shadow-md shadow-indigo-100 dark:shadow-none"
                >
                  Start Test
                  <ChevronRight className="w-4 h-4 ml-1.5" />
                </Button>
                <Button 
                  variant="outline" 
                  size="lg" 
                  onClick={() => scrollToSection('features')}
                  className="font-semibold border-slate-250 hover:bg-slate-100/50"
                >
                  Learn More
                </Button>
              </div>

              {/* Secure Trust Indicators */}
              <div className="pt-6 flex flex-wrap justify-center lg:justify-start items-center gap-x-6 gap-y-3 border-t border-slate-200/60 max-w-lg mx-auto lg:mx-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <CheckCircle className="w-4 h-4 text-emerald-550 shrink-0" />
                  <span>No credit card required</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <CheckCircle className="w-4 h-4 text-emerald-550 shrink-0" />
                  <span>Aligned to competitive tests</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <CheckCircle className="w-4 h-4 text-emerald-550 shrink-0" />
                  <span>Secure student log isolation</span>
                </div>
              </div>
            </div>

            {/* High-Fidelity CSS Mockup Column */}
            <div className="lg:col-span-6 flex justify-center w-full">
              <div className="relative w-full max-w-xl bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-100/80 p-1 bg-gradient-to-b from-slate-50 to-white">
                
                {/* Browser top-bar frame */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-150">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-400" />
                    <div className="w-3 h-3 rounded-full bg-amber-400" />
                    <div className="w-3 h-3 rounded-full bg-emerald-400" />
                  </div>
                  <div className="w-7/12 py-1 bg-slate-100 rounded-md border border-slate-200/40 text-[10px] text-slate-400 text-center font-medium select-none truncate">
                    quizmatrix.com/test/algebra-1-mock
                  </div>
                  <div className="w-8" />
                </div>

                {/* Simulated Test Body */}
                <div className="p-5 sm:p-7 space-y-6">
                  {/* Test Header */}
                  <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-650 uppercase tracking-widest">Algebra I Assessment</span>
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">Linear Equations & Inequalities</h4>
                    </div>
                    
                    {/* Live Timer simulation */}
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-100 rounded-xl text-xs font-semibold select-none">
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{mockTimeLeft} remaining</span>
                    </div>
                  </div>

                  {/* Test Progress Info */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-500">
                      <span>Question 4 of 15</span>
                      <span className="text-indigo-600">26% Complete</span>
                    </div>
                    {/* Progress Bar Mock */}
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-600 rounded-full" style={{ width: '26.6%' }} />
                    </div>
                  </div>

                  {/* Active Question Box */}
                  <div className="p-4 bg-slate-50 border border-slate-150 rounded-2xl">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Question 4 (Single Choice)</span>
                    <p className="text-sm font-semibold text-slate-800 mt-1 leading-relaxed">
                      Solve for <span className="font-bold italic">x</span> in the following expression:
                    </p>
                    <div className="text-base font-bold text-slate-900 text-center py-2 bg-white rounded-xl border border-slate-100 my-2">
                      3x + 7 = 22
                    </div>
                  </div>

                  {/* Answer Choices */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      { key: 'A', value: 'x = 3' },
                      { key: 'B', value: 'x = 5' },
                      { key: 'C', value: 'x = 9' },
                      { key: 'D', value: 'x = 12' }
                    ].map((opt, index) => {
                      const isSelected = selectedMockOption === index;
                      return (
                        <button
                          key={opt.key}
                          onClick={() => setSelectedMockOption(index)}
                          className={`flex items-center justify-between p-3.5 rounded-xl border text-left transition-all ${
                            isSelected 
                              ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-500/20' 
                              : 'border-slate-200 hover:border-slate-350 hover:bg-slate-50/40 bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center ${
                              isSelected 
                                ? 'bg-indigo-600 text-white' 
                                : 'bg-slate-100 text-slate-500'
                            }`}>
                              {opt.key}
                            </span>
                            <span className="text-xs font-bold text-slate-700">{opt.value}</span>
                          </div>
                          {isSelected && (
                            <div className="w-4.5 h-4.5 rounded-full bg-indigo-600 flex items-center justify-center text-white shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Actions Simulation */}
                  <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                    <button className="text-xs font-bold text-slate-400 cursor-not-allowed" disabled>
                      Previous
                    </button>
                    <span className="text-xxs font-semibold text-slate-450 italic">Answers are autosaved</span>
                    <button 
                      onClick={() => {
                        setSelectedMockOption(null);
                        alert("Great! This is an interactive demo of our clean, premium testing interface.");
                      }}
                      className="px-4.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 shadow-sm transition-all"
                    >
                      <span>Submit Answer</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 3. Feature Section Redesign */}
      <section id="features" className="py-20 md:py-24 bg-white border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Designed for Measurable Learning Outcomes
            </h2>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed font-normal">
              A distraction-free, professional online testing space packed with utilities designed to help students, parents, and instructors track real progress.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feat, i) => (
              <div 
                key={i}
                className="bg-white border border-slate-150 rounded-2xl p-6.5 hover:border-slate-300 transition-all shadow-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-4">
                  {feat.icon}
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2 leading-snug">{feat.title}</h3>
                <p className="text-xs text-slate-550 leading-relaxed font-normal">{feat.desc}</p>
              </div>
            ))}
            
            {/* Sixth card placeholder filled with Call To Action for balance */}
            <div className="bg-gradient-to-br from-indigo-50 to-indigo-100/50 border border-indigo-100 rounded-2xl p-6.5 flex flex-col justify-between shadow-sm">
              <div className="space-y-2">
                <span className="text-xxs font-bold text-indigo-700 uppercase tracking-widest">Immediate Start</span>
                <h3 className="text-base font-bold text-slate-900 leading-snug">Ready to evaluate your mathematics baseline?</h3>
                <p className="text-xs text-slate-600 leading-relaxed font-normal">
                  Create an account in 30 seconds and access standard diagnostic worksheets free of charge.
                </p>
              </div>
              <button 
                onClick={() => navigate(currentUser ? '/student/dashboard' : '/register')}
                className="mt-6 flex items-center text-xs font-bold text-indigo-750 hover:text-indigo-900 gap-1.5 transition-all group"
              >
                <span>Initialize baseline attempt</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* 4. Active Learning Paths (Subjects) */}
      <section id="subjects" className="py-20 md:py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Active Learning Paths
            </h2>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed font-normal">
              Acquire absolute subject mastery through sequential mock challenges and standard chapter assessments.
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map(n => (
                <div key={n} className="p-6 h-48 bg-white border border-slate-150 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : subjects.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-150 max-w-xl mx-auto">
              <HelpCircle className="w-8 h-8 text-slate-350 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">No active subjects found</h3>
              <p className="text-xs text-slate-400 mt-1">Subjects are currently being added. Check back shortly!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {subjects.map((sub) => (
                <div 
                  key={sub.id}
                  className="bg-white border border-slate-200/80 rounded-2xl p-6.5 flex flex-col justify-between shadow-sm hover:border-slate-300 transition-all"
                >
                  <div className="space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="w-11 h-11 bg-indigo-50 dark:bg-indigo-950/20 rounded-xl flex items-center justify-center text-xl border border-indigo-100/40">
                        {sub.icon || '📚'}
                      </div>
                      <span className={`px-2.5 py-0.5 text-[9px] font-bold rounded-full border ${
                        sub.isFree 
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                          : 'bg-indigo-50 text-indigo-700 border-indigo-100'
                      } uppercase tracking-wider`}>
                        {sub.isFree ? 'Free Path' : 'Premium'}
                      </span>
                    </div>
                    
                    <div>
                      <h3 className="text-base font-bold text-slate-900 mb-1.5 leading-snug">{sub.name}</h3>
                      <p className="text-xs text-slate-500 font-normal line-clamp-3 leading-relaxed">
                        {sub.description || "Unlock focused, high-yield practice modules curated specifically for core syllabus mastery."}
                      </p>
                    </div>
                  </div>
                  
                  <div className="pt-6 mt-6 border-t border-slate-100">
                    <Button 
                      variant={sub.isFree ? "primary" : "secondary"} 
                      fullWidth 
                      onClick={() => navigate(currentUser ? '/student/dashboard' : '/register')} 
                      className="font-semibold text-xs py-2"
                    >
                      {sub.isFree ? 'Enroll Free' : 'Unlock Path'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>
      </section>

      {/* 5. Trust Building Section */}
      <section className="py-20 md:py-24 bg-white border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Why Parents and Educators Trust QuizMatrix
            </h2>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed font-normal">
              We focus strictly on building solid mathematics foundations and clean assessment habits, delivering absolute security and academic rigor.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {trustPillars.map((pillar, idx) => (
              <div key={idx} className="flex gap-4 items-start">
                <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center shrink-0">
                  {pillar.icon}
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-slate-900 leading-snug">{pillar.title}</h3>
                  <p className="text-xs text-slate-550 leading-relaxed font-normal">{pillar.desc}</p>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* 6. Subscription Preview Section */}
      <section id="pricing" className="py-20 md:py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Simple, Affordable Pricing
            </h2>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed font-normal">
              Access curated curricula immediately with no hidden setup fees. Change plans at any time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto gap-8 items-stretch">
            
            {/* Free Plan */}
            <div className="bg-white border border-slate-200 rounded-2xl p-7 sm:p-9 flex flex-col justify-between shadow-sm relative">
              <div className="space-y-6">
                <div>
                  <span className="text-xxs font-bold text-slate-400 uppercase tracking-widest">Baseline Path</span>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">Basic Plan</h3>
                  <p className="text-xs text-slate-500 mt-1">Ideal for evaluating skills and testing core features</p>
                </div>
                
                <div className="text-3xl font-extrabold text-slate-900">
                  ₹0 <span className="text-xs text-slate-400 font-bold">/ month</span>
                </div>
                
                <ul className="space-y-3.5 text-xs text-slate-600 font-medium">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-555 shrink-0" />
                    <span>Access all free subject diagnostic worksheets</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-555 shrink-0" />
                    <span>Participate in baseline daily challenges</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-555 shrink-0" />
                    <span>Standard dashboard scoring history</span>
                  </li>
                </ul>
              </div>

              <div className="pt-8">
                <Button 
                  variant="outline" 
                  fullWidth 
                  onClick={() => navigate(currentUser ? '/student/dashboard' : '/register')} 
                  className="font-semibold text-xs py-2.5 border-slate-250 hover:bg-slate-50"
                >
                  {currentUser ? 'Go to Dashboard' : 'Sign Up Free'}
                </Button>
              </div>
            </div>

            {/* Premium Subjects */}
            <div className="bg-white border-2 border-indigo-600 rounded-2xl p-7 sm:p-9 flex flex-col justify-between shadow-md relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-indigo-600 text-white font-bold text-[8px] px-3.5 py-1 uppercase tracking-widest shadow-sm rounded-bl-xl select-none">
                Academic Master
              </div>

              <div className="space-y-6">
                <div>
                  <span className="text-xxs font-bold text-indigo-700 uppercase tracking-widest">Complete Syllabus</span>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">Premium Access</h3>
                  <p className="text-xs text-slate-500 mt-1">Unlock absolute syllabus mastery and complete analytical guides</p>
                </div>
                
                <div className="text-3xl font-extrabold text-slate-900">
                  ₹199 <span className="text-xs text-slate-400 font-bold">/ subject / mo</span>
                </div>
                
                <ul className="space-y-3.5 text-xs text-slate-600 font-medium">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Limitless attempts on all premium subject tests</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Vetted expert solutions & logical chapter guides</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Detailed skill averages & accuracy analytics</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Streak retention & extra daily challenge tiers</span>
                  </li>
                </ul>
              </div>

              <div className="pt-8">
                <Button 
                  variant="primary" 
                  fullWidth 
                  onClick={() => navigate(currentUser ? '/student/dashboard' : '/register')} 
                  className="font-semibold text-xs py-2.5 shadow-sm"
                >
                  {currentUser ? 'Manage Subscriptions' : 'Subscribe Premium'}
                </Button>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 7. CTA / Ready Section */}
      <section className="relative bg-slate-900 text-white py-16 md:py-20 text-center overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,rgba(99,102,241,0.15),transparent_60%)] pointer-events-none" />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 relative z-10">
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">Ready to Perfect Your Score?</h2>
          <p className="text-slate-400 text-xs sm:text-sm max-w-xl mx-auto font-normal leading-relaxed">
            Create an account today and instantly unlock access to basic pathways, streak tracking, and baseline challenge points.
          </p>
          <div className="pt-2 flex justify-center">
            <Button 
              variant="gradient" 
              size="lg" 
              onClick={() => navigate(currentUser ? '/student/dashboard' : '/register')} 
              className="font-bold shadow-md bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 border-none text-white rounded-xl py-3 px-6 text-xs sm:text-sm"
            >
              Get Started for Free
            </Button>
          </div>
        </div>
      </section>

      {/* 8. Footer Redesign */}
      <footer id="about" className="bg-slate-950 text-slate-400 text-xs border-t border-slate-900/60 pt-16 pb-8 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
            
            {/* Column 1: Mission */}
            <div className="md:col-span-4 space-y-4">
              <Link 
                to="/" 
                className="flex items-center gap-2.5 text-base font-bold text-white tracking-tight"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <div className="bg-indigo-600 text-white p-1.5 rounded-lg flex items-center justify-center">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <span>QuizMatrix</span>
              </Link>
              <p className="text-slate-450 leading-relaxed font-normal">
                QuizMatrix is a dedicated academic mock assessment system focused on helping students build true concept retention, assessment agility, and exam-room confidence.
              </p>
            </div>

            {/* Column 2: Quick Links */}
            <div className="md:col-span-2 space-y-3.5">
              <h4 className="text-xxs font-bold uppercase tracking-widest text-slate-200">Navigation</h4>
              <ul className="space-y-2.5">
                <li>
                  <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-white transition-colors text-left font-medium">
                    Home
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('subjects')} className="hover:text-white transition-colors text-left font-medium">
                    Subjects
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('features')} className="hover:text-white transition-colors text-left font-medium">
                    Benefits
                  </button>
                </li>
                <li>
                  <button onClick={() => scrollToSection('pricing')} className="hover:text-white transition-colors text-left font-medium">
                    Pricing
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Contact Details */}
            <div className="md:col-span-3 space-y-3.5">
              <h4 className="text-xxs font-bold uppercase tracking-widest text-slate-200">Contact Support</h4>
              <ul className="space-y-2.5 text-slate-450">
                <li className="flex items-center gap-2 font-medium">
                  <Mail className="w-4 h-4 text-indigo-500 shrink-0" />
                  <a href="mailto:support@quizmatrix.com" className="hover:text-white transition-colors">
                    support@quizmatrix.com
                  </a>
                </li>
                <li className="text-[10px] font-normal leading-relaxed text-slate-500">
                  Active Response Windows:<br />
                  Monday — Friday: 9:00 AM – 6:00 PM
                </li>
              </ul>
            </div>

            {/* Column 4: Compliance Placeholders */}
            <div className="md:col-span-3 space-y-3.5">
              <h4 className="text-xxs font-bold uppercase tracking-widest text-slate-200">Compliance & Legal</h4>
              <ul className="space-y-2.5 font-medium">
                <li>
                  <a href="#privacy" className="hover:text-white transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#terms" className="hover:text-white transition-colors">
                    Terms of Service
                  </a>
                </li>
                <li>
                  <a href="#honor-code" className="hover:text-white transition-colors">
                    Academic Honor Code
                  </a>
                </li>
              </ul>
            </div>

          </div>

          {/* Bottom Border block with social and copyright */}
          <div className="pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4">
            
            {/* Copyright Statement */}
            <p className="text-[10px] text-slate-500 font-normal">
              © {new Date().getFullYear()} QuizMatrix Platform. Curated for educational and baseline diagnostic purposes.
            </p>

            {/* Social Icons */}
            <div className="flex items-center gap-4">
              <a href="#twitter" aria-label="Twitter Support" className="text-slate-500 hover:text-white transition-colors">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
              </a>
              <a href="#linkedin" aria-label="LinkedIn Profile" className="text-slate-500 hover:text-white transition-colors">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
              </a>
              <a href="#youtube" aria-label="YouTube Channel" className="text-slate-500 hover:text-white transition-colors">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.507a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.507 9.388.507 9.388.507s7.518 0 9.388-.507a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
              </a>
              <a href="#github" aria-label="GitHub Repository" className="text-slate-500 hover:text-white transition-colors">
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
                </svg>
              </a>
            </div>

          </div>

        </div>
      </footer>

    </div>
  );
};

export default LandingPage;
