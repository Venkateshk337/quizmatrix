import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { ShieldAlert, ArrowLeft, LogOut } from 'lucide-react';

const Unauthorized = () => {
  const { currentUser, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const handleBackToDashboard = () => {
    if (!currentUser) {
      navigate('/');
    } else if (isAdmin) {
      navigate('/admin/dashboard');
    } else {
      navigate('/student/dashboard');
    }
  };

  const handleLogoutAndLogin = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      toast.error('Failed to logout. Please reload the page.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      {/* Brand Logo Link */}
      <div className="absolute top-8 left-8">
        <Link to="/" className="text-xl font-black bg-gradient-to-r from-indigo-600 to-purple-650 bg-clip-text text-transparent">
          🎓 QuizMatrix
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <h2 className="text-3xl font-black text-gray-950 dark:text-white tracking-tight">
          Access Restricted
        </h2>
        <p className="mt-2 text-sm font-medium text-gray-500 dark:text-gray-400">
          You do not have permission to access this page.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="p-8 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-xl shadow-red-50/5 dark:shadow-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center space-y-6"
          >
            {/* Pulsing Shield Alert Badge */}
            <div className="relative">
              <div className="absolute inset-0 bg-red-100 dark:bg-red-950/40 rounded-full animate-ping opacity-75" />
              <div className="relative flex items-center justify-center p-5 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-full w-20 h-20 border border-red-100 dark:border-red-900/20">
                <ShieldAlert className="w-10 h-10" />
              </div>
            </div>

            {/* Explanatory Message */}
            <div className="text-center space-y-2">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Security Interceptor</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xs mx-auto leading-relaxed">
                This area of the platform is strictly isolated. Please return to your active student or administrative panel.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="w-full space-y-3 pt-2">
              <Button
                onClick={handleBackToDashboard}
                variant="gradient"
                fullWidth
                icon={<ArrowLeft className="w-4 h-4" />}
              >
                Back to Dashboard
              </Button>

              <Button
                onClick={handleLogoutAndLogin}
                variant="outline"
                fullWidth
                icon={<LogOut className="w-4 h-4" />}
              >
                Switch Account / Login
              </Button>
            </div>
          </motion.div>
        </Card>
      </div>
    </div>
  );
};

export default Unauthorized;
