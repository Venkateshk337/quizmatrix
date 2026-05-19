import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import {
  Home,
  Trophy,
  Zap,
  BarChart3,
  LogOut,
  Sun,
  Moon,
  User,
  Flame,
  Award,
  BookOpen,
  Bookmark,
  Bell,
  Settings,
  CreditCard,
  ChevronDown,
  X,
  ShieldCheck,
  Check,
  Menu
} from 'lucide-react';

const StudentLayout = () => {
  const { logout, userData } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  // Navigation states
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const profileRef = useRef(null);
  const notificationRef = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Successfully logged out.');
      navigate('/login');
    } catch (error) {
      toast.error('Unable to logout. Please try again.');
    }
  };

  const navItems = [
    { name: 'Dashboard', path: '/student/dashboard', icon: <Home className="w-4 h-4" /> },
    { name: 'Tests', path: '/student/dashboard', icon: <BookOpen className="w-4 h-4" /> },
    { name: 'Leaderboard', path: '/student/leaderboard', icon: <Trophy className="w-4 h-4" /> },
    { name: 'Analytics', path: '/student/analytics', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  const isActive = (path) => {
    if (path === '/student/dashboard' && location.pathname !== '/student/dashboard') {
      return false;
    }
    return location.pathname.startsWith(path);
  };

  // Mock Notifications
  const [notifications, setNotifications] = useState([
    { id: 1, title: 'Daily Challenge Ready', desc: 'Test your skills with today\'s calculus problem.', read: false, time: '2 hours ago' },
    { id: 2, title: 'New Achievement!', desc: 'You unlocked the "Day 3 Streak" badge.', read: true, time: '1 day ago' },
    { id: 3, title: 'Weekly Assessment Live', desc: 'Mock Test #4 is now available for premium members.', read: false, time: '3 days ago' },
  ]);

  const markAllRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
    toast.success('All notifications marked as read.');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-950 dark:text-gray-150 flex flex-col transition-colors duration-300">
      
      {/* Sticky Header Navbar */}
      <header className="bg-white/85 dark:bg-gray-950/85 backdrop-blur-xl border-b border-gray-200/60 dark:border-gray-900/40 sticky top-0 z-50 w-full shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Left: Brand logo & name */}
          <div className="flex items-center gap-6 sm:gap-8">
            {/* Hamburger button for mobile */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-900/40 transition-colors md:hidden shrink-0"
              title="Open Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/student/dashboard" className="text-lg sm:text-xl font-extrabold bg-gradient-to-r from-indigo-650 via-purple-650 to-pink-650 bg-clip-text text-transparent flex items-center gap-2">
              <span className="text-xl sm:text-2xl">🎓</span> 
              <span className="tracking-tight">ApexPrep</span>
            </Link>
 
            {/* Center: Desktop Navigation Links */}
            <nav className="hidden md:flex items-center space-x-1">
              {navItems.map((item) => {
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    className={`
                      flex items-center gap-2 py-1.5 px-3 rounded-lg text-sm font-semibold transition-all duration-205
                      ${active
                        ? 'bg-indigo-50 dark:bg-indigo-950/45 text-indigo-655 dark:text-indigo-400'
                        : 'text-gray-550 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-900/30'
                      }
                    `}
                  >
                    {item.icon}
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Actions & User Dropdown */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            
            {/* Streak & Reward Points */}
            <div className="hidden lg:flex items-center gap-3 bg-gray-50/50 dark:bg-gray-900/40 py-1.5 px-3 rounded-xl border border-gray-200/50 dark:border-gray-900/40 text-xs font-bold">
              <div className="flex items-center text-orange-600 dark:text-orange-500 gap-1" title="Current streak">
                <Flame className="w-3.5 h-3.5 fill-current" />
                <span>{userData?.streakCount || 0} Days</span>
              </div>
              <div className="w-px h-3 bg-gray-200 dark:bg-gray-800" />
              <div className="flex items-center text-indigo-600 dark:text-indigo-400 gap-1" title="Reward points">
                <Award className="w-3.5 h-3.5" />
                <span>{userData?.rewardPoints || 0} pts</span>
              </div>
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-900/40 transition-colors hidden sm:block"
              title="Toggle Theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Bell with Badge */}
            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="p-2 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-900/40 transition-colors relative"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white dark:ring-gray-950 animate-pulse" />
                )}
              </button>

              {/* Notification Box */}
              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800 rounded-xl shadow-xl z-50 overflow-hidden py-1">
                  <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-gray-50/50 dark:bg-gray-900/50">
                    <span className="text-xs font-bold text-gray-800 dark:text-white">Notifications</span>
                    <button 
                      onClick={markAllRead}
                      className="text-xxs font-semibold text-indigo-650 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto custom-scrollbar">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-gray-450">
                        No new notifications.
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div 
                          key={n.id} 
                          className={`px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-850/60 border-b border-gray-50 dark:border-gray-850 last:border-none transition-colors ${!n.read ? 'bg-indigo-50/20 dark:bg-indigo-950/10' : ''}`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <span className={`text-xs font-bold ${!n.read ? 'text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400'}`}>
                              {n.title}
                            </span>
                            <span className="text-xxs text-gray-400 dark:text-gray-500 whitespace-nowrap">{n.time}</span>
                          </div>
                          <p className="text-xxs text-gray-450 dark:text-gray-400 mt-0.5 leading-relaxed">
                            {n.desc}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-900/40 transition-colors"
                title="My Account"
              >
                <div className="w-7 h-7 bg-gradient-to-tr from-indigo-500 via-purple-650 to-pink-500 rounded-lg flex items-center justify-center text-white text-xs font-bold shadow-inner">
                  {userData?.name?.[0]?.toUpperCase() || userData?.email?.[0]?.toUpperCase() || 'S'}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
              </button>

              {/* Profile Dropdown Content */}
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800 rounded-xl shadow-xl z-50 overflow-hidden py-1 animate-in fade-in slide-in-from-top-2 duration-150">
                  
                  {/* User Profile Header */}
                  <div className="px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50">
                    <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                      {userData?.name || 'Academic Student'}
                    </p>
                    <p className="text-xxs font-medium text-gray-450 dark:text-gray-500 truncate mt-0.5">
                      {userData?.email}
                    </p>
                  </div>

                  <div className="p-1">
                    <button
                      onClick={() => { setAccountModalOpen(true); setProfileOpen(false); }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-850 transition-colors"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>My Account</span>
                    </button>
                    
                    <Link
                      to="/student/subscription"
                      onClick={() => setProfileOpen(false)}
                      className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-850 transition-colors"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Subscription</span>
                    </Link>

                    <button
                      onClick={() => { setSettingsModalOpen(true); setProfileOpen(false); }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-850 transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Settings</span>
                    </button>

                    <div className="h-px bg-gray-100 dark:bg-gray-800 my-1" />

                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Direct Logout Icon - Always Visible, Proper Icon, Fixed Alignment */}
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/20 border border-transparent transition-colors flex items-center gap-1.5 font-bold text-xs shrink-0"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>

          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer Backdrop */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity duration-300 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Navigation Drawer */}
      <div 
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-850 shadow-2xl transition-transform duration-300 transform md:hidden flex flex-col justify-between ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="p-5 border-b border-gray-150 dark:border-gray-800 flex justify-between items-center bg-gray-50/50 dark:bg-gray-900/50">
          <div className="text-lg font-extrabold bg-gradient-to-r from-indigo-650 via-purple-650 to-pink-650 bg-clip-text text-transparent flex items-center gap-2">
            <span className="text-xl">🎓</span> 
            <span className="tracking-tight">ApexPrep</span>
          </div>
          <button 
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Close Drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Links */}
        <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          <div className="px-3 py-4 mb-4 bg-indigo-50/30 dark:bg-indigo-950/10 rounded-xl border border-indigo-100/30 dark:border-indigo-950/20">
            <p className="text-xxs text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider">Signed in as</p>
            <p className="text-xs font-bold text-gray-900 dark:text-white truncate mt-1">{userData?.name || 'Academic Student'}</p>
            <p className="text-xxs text-gray-455 dark:text-gray-500 truncate">{userData?.email}</p>
          </div>

          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`
                  flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-205
                  ${active
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 border-l-4 border-indigo-600'
                    : 'text-gray-600 dark:text-gray-450 hover:bg-gray-50 dark:hover:bg-gray-850 hover:text-gray-900 dark:hover:text-white'
                  }
                `}
              >
                {item.icon}
                <span>{item.name}</span>
              </Link>
            );
          })}

          <div className="h-px bg-gray-100 dark:bg-gray-850 my-4" />

          {/* Quick Profile Links */}
          <button
            onClick={() => { setAccountModalOpen(true); setMobileMenuOpen(false); }}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-450 hover:bg-gray-50 dark:hover:bg-gray-850 transition-colors"
          >
            <User className="w-4 h-4" />
            <span>My Account</span>
          </button>
          <Link
            to="/student/subscription"
            onClick={() => setMobileMenuOpen(false)}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-450 hover:bg-gray-50 dark:hover:bg-gray-850 transition-colors"
          >
            <CreditCard className="w-4 h-4" />
            <span>Subscription</span>
          </Link>
          <button
            onClick={() => { setSettingsModalOpen(true); setMobileMenuOpen(false); }}
            className="w-full flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-450 hover:bg-gray-50 dark:hover:bg-gray-850 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
        </div>

        {/* Drawer Footer */}
        <div className="p-4 border-t border-gray-150 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 space-y-3">
          <div className="flex justify-between items-center px-2">
            <span className="text-xs font-bold text-gray-500">Theme</span>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors"
              title="Toggle Theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <button
            onClick={() => { setMobileMenuOpen(false); handleLogout(); }}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/30 border border-red-200/50 dark:border-red-900/30 text-xs font-extrabold rounded-xl transition-all shadow-sm"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>
      {/* Main Responsive Viewport */}
      <main className="flex-1 w-full max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      {/* ACCOUNT MODAL */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 border border-gray-200 dark:border-gray-800 animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-1.5">
                <User className="w-5 h-5 text-indigo-650" /> Account Profile
              </h3>
              <button 
                onClick={() => setAccountModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center gap-4 bg-gray-50 dark:bg-gray-800/40 p-4 rounded-xl border border-gray-150 dark:border-gray-800">
                <div className="w-14 h-14 bg-gradient-to-tr from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center text-white text-xl font-bold">
                  {userData?.name?.[0]?.toUpperCase() || 'S'}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white">{userData?.name || 'Academic Student'}</h4>
                  <p className="text-xs text-gray-400 dark:text-gray-500 font-semibold">{userData?.email}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 dark:bg-gray-800/20 rounded-xl border border-gray-100 dark:border-gray-800/60">
                  <span className="text-xxs text-gray-400 dark:text-gray-500 uppercase font-bold tracking-wider">Attempted Tests</span>
                  <p className="text-base font-black text-gray-800 dark:text-white mt-0.5">{userData?.testsAttempted || 0}</p>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-800/20 rounded-xl border border-gray-100 dark:border-gray-800/60">
                  <span className="text-xxs text-gray-400 dark:text-gray-500 uppercase font-bold tracking-wider">Reward Points</span>
                  <p className="text-base font-black text-gray-800 dark:text-white mt-0.5">{userData?.rewardPoints || 0} pts</p>
                </div>
              </div>
            </div>
            
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setAccountModalOpen(false)}
                className="px-4 py-2 bg-indigo-605 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-lg"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 border border-gray-200 dark:border-gray-800 animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-1.5">
                <Settings className="w-5 h-5 text-indigo-650" /> Platform Settings
              </h3>
              <button 
                onClick={() => setSettingsModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 hover:bg-gray-50 dark:hover:bg-gray-850 rounded-xl transition-colors">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 dark:text-white">Push Notifications</h4>
                  <p className="text-[10px] text-gray-400 dark:text-gray-500 font-semibold mt-0.5">Receive reminders for daily challenges</p>
                </div>
                <div className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" defaultChecked />
                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-655 peer-checked:bg-indigo-600"></div>
                </div>
              </div>

              <div className="flex justify-between items-center p-3 hover:bg-gray-50 dark:hover:bg-gray-850 rounded-xl transition-colors">
                <div>
                  <h4 className="text-xs font-bold text-gray-800 dark:text-white">Weekly Strategy Email</h4>
                  <p className="text-[10px] text-gray-400 dark:text-gray-500 font-semibold mt-0.5">Receive personalized assessment strategy tips</p>
                </div>
                <div className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" />
                  <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-655 peer-checked:bg-indigo-600"></div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setSettingsModalOpen(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs font-bold rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  toast.success('Settings saved successfully.');
                  setSettingsModalOpen(false);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-lg"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default StudentLayout;
