import React, { useState, useEffect } from 'react';
import {
  getAllPricing,
  getFullAccessPricing,
  updateFullAccessPricing,
  updatePricing,
  rebuildPricingCache,
} from '../services/pricingService';
import ToastNotification from '../components/ToastNotification';
import Loader from '../components/Loader';

const Pricing = () => {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    monthlyPrice: 0,
    threeMonthPrice: 0,
    isFree: false,
    isActive: true
  });
  const [fullAccessForm, setFullAccessForm] = useState({
    monthlyPrice: 10,
    threeMonthPrice: 25,
    enabled: true,
  });
  const [savingFullAccess, setSavingFullAccess] = useState(false);

  useEffect(() => {
    fetchPricing();
    rebuildPricingCache().catch(() => {});
  }, []);

  const fetchPricing = async () => {
    try {
      setLoading(true);
      const [data, fullAccess] = await Promise.all([
        getAllPricing(),
        getFullAccessPricing(),
      ]);
      setSubjects(data);
      setFullAccessForm(fullAccess);
    } catch (error) {
      showToast('Failed to fetch pricing data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFullAccess = async () => {
    try {
      setSavingFullAccess(true);
      await updateFullAccessPricing(fullAccessForm);
      showToast('Full access pricing updated');
      await rebuildPricingCache();
    } catch {
      showToast('Failed to update full access pricing', 'error');
    } finally {
      setSavingFullAccess(false);
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const handleEditClick = (subject) => {
    setEditingId(subject.id);
    setEditForm({
      monthlyPrice: subject.monthlyPrice,
      threeMonthPrice: subject.threeMonthPrice,
      isFree: subject.isFree,
      isActive: subject.isActive
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
  };

  const handleSave = async (subjectId) => {
    try {
      setLoading(true);
      await updatePricing(subjectId, editForm);
      showToast('Pricing updated successfully');
      setEditingId(null);
      fetchPricing();
    } catch (error) {
      showToast('Failed to update pricing', 'error');
      setLoading(false);
    }
  };

  const handleToggleStatus = async (subject) => {
    try {
      setLoading(true);
      await updatePricing(subject.id, { isActive: !subject.isActive });
      showToast(`Subject payments ${!subject.isActive ? 'enabled' : 'disabled'}`);
      fetchPricing();
    } catch (error) {
      showToast('Failed to update payment status', 'error');
      setLoading(false);
    }
  };

  if (loading && subjects.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Pricing Management</h1>
          <p className="text-gray-600 mt-1">Manage subscription prices for all subjects</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-gray-800">Full Access Bundle</h2>
          <p className="text-sm text-gray-600 mt-1">
            Price for &quot;Unlock Full Access&quot; — unlocks all active paid subjects for the selected period.
            Set Maths to ₹10 individually below; set full-access monthly here (e.g. ₹10 while only Maths exists).
          </p>
        </div>
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1">Monthly (₹)</label>
            <input
              type="number"
              className="w-28 p-2 border rounded-lg"
              value={fullAccessForm.monthlyPrice}
              onChange={(e) =>
                setFullAccessForm({ ...fullAccessForm, monthlyPrice: Number(e.target.value) })
              }
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1">3 Months (₹)</label>
            <input
              type="number"
              className="w-28 p-2 border rounded-lg"
              value={fullAccessForm.threeMonthPrice}
              onChange={(e) =>
                setFullAccessForm({ ...fullAccessForm, threeMonthPrice: Number(e.target.value) })
              }
            />
          </div>
          <button
            onClick={handleSaveFullAccess}
            disabled={savingFullAccess}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {savingFullAccess ? 'Saving...' : 'Save Full Access Price'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-700 text-sm border-b">
                <th className="p-4 font-semibold">Subject</th>
                <th className="p-4 font-semibold">Monthly Price (₹)</th>
                <th className="p-4 font-semibold">3 Months Price (₹)</th>
                <th className="p-4 font-semibold">Type</th>
                <th className="p-4 font-semibold">Payment Status</th>
                <th className="p-4 font-semibold text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((subject) => (
                <tr key={subject.id} className="border-b hover:bg-gray-50 transition-colors">
                  <td className="p-4 font-medium text-gray-800">{subject.name}</td>
                  
                  {editingId === subject.id ? (
                    <>
                      <td className="p-4">
                        <input
                          type="number"
                          className="w-24 p-1 border rounded"
                          disabled={editForm.isFree}
                          value={editForm.monthlyPrice}
                          onChange={(e) => setEditForm({...editForm, monthlyPrice: Number(e.target.value)})}
                        />
                      </td>
                      <td className="p-4">
                        <input
                          type="number"
                          className="w-24 p-1 border rounded"
                          disabled={editForm.isFree}
                          value={editForm.threeMonthPrice}
                          onChange={(e) => setEditForm({...editForm, threeMonthPrice: Number(e.target.value)})}
                        />
                      </td>
                      <td className="p-4">
                        <label className="flex items-center space-x-2 cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded text-indigo-600 focus:ring-indigo-500"
                            checked={editForm.isFree}
                            onChange={(e) => setEditForm({...editForm, isFree: e.target.checked})}
                          />
                          <span className="text-sm">Free</span>
                        </label>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${subject.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {subject.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex justify-center space-x-2">
                          <button
                            onClick={() => handleSave(subject.id)}
                            className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
                          >
                            Save
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            className="px-3 py-1 bg-gray-500 text-white rounded text-sm hover:bg-gray-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="p-4">
                        <span className={subject.isFree ? 'text-gray-400' : 'text-gray-800'}>
                          ₹{subject.monthlyPrice}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className={subject.isFree ? 'text-gray-400' : 'text-gray-800'}>
                          ₹{subject.threeMonthPrice}
                        </span>
                      </td>
                      <td className="p-4">
                        {subject.isFree ? (
                          <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">Free</span>
                        ) : (
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">Paid</span>
                        )}
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => handleToggleStatus(subject)}
                          className={`px-3 py-1 rounded-full text-xs font-medium ${
                            subject.isActive 
                              ? 'bg-green-100 text-green-700 hover:bg-green-200' 
                              : 'bg-red-100 text-red-700 hover:bg-red-200'
                          } transition-colors`}
                        >
                          {subject.isActive ? 'Payments Enabled' : 'Payments Disabled'}
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleEditClick(subject)}
                          className="px-3 py-1 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded text-sm font-medium transition-colors"
                        >
                          Edit Pricing
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
              {subjects.length === 0 && !loading && (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-gray-500">
                    No subjects found. Create subjects first.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {toast.show && (
        <ToastNotification
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ show: false, message: '', type: 'success' })}
        />
      )}
    </div>
  );
};

export default Pricing;
