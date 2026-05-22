import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, CreditCard, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getSubjectById } from '../../admin/services/subjectService';
import { getSubjectPrice } from '../../services/pricingConfigService';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { invalidateProfileOnLogin } from '../../services/accessService';
import { startRazorpayCheckout } from '../../services/razorpayCheckout';

const Checkout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const toast = useToast();
  
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [subjectName, setSubjectName] = useState('Selected Subject');
  const [selectedPlan, setSelectedPlan] = useState({ name: 'Monthly Access', price: 0 });

  // Parse plan and subject from query string
  const queryParams = new URLSearchParams(location.search);
  const planId = queryParams.get('plan') || 'monthly';
  const subjectId = queryParams.get('subject') || '';

  // Protect route, load subject details and calculate dynamic price
  useEffect(() => {
    if (!currentUser) {
      toast.error('Please log in to complete your payment.');
      navigate('/login');
      return;
    }

    const loadSubject = async () => {
      if (!subjectId) return;
      try {
        const subject = await getSubjectById(subjectId);
        setSelectedSubject(subject);
        setSubjectName(subject?.name || 'Selected Subject');

        const isThreeMonth = planId === 'three_month';
        const price = await getSubjectPrice(subjectId, planId, subject, true);

        setSelectedPlan({
          name: isThreeMonth ? '3‑Month Access Plan' : 'Monthly Access Plan',
          price: price
        });
      } catch (error) {
        console.error('Failed to load selected subject:', error);
      }
    };

    loadSubject();
  }, [currentUser, navigate, toast, subjectId, planId]);

  useEffect(() => {
    document.title = "Secure Checkout - Complete Subscription Payment";
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', "Authorize your transaction using our secure payment portal to instantly unlock study guides, exam history, and mock tests.");
    }
  }, []);

  const handlePayment = async () => {
    if (!currentUser) return;
    if (!subjectId) {
      toast.error('Please select a subject for payment.');
      return;
    }

    setLoading(true);
    try {
      await startRazorpayCheckout({
        currentUser,
        subjectId,
        planId,
        subjectName,
        onStatus: () => {},
      });
      invalidateProfileOnLogin(currentUser.uid);
      setSuccess(true);
      toast.success('Payment verified. Access activated.');
      setTimeout(() => {
        navigate('/student/dashboard');
      }, 2000);
    } catch (error) {
      if (error.message !== 'Payment cancelled.') {
        toast.error(error.message || 'Payment verification failed. Please try again.');
      }
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col justify-center items-center py-12 px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white dark:bg-gray-900 rounded-3xl p-10 text-center border border-gray-150 dark:border-gray-800 shadow-2xl shadow-green-500/10"
        >
          <div className="mx-auto w-20 h-20 bg-green-50 dark:bg-green-900/20 text-green-500 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Payment Successful</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-8">
            Your {selectedPlan.name} has been activated successfully. Redirecting to your dashboard...
          </p>
          <Loader2 className="w-6 h-6 text-indigo-500 animate-spin mx-auto" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row gap-8">
        
        {/* Left Column: Checkout Details */}
        <div className="flex-1 space-y-6">
          <button 
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Pricing
          </button>
          
          <div>
            <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Secure Checkout</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">Complete your payment below.</p>
          </div>

          <Card className="p-6 border-gray-200 dark:border-gray-800 shadow-sm">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Payment Method</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {['card', 'upi', 'netbanking'].map((method) => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`p-4 rounded-xl border-2 flex flex-col items-center justify-center gap-2 transition-all ${
                    paymentMethod === method 
                      ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-400' 
                      : 'border-gray-200 dark:border-gray-800 text-gray-500 hover:border-indigo-300'
                  }`}
                >
                  <CreditCard className="w-6 h-6" />
                  <span className="text-xs font-bold uppercase tracking-wider">{method}</span>
                </button>
              ))}
            </div>
            
            <div className="mt-6 p-4 bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-900/30 rounded-xl flex items-start gap-3">
              <Lock className="w-5 h-5 text-yellow-600 dark:text-yellow-500 shrink-0 mt-0.5" />
              <p className="text-xs font-medium text-yellow-800 dark:text-yellow-200 leading-relaxed">
                Payments are processed by Razorpay. Subject access is granted only after server-side signature verification.
              </p>
            </div>
          </Card>
        </div>

        {/* Right Column: Order Summary */}
        <div className="w-full md:w-96 shrink-0">
          <Card className="p-6 border-gray-200 dark:border-gray-800 shadow-xl shadow-gray-200/40 dark:shadow-none sticky top-24">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Order Summary</h3>
            
            <div className="flex justify-between items-center mb-4">
              <div>
                <p className="font-bold text-gray-900 dark:text-white">{selectedPlan.name}</p>
                <p className="text-xs text-gray-500 font-semibold">{planId === 'three_month' ? 'Billed every 3 months' : 'Billed monthly'}</p>
              </div>
              <p className="font-bold text-gray-900 dark:text-white">₹{selectedPlan.price}</p>
            </div>
            <div className="mb-4 p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-800 text-sm text-gray-600 dark:text-gray-300">
              Subscribed subject: <span className="font-bold text-gray-900 dark:text-white">{subjectName}</span>
            </div>
            
            <div className="border-t border-gray-100 dark:border-gray-800 py-4 mb-4">
              <div className="flex justify-between items-center text-sm mb-2">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-semibold text-gray-900 dark:text-white">₹{selectedPlan.price}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Taxes</span>
                <span className="font-semibold text-gray-900 dark:text-white">₹0.00</span>
              </div>
            </div>
            
            <div className="flex justify-between items-center mb-8">
              <span className="font-black text-gray-900 dark:text-white text-lg">Total</span>
              <span className="font-black text-indigo-600 dark:text-indigo-400 text-2xl">₹{selectedPlan.price}</span>
            </div>

            <Button
              variant="gradient"
              fullWidth
              size="lg"
              onClick={handlePayment}
              isLoading={loading}
              icon={!loading && <ShieldCheck className="w-5 h-5" />}
              className="font-bold text-base shadow-lg shadow-indigo-500/30"
            >
              {loading ? 'Processing...' : `Pay ₹${selectedPlan.price} Securely`}
            </Button>
            
            <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold text-gray-400">
              <Lock className="w-3.5 h-3.5" /> 256-bit SSL Encryption
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
};

export default Checkout;
