import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CheckCircle,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getFunctionsBaseUrl } from '../../services/apiClient';
import { getFullAccessPrice, getSubjectPrice } from '../../services/pricingConfigService';
import Button from './Button';
import Modal from './Modal';

const UnlockSubjectModal = ({
  isOpen,
  onClose,
  subject,
  unlockMode = 'single',
  subjectNames = [],
  onSuccess,
}) => {
  const { currentUser, userData } = useAuth();
  const toast = useToast();
  const isFullAccess = unlockMode === 'all';

  const [selectedPlan, setSelectedPlan] = useState('monthly');
  const [loading, setLoading] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState(10);
  const [threeMonthPrice, setThreeMonthPrice] = useState(25);

  const paymentSubjectId = isFullAccess ? 'all' : subject?.id;
  const displayName = isFullAccess
    ? 'All Subjects'
    : subject?.name || 'Subject';

  useEffect(() => {
    const loadPrices = async () => {
      if (isFullAccess) {
        const monthly = await getFullAccessPrice('monthly', true);
        const threeMonth = await getFullAccessPrice('three_month', true);
        setMonthlyPrice(monthly || 10);
        setThreeMonthPrice(threeMonth || 25);
        return;
      }
      if (!subject?.id) return;
      const monthly = await getSubjectPrice(subject.id, 'monthly', subject, true);
      const threeMonth = await getSubjectPrice(subject.id, 'three_month', subject, true);
      setMonthlyPrice(monthly || Number(subject.monthlyPrice) || 10);
      setThreeMonthPrice(threeMonth || Number(subject.threeMonthPrice) || 25);
    };
    if (isOpen) loadPrices();
  }, [subject, isFullAccess, isOpen]);

  if (!isOpen) return null;
  if (!isFullAccess && !subject) return null;

  const handlePayment = async () => {
    if (!currentUser) {
      toast.error('You must be logged in to make a purchase.');
      return;
    }

    setLoading(true);
    setProcessingStatus('order');

    try {
      const token = await currentUser.getIdToken();
      const createOrderResponse = await fetch(`${getFunctionsBaseUrl()}/createRazorpayOrder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subjectId: paymentSubjectId,
          planId: selectedPlan,
        }),
      });

      const orderData = await createOrderResponse.json();
      if (!createOrderResponse.ok) {
        throw new Error(orderData.error || 'Unable to create order.');
      }

      const { orderId, amount, currency, keyId, subjectName } = orderData;
      setProcessingStatus('razorpay');

      const options = {
        key: keyId || 'rzp_test_placeholder',
        amount,
        currency: currency || 'INR',
        name: 'ApexPrep',
        description: `Unlock ${subjectName || displayName} Plan`,
        order_id: orderId,
        handler: async (response) => {
          setProcessingStatus('verify');
          try {
            const verifyToken = await currentUser.getIdToken();
            const verifyResponse = await fetch(`${getFunctionsBaseUrl()}/verifyRazorpayPayment`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${verifyToken}`,
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                subjectId: paymentSubjectId,
                planId: selectedPlan,
              }),
            });

            const verificationData = await verifyResponse.json();
            if (!verifyResponse.ok || !verificationData?.success) {
              throw new Error(verificationData?.error || 'Payment verification failed.');
            }

            setProcessingStatus('success');
            toast.success(
              isFullAccess
                ? 'Full access unlocked for all subjects!'
                : `${displayName} unlocked successfully!`
            );
            setTimeout(() => {
              if (onSuccess) onSuccess(verificationData.expiryDate);
              setLoading(false);
              setProcessingStatus('');
              onClose();
            }, 2000);
          } catch (err) {
            console.error('Signature verification error:', err);
            toast.error('Payment verification failed. Please contact support.');
            setLoading(false);
            setProcessingStatus('');
          }
        },
        prefill: {
          name: userData?.name || '',
          email: currentUser?.email || '',
        },
        theme: { color: '#4f46e5' },
        modal: {
          ondismiss: () => {
            toast.error('Payment cancelled.');
            setLoading(false);
            setProcessingStatus('');
          },
        },
      };

      if (window.Razorpay) {
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (resp) => {
          console.error('Razorpay payment failed:', resp.error);
          toast.error(`Payment failed: ${resp.error.description}`);
          setLoading(false);
          setProcessingStatus('');
        });
        rzp.open();
      } else {
        throw new Error('Razorpay SDK failed to load.');
      }
    } catch (err) {
      console.error('Order creation failed:', err);
      toast.error(err.message || 'Could not initiate checkout. Please try again.');
      setLoading(false);
      setProcessingStatus('');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      title=""
      size="md"
      closeOnOverlayClick={!loading}
    >
      <div className="relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading-state"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center justify-center py-12 px-4 text-center min-h-[350px] space-y-6"
            >
              {processingStatus === 'success' ? (
                <>
                  <div className="w-16 h-16 bg-green-50 dark:bg-green-950/30 text-green-500 rounded-full border border-green-100 dark:border-green-900/40 flex items-center justify-center shadow-lg shadow-green-500/10">
                    <CheckCircle className="w-9 h-9 animate-bounce" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-black text-gray-900 dark:text-white">Access Granted!</h3>
                    <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                      {isFullAccess
                        ? 'All subjects are now unlocked on your account.'
                        : `${displayName} is now unlocked.`}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="relative flex items-center justify-center">
                    <div className="w-16 h-16 border-4 border-indigo-100 dark:border-indigo-950 rounded-full" />
                    <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin absolute" />
                    <Lock className="w-6 h-6 text-indigo-650 absolute animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-black text-gray-900 dark:text-white">Secure Transaction</h3>
                    <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                      {processingStatus === 'order' && 'Initiating secure order...'}
                      {processingStatus === 'razorpay' && 'Awaiting payment authorization...'}
                      {processingStatus === 'verify' && 'Verifying payment signature...'}
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="selection-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6 pt-2"
            >
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100/30 dark:border-indigo-950/20 text-indigo-705 dark:text-indigo-400 text-xxs font-black uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-current" />
                  {isFullAccess ? 'Full Access Bundle' : 'Subject Unlock Portal'}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight leading-tight">
                  {isFullAccess ? 'Unlock all subjects' : `Unlock ${displayName} access`}
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-semibold max-w-sm mx-auto">
                  {isFullAccess
                    ? 'One payment unlocks every active subject on the platform for the selected period.'
                    : 'Unlock unlimited mock exams, past attempts, review metrics, and rewards for this subject.'}
                </p>
              </div>

              {isFullAccess && subjectNames.length > 0 && (
                <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30">
                  <p className="text-xxs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-400 mb-2">
                    Includes access to
                  </p>
                  <ul className="text-xs font-semibold text-gray-700 dark:text-gray-300 space-y-1">
                    {subjectNames.map((name) => (
                      <li key={name}>✓ {name}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid gap-4">
                <div
                  onClick={() => setSelectedPlan('monthly')}
                  className={`relative p-5 rounded-2xl border-2 cursor-pointer transition-all flex justify-between items-center group ${
                    selectedPlan === 'monthly'
                      ? 'border-indigo-650 bg-indigo-50/50 dark:bg-indigo-950/15'
                      : 'border-gray-200 dark:border-gray-800 hover:border-indigo-300 dark:hover:border-indigo-900/40 bg-white dark:bg-gray-900'
                  }`}
                >
                  <div className="flex gap-4 items-center">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        selectedPlan === 'monthly'
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40'
                          : 'bg-gray-50 text-gray-450 dark:bg-gray-800'
                      }`}
                    >
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm sm:text-base font-extrabold text-gray-950 dark:text-white">
                        {isFullAccess ? '1 Month — All Subjects' : '1 Month Access'}
                      </h4>
                      <p className="text-xxs sm:text-xs text-gray-450 dark:text-gray-400 font-medium">
                        {isFullAccess ? 'Unlock every subject for 30 days.' : 'Billed once. Valid for 30 days.'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg sm:text-xl font-black text-indigo-600 dark:text-indigo-400">
                      ₹{monthlyPrice}
                    </p>
                    <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">INR Total</p>
                  </div>
                </div>

                <div
                  onClick={() => setSelectedPlan('three_month')}
                  className={`relative p-5 rounded-2xl border-2 cursor-pointer transition-all flex justify-between items-center group ${
                    selectedPlan === 'three_month'
                      ? 'border-indigo-650 bg-indigo-50/50 dark:bg-indigo-950/15'
                      : 'border-gray-200 dark:border-gray-800 hover:border-indigo-300 dark:hover:border-indigo-900/40 bg-white dark:bg-gray-900'
                  }`}
                >
                  <div className="absolute top-0 right-8 -translate-y-1/2 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm">
                    Best Value
                  </div>
                  <div className="flex gap-4 items-center">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        selectedPlan === 'three_month'
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40'
                          : 'bg-gray-50 text-gray-450 dark:bg-gray-800'
                      }`}
                    >
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm sm:text-base font-extrabold text-gray-950 dark:text-white">
                        {isFullAccess ? '3 Months — All Subjects' : '3 Months Access'}
                      </h4>
                      <p className="text-xxs sm:text-xs text-gray-450 dark:text-gray-400 font-medium">
                        Valid for 90 days across all subjects.
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-baseline justify-end gap-1">
                      {!isFullAccess && (
                        <span className="text-[11px] text-gray-400 font-semibold line-through">
                          ₹{monthlyPrice * 3}
                        </span>
                      )}
                      <p className="text-lg sm:text-xl font-black text-indigo-600 dark:text-indigo-400">
                        ₹{threeMonthPrice}
                      </p>
                    </div>
                    <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">INR Total</p>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/35 rounded-2xl flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-500 shrink-0 mt-0.5" />
                <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  Payments are secured with Razorpay. Access is granted instantly after server verification.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <Button onClick={onClose} variant="outline" fullWidth className="font-bold py-3 text-xs sm:text-sm">
                  Cancel
                </Button>
                <Button
                  onClick={handlePayment}
                  variant="gradient"
                  fullWidth
                  className="font-black py-3 text-xs sm:text-sm shadow-md shadow-indigo-500/20"
                >
                  Pay ₹{selectedPlan === 'monthly' ? monthlyPrice : threeMonthPrice} Now
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
};

export default UnlockSubjectModal;
