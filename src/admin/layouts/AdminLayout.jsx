import React, { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  BookOpen,
  CreditCard,
  PlusCircle,
  HelpCircle,
  FileSpreadsheet,
  ClipboardList,
  Zap,
  GraduationCap,
  DollarSign,
  LineChart,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  ChevronRight,
  Database
} from 'lucide-react';

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const { currentUser, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const menuItems = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { name: 'Subjects', path: '/admin/subjects', icon: <BookOpen className="w-5 h-5" /> },

    { name: 'Add Question', path: '/admin/add-question', icon: <PlusCircle className="w-5 h-5" /> },
    { name: 'Manage Questions', path: '/admin/manage-questions', icon: <HelpCircle className="w-5 h-5" /> },
    { name: 'Create Test', path: '/admin/create-test', icon: <FileSpreadsheet className="w-5 h-5" /> },
    { name: 'Manage Tests', path: '/admin/manage-tests', icon: <ClipboardList className="w-5 h-5" /> },
    { name: 'Daily Challenges', path: '/admin/daily-challenges', icon: <Zap className="w-5 h-5" /> },
    { name: 'Students', path: '/admin/students', icon: <GraduationCap className="w-5 h-5" /> },
    { name: 'Subscriptions', path: '/admin/subscriptions', icon: <DollarSign className="w-5 h-5" /> },
    { name: 'Analytics', path: '/admin/analytics', icon: <LineChart className="w-5 h-5" /> },
    { name: 'Maintenance', path: '/admin/maintenance', icon: <Database className="w-5 h-5" /> },
  ];

  const handleLogout = async () => {
    const result = await logout();
    if (result.success) {
      navigate('/admin/login');
    }
  };

  const isActive = (path) => location.pathname === path;

  // Render breadcrumbs dynamically based on path
  const getBreadcrumbs = () => {
    const paths = location.pathname.split('/').filter(p => p && p !== 'admin');
    return (
      <div className="flex items-center space-x-1.5 text-xs font-semibold text-gray-400 dark:text-gray-500">
        <span className="hover:text-gray-650 dark:hover:text-gray-300 cursor-pointer">Admin</span>
        {paths.map((p, idx) => (
          <React.Fragment key={idx}>
            <ChevronRight className="w-3 h-3" />
            <span className={`capitalize ${idx === paths.length - 1 ? 'text-indigo-600 dark:text-indigo-400 font-bold' : ''}`}>
              {p.replace('-', ' ')}
            </span>
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex transition-colors duration-300">

      {/* Mobile backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar Panel */}
      <motion.div
        animate={{ width: collapsed ? 76 : 260 }}
        className={`fixed inset-y-0 left-0 z-40 bg-white dark:bg-gray-900 border-r border-gray-150 dark:border-gray-900/40 lg:static flex flex-col justify-between shrink-0 overflow-hidden transform lg:transform-none ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } transition-transform lg:transition-none duration-300`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="h-20 flex items-center justify-between px-6 border-b border-gray-150 dark:border-gray-900/40 shrink-0">
            {!collapsed && (
              <span className="text-xl font-black bg-gradient-to-r from-indigo-600 to-purple-650 bg-clip-text text-transparent flex items-center gap-2">
                <span>🎓</span> AdminPanel
              </span>
            )}
            {collapsed && (
              <span className="text-xl font-bold mx-auto text-indigo-600">🎓</span>
            )}
            
            {/* Collapse toggle (Laptops only) */}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="mt-6 px-3.5 space-y-1.5 flex-1 overflow-y-auto custom-scrollbar">
            {menuItems.map((item) => {
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`
                    flex items-center py-3 px-3.5 rounded-xl transition-all group relative
                    ${active
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-155'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/60 hover:text-gray-900 dark:hover:text-white'
                    }
                  `}
                  onClick={() => setSidebarOpen(false)}
                >
                  <div className={`${active ? 'text-white' : 'text-gray-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'} transition-colors`}>
                    {item.icon}
                  </div>
                  
                  {!collapsed && (
                    <span className="font-semibold text-sm ml-3.5 tracking-tight transition-opacity duration-200">
                      {item.name}
                    </span>
                  )}
                  
                  {collapsed && (
                    <div className="absolute left-18 scale-0 group-hover:scale-100 opacity-0 group-hover:opacity-100 bg-gray-950 text-white text-xs font-bold py-1.5 px-3 rounded-lg shadow-lg pointer-events-none transition-all z-50 whitespace-nowrap">
                      {item.name}
                    </div>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Info & Actions - Sticky at bottom */}
        <div className="p-4 border-t border-gray-150 dark:border-gray-900/40 space-y-3 shrink-0 bg-white dark:bg-gray-900">
          {/* Theme Switch & Logout */}
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={toggleTheme}
              className="flex-1 py-2 px-3 flex items-center justify-center rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-800/45 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-all border border-gray-100 dark:border-gray-800/40"
              title="Toggle Theme"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              onClick={handleLogout}
              className="flex-1 py-2 px-3 flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 text-red-650 hover:text-red-750 dark:text-red-400 transition-all border border-red-100/40 dark:border-red-950/30"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>

          {/* User Details */}
          {!collapsed && (
            <div className="flex items-center space-x-3.5 bg-gray-50 dark:bg-gray-800/25 p-3 rounded-xl border border-gray-100 dark:border-gray-800/40">
              <div className="w-10 h-10 bg-gradient-to-tr from-indigo-500 to-purple-650 rounded-xl flex items-center justify-center text-white font-bold uppercase shadow-inner">
                {currentUser?.email?.[0] || 'A'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-800 dark:text-gray-200 truncate">
                  {currentUser?.email?.split('@')[0]}
                </p>
                <p className="text-xxs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">
                  Admin
                </p>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">

        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 w-full bg-white/80 dark:bg-gray-950/80 backdrop-blur-xl border-b border-gray-200 dark:border-gray-800">
          <div className="h-14 sm:h-16 md:h-20 flex items-center justify-between px-3 sm:px-4 md:px-6 gap-2 min-w-0">

            <div className="flex items-center gap-4">
              {/* Mobile menu trigger */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <Menu className="w-6 h-6" />
              </button>

              {/* Breadcrumbs */}
              <div className="hidden sm:block min-w-0 truncate">
                {getBreadcrumbs()}
              </div>
              <p className="sm:hidden text-sm font-bold text-gray-800 dark:text-gray-200 truncate capitalize">
                {location.pathname.split('/').filter(Boolean).pop()?.replace(/-/g, ' ') || 'Admin'}
              </p>
            </div>

            {/* Quick stats / Date & Actions */}
            <div className="flex items-center space-x-4">
              <span className="hidden sm:inline text-sm font-semibold text-gray-550 dark:text-gray-400">
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>

              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
                title="Toggle Theme"
              >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              
              {/* Desktop & Mobile Top Actions for Admins */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 py-1.5 px-3 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all border border-transparent hover:border-red-100/40 dark:hover:border-red-950/30"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden xs:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Content Viewport */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-5 md:p-8">
          <div className="max-w-[1600px] mx-auto w-full min-w-0">
            <Outlet />
          </div>
        </main>
      </div>

    </div>
  );
};

export default AdminLayout;
