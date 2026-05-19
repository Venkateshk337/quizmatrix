import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase/config';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { Shield, Clock, AlertTriangle, CheckCircle2, Crown, Receipt, ArrowRight } from 'lucide-react';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import Loader from '../../admin/components/Loader';
import { getUserSubscription } from '../services/studentService';

const SubscriptionDashboard = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  
  const [subscription, setSubscription] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!currentUser) return;
      
      try {
        // Fetch Active Subscription
        const activeSub = await getUserSubscription(currentUser.uid);
        setSubscription(activeSub);

        // Fetch Payment History
        const q = query(
          collection(db, 'payments'),
          where('uid', '==', currentUser.uid),
          orderBy('timestamp', 'desc')
        );
        const pSnap = await getDocs(q);
        const pData = pSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setPayments(pData);
        
      } catch (error) {
        console.error('Error fetching subscription data:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchDashboardData();
  }, [currentUser]);

  const calculateDaysRemaining = (expiryDateString) => {
    const expiry = new Date(expiryDateString);
    const now = new Date();
    const diffTime = expiry - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  if (loading) return <div className="p-12"><Loader text="Loading Subscription Details..." /></div>;

  const daysRemaining = subscription ? calculateDaysRemaining(subscription.expiryDate) : 0;
  const isExpired = subscription && daysRemaining === 0;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Subscription Hub</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Manage your academic access, billing, and plans.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Status Column */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Active Plan Card */}
          <Card className={`relative overflow-hidden border-2 ${
            !subscription || isExpired 
              ? 'border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20' 
              : 'border-indigo-500 shadow-xl shadow-indigo-500/10'
          }`}>
            {subscription && !isExpired && (
              <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-indigo-500 to-purple-500" />
            )}
            
            <div className="p-8">
              {!subscription ? (
                <div className="flex flex-col items-center justify-center text-center py-8">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-500 rounded-full flex items-center justify-center mb-4">
                    <Shield className="w-8 h-8" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No Active Subscription</h2>
                  <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-md">
                    You currently do not have an active subscription. Subscribe to a plan to unlock premium tests and detailed analytics.
                  </p>
                  <Button onClick={() => navigate('/student/pricing')} variant="gradient">
                    View Pricing Plans
                  </Button>
                </div>
              ) : isExpired ? (
                <div className="flex flex-col items-center justify-center text-center py-8">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-500 rounded-full flex items-center justify-center mb-4">
                    <AlertTriangle className="w-8 h-8" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Subscription Expired</h2>
                  <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-md">
                    Your {subscription.planName} expired on {new Date(subscription.expiryDate).toLocaleDateString()}. Please renew to restore access.
                  </p>
                  <Button onClick={() => navigate('/student/pricing')} variant="primary">
                    Renew Subscription
                  </Button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl">
                        <Crown className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-2xl font-black text-gray-900 dark:text-white">{subscription.planName}</h2>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 mt-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active Status
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 mb-8">
                    <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Time Remaining</p>
                      <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                        <Clock className="w-5 h-5" /> {daysRemaining} Days
                      </p>
                    </div>
                    <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Expiry Date</p>
                      <p className="text-xl font-bold text-gray-900 dark:text-white mt-1">
                        {new Date(subscription.expiryDate).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <Button onClick={() => navigate('/student/pricing')} variant="outline">
                      Upgrade Plan
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Payment History */}
          <Card className="p-6">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-6">
              <Receipt className="w-5 h-5 text-gray-400" /> Payment History
            </h3>
            
            {payments.length === 0 ? (
              <div className="text-center py-10 bg-gray-50 dark:bg-gray-800/30 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
                <p className="text-gray-500">No payment history available.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 text-xs font-bold text-gray-400 uppercase tracking-wider">
                      <th className="pb-3 pr-4">Date</th>
                      <th className="pb-3 px-4">Transaction ID</th>
                      <th className="pb-3 px-4">Plan</th>
                      <th className="pb-3 px-4 text-right">Amount</th>
                      <th className="pb-3 pl-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800/50">
                    {payments.map(payment => (
                      <tr key={payment.id} className="text-sm font-semibold">
                        <td className="py-4 pr-4 text-gray-500">
                          {new Date(payment.timestamp).toLocaleDateString()}
                        </td>
                        <td className="py-4 px-4 font-mono text-xs text-gray-400">
                          {payment.transactionId}
                        </td>
                        <td className="py-4 px-4 text-gray-900 dark:text-gray-300">
                          {payment.planId === 'premium' ? 'Premium Access' : 'Basic Plan'}
                        </td>
                        <td className="py-4 px-4 text-right text-gray-900 dark:text-white">
                          ₹{payment.amount}
                        </td>
                        <td className="py-4 pl-4 text-center">
                          <span className="inline-flex px-2 py-1 rounded text-xs font-bold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            {payment.paymentStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Right Sidebar: Alerts */}
        <div className="space-y-6">
          <Card className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/20 dark:to-purple-950/20 border-none">
            <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider mb-4">Subscription Benefits</h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" /> 
                <span>Uninterrupted access to subject material</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" /> 
                <span>Secure records of all attempts</span>
              </li>
              <li className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" /> 
                <span>Priority regional leaderboard ranking</span>
              </li>
            </ul>
          </Card>
        </div>

      </div>
    </div>
  );
};

export default SubscriptionDashboard;
