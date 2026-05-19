import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { db } from '../../firebase/config';
import { doc, setDoc } from 'firebase/firestore';
import Input from '../../components/shared/Input';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { User, Mail, Lock, UserPlus } from 'lucide-react';

const StudentRegister = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    
    // Trim input fields
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    
    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      toast.error('All fields are required.');
      return;
    }
    
    // Email regex validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      toast.error('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      toast.error('Password must contain at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setLoading(true);
    
    try {
      const result = await register(trimmedName, trimmedEmail, password);
      
      if (result.success) {
        toast.success('Account successfully created. Verification email sent!');
        navigate('/verify-email');
      } else {
        // Map common Firebase errors to professional error messages
        let friendlyError = result.error || 'Registration failed';
        if (result.error?.includes('auth/email-already-in-use') || result.error?.includes('email-already-in-use')) {
          friendlyError = 'An account already exists with this email.';
        } else if (result.error?.includes('auth/invalid-email') || result.error?.includes('invalid-email')) {
          friendlyError = 'Please enter a valid email address.';
        } else if (result.error?.includes('auth/weak-password') || result.error?.includes('weak-password')) {
          friendlyError = 'Password must contain at least 8 characters.';
        } else if (result.error?.includes('network') || result.error?.includes('connection')) {
          friendlyError = 'Connection issue detected. Please try again.';
        }
        toast.error(friendlyError);
      }
    } catch (error) {
      toast.error('An error occurred during registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300 relative">
      <div className="relative mb-8 sm:absolute sm:top-8 sm:left-8 text-center sm:text-left shrink-0">
        <Link to="/" className="text-xl font-black bg-gradient-to-r from-indigo-600 to-purple-650 bg-clip-text text-transparent">
          🎓 QuizMatrix
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <span className="text-4xl">🚀</span>
        <h2 className="mt-2 text-3xl font-black text-gray-950 dark:text-white tracking-tight">
          Create Your Account
        </h2>
        <p className="mt-2 text-sm font-medium text-gray-500 dark:text-gray-400">
          Join the platform and start practicing today.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="p-8 bg-white dark:bg-gray-900 border-gray-150 dark:border-gray-900/40 shadow-xl shadow-indigo-50/10">
          <form className="space-y-4" onSubmit={handleRegister}>
            <Input
              label="Full Name"
              id="name"
              type="text"
              required
              placeholder="Alex Johnson"
              value={name}
              onChange={(e) => setName(e.target.value)}
              icon={<User className="w-4.5 h-4.5 text-gray-400" />}
            />

            <Input
              label="Email Address"
              id="email"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Mail className="w-4.5 h-4.5 text-gray-400" />}
            />

            <Input
              label="Password"
              id="password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={<Lock className="w-4.5 h-4.5 text-gray-400" />}
            />

            <Input
              label="Confirm Password"
              id="confirmPassword"
              type="password"
              required
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              icon={<Lock className="w-4.5 h-4.5 text-gray-400" />}
            />

            <Button
              type="submit"
              variant="gradient"
              fullWidth
              isLoading={loading}
              icon={<UserPlus className="w-4.5 h-4.5" />}
            >
              Sign Up
            </Button>
          </form>

          <div className="mt-6 border-t border-gray-100 dark:border-gray-800/60 pt-6 text-center">
            <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
              Already have an account?{' '}
              <Link
                to="/login"
                className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-350 font-bold transition-colors"
              >
                Sign in instead
              </Link>
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default StudentRegister;
