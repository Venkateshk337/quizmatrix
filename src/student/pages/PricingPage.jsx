import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Button from '../../components/shared/Button';
import Card from '../../components/shared/Card';
import { Check, ShieldCheck, Zap, Award, Star, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const PricingPage = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const handleCheckout = (planId) => {
    navigate(`/student/checkout?plan=${planId}`);
  };

  const plans = [
    {
      id: 'basic',
      name: 'Basic Plan',
      price: '₹299',
      duration: '/month',
      description: 'Perfect for students starting their preparation journey.',
      features: [
        'Access to core mathematical subjects',
        'Standard mock tests & daily challenges',
        'Basic progress analytics',
        'Community leaderboard access'
      ],
      notIncluded: [
        'Advanced performance insights',
        'Custom test generation limits',
        'Priority email support'
      ],
      buttonText: 'Start Basic',
      popular: false,
      icon: <Zap className="w-6 h-6 text-indigo-500" />
    },
    {
      id: 'premium',
      name: 'Premium Access',
      price: '₹599',
      duration: '/month',
      description: 'The ultimate toolkit for serious academic excellence.',
      features: [
        'Unlimited access to all subjects',
        'Advanced historical performance analytics',
        'Unlimited custom practice exams',
        'Detailed step-by-step solutions',
        'Priority mentor support',
        'Exclusive mastery badges'
      ],
      notIncluded: [],
      buttonText: 'Get Premium',
      popular: true,
      icon: <Star className="w-6 h-6 text-amber-500" />
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center py-16 px-4 sm:px-6 lg:px-8">
      {/* Header Section */}
      <div className="text-center max-w-3xl mx-auto mb-16">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 text-xs font-black uppercase tracking-wider mb-6"
        >
          <Award className="w-4 h-4" /> 
          Invest in Your Future
        </motion.div>
        <motion.h1 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-4xl md:text-5xl font-black text-gray-900 dark:text-white tracking-tight leading-tight mb-6"
        >
          Simple pricing for <span className="bg-gradient-to-r from-indigo-600 to-purple-650 bg-clip-text text-transparent">excellent results</span>.
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-lg text-gray-500 dark:text-gray-400"
        >
          No hidden fees, no complicated tiers. Just pure educational value designed to help you master mathematics and science efficiently.
        </motion.p>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto w-full">
        {plans.map((plan, index) => (
          <motion.div
            key={plan.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + (index * 0.1) }}
            className={`relative rounded-3xl bg-white dark:bg-gray-900 border ${
              plan.popular 
                ? 'border-indigo-500 shadow-2xl shadow-indigo-500/10 dark:shadow-none' 
                : 'border-gray-200 dark:border-gray-800 shadow-lg shadow-gray-100/50 dark:shadow-none'
            } overflow-hidden flex flex-col`}
          >
            {plan.popular && (
              <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-indigo-500 to-purple-500" />
            )}
            
            <div className="p-8 sm:p-10 flex-1">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${plan.popular ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-indigo-50 dark:bg-indigo-900/20'}`}>
                    {plan.icon}
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">{plan.name}</h3>
                </div>
                {plan.popular && (
                  <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                    Most Popular
                  </span>
                )}
              </div>

              <p className="text-gray-500 dark:text-gray-400 text-sm mb-6 h-10">{plan.description}</p>
              
              <div className="mb-8 flex items-baseline gap-1">
                <span className="text-4xl font-black text-gray-900 dark:text-white">{plan.price}</span>
                <span className="text-gray-500 dark:text-gray-400 font-semibold">{plan.duration}</span>
              </div>

              <Button
                variant={plan.popular ? 'gradient' : 'outline'}
                fullWidth
                size="lg"
                onClick={() => handleCheckout(plan.id)}
                className="mb-8 font-bold"
              >
                {plan.buttonText}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>

              <div className="space-y-4">
                <p className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">What's included</p>
                <ul className="space-y-3">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-gray-600 dark:text-gray-300">
                      <Check className="w-5 h-5 text-green-500 shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                  {plan.notIncluded.map((feature, i) => (
                    <li key={`not-${i}`} className="flex items-start gap-3 text-sm text-gray-400 dark:text-gray-600 opacity-60">
                      <div className="w-5 h-5 flex items-center justify-center shrink-0">
                        <div className="w-1.5 h-1.5 rounded-full bg-gray-300 dark:bg-gray-700" />
                      </div>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Trust Badges */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-16 flex flex-wrap justify-center items-center gap-8 text-gray-400 dark:text-gray-600"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5" />
          <span className="text-sm font-semibold">256-bit Secure Encryption</span>
        </div>
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5" />
          <span className="text-sm font-semibold">Cancel Anytime</span>
        </div>
      </motion.div>
    </div>
  );
};

export default PricingPage;
