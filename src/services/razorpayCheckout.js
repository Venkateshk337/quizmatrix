import { callCloudFunction } from './apiClient';

/**
 * Server-verified Razorpay checkout (create order → pay → verify).
 * Never grants access from the client alone.
 */
export const startRazorpayCheckout = async ({
  currentUser,
  subjectId,
  planId,
  subjectName,
  onStatus,
}) => {
  if (!currentUser || !subjectId || !planId) {
    throw new Error('Missing checkout parameters.');
  }

  const token = await currentUser.getIdToken();
  onStatus?.('order');

  const orderData = await callCloudFunction(
    'createRazorpayOrder',
    { subjectId, planId },
    token
  );

  const { orderId, amount, currency, keyId } = orderData;
  onStatus?.('razorpay');

  return new Promise((resolve, reject) => {
    if (!window.Razorpay) {
      reject(new Error('Razorpay SDK failed to load.'));
      return;
    }

    const options = {
      key: keyId || 'rzp_test_placeholder',
      amount,
      currency: currency || 'INR',
      name: 'ApexPrep',
      description: `Unlock ${subjectName || orderData.subjectName || 'Subject'} Plan`,
      order_id: orderId,
      handler: async (response) => {
        try {
          onStatus?.('verify');
          const verificationData = await callCloudFunction(
            'verifyRazorpayPayment',
            {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              subjectId,
              planId,
            },
            token
          );
          if (!verificationData?.success) {
            throw new Error(verificationData?.error || 'Payment verification failed.');
          }
          onStatus?.('success');
          resolve(verificationData);
        } catch (err) {
          reject(err);
        }
      },
      prefill: {
        name: currentUser.displayName || '',
        email: currentUser.email || '',
      },
      theme: { color: '#4f46e5' },
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled.')),
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      reject(new Error(resp?.error?.description || 'Payment failed.'));
    });
    rzp.open();
  });
};
