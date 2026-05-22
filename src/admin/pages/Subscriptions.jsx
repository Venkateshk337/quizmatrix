import React, { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, query, getDocs, doc, updateDoc, orderBy } from 'firebase/firestore';
import Table from '../components/Table';
import SearchBar from '../components/SearchBar';
import DashboardCard from '../components/DashboardCard';
import Loader from '../components/Loader';
import ToastNotification from '../components/ToastNotification';
import { ShieldCheck, Clock, Users } from 'lucide-react';
import {
  adminPageSubtitle,
  adminPageTitle,
  adminPanel,
  adminSelect,
} from '../styles/adminClasses';

const Subscriptions = () => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [filteredSubs, setFilteredSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const fetchSubscriptions = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'subscriptions'), orderBy('startDate', 'desc'));
      const querySnapshot = await getDocs(q);
      const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSubscriptions(data);
      setFilteredSubs(data);
    } catch (error) {
      console.error('Error fetching subscriptions:', error);
      setToast({ show: true, message: 'Failed to fetch subscriptions', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  useEffect(() => {
    let filtered = subscriptions;
    if (searchTerm) {
      filtered = filtered.filter(sub => 
        (sub.uid?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (sub.planName?.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(sub => sub.status?.toLowerCase() === statusFilter.toLowerCase());
    }
    setFilteredSubs(filtered);
  }, [searchTerm, statusFilter, subscriptions]);

  const handleUpdateStatus = async (subId, newStatus) => {
    try {
      await updateDoc(doc(db, 'subscriptions', subId), { status: newStatus });
      setToast({ show: true, message: `Subscription marked as ${newStatus}`, type: 'success' });
      fetchSubscriptions();
    } catch (error) {
      setToast({ show: true, message: 'Failed to update status', type: 'error' });
    }
  };

  const handleExtend = async (subId, currentExpiry) => {
    try {
      const expiry = new Date(currentExpiry);
      expiry.setDate(expiry.getDate() + 30); // Extend 30 days
      await updateDoc(doc(db, 'subscriptions', subId), { expiryDate: expiry.toISOString(), status: 'active' });
      setToast({ show: true, message: 'Subscription extended by 30 days', type: 'success' });
      fetchSubscriptions();
    } catch (error) {
      setToast({ show: true, message: 'Failed to extend subscription', type: 'error' });
    }
  };

  const activeCount = subscriptions.filter(s => s.status === 'active').length;
  const expiredCount = subscriptions.filter(s => s.status === 'expired').length;

  const columns = [
    { header: 'Sub ID', accessor: 'id', render: (row) => <span className="font-mono text-xs text-gray-500 dark:text-gray-400">{row.id.substring(0, 8)}...</span> },
    { header: 'User UID', accessor: 'uid', render: (row) => <span className="font-mono text-xs text-gray-700 dark:text-gray-300">{row.uid?.substring(0, 8)}...</span> },
    { header: 'Plan', accessor: 'planName', render: (row) => <span className="font-bold text-gray-900 dark:text-white">{row.planName}</span> },
    { 
      header: 'Status', 
      accessor: 'status',
      render: (row) => {
        const colors = {
          active: 'bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300',
          expired: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
          cancelled: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
        };
        return <span className={`px-2 py-1 rounded text-xs font-semibold uppercase tracking-wider ${colors[row.status] || colors.cancelled}`}>{row.status}</span>;
      }
    },
    { 
      header: 'Expiry Date', 
      accessor: 'expiryDate', 
      render: (row) => new Date(row.expiryDate).toLocaleDateString()
    },
    {
      header: 'Actions',
      accessor: 'actions',
      render: (row) => (
        <div className="flex gap-2">
          {row.status !== 'active' && (
            <button 
              type="button"
              onClick={() => handleUpdateStatus(row.id, 'active')}
              className="px-2 py-1 bg-green-50 dark:bg-green-950/40 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-950/60 rounded text-xs font-bold transition-colors"
            >
              Activate
            </button>
          )}
          <button 
            type="button"
            onClick={() => handleExtend(row.id, row.expiryDate)}
            className="px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 rounded text-xs font-bold transition-colors"
          >
            Extend 30D
          </button>
          {row.status === 'active' && (
            <button 
              type="button"
              onClick={() => handleUpdateStatus(row.id, 'cancelled')}
              className="px-2 py-1 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 rounded text-xs font-bold transition-colors"
            >
              Cancel
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div>
        <h2 className={adminPageTitle}>Subscription Management</h2>
        <p className={adminPageSubtitle}>View and manage platform subscriptions</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        <DashboardCard 
          title="Total Grants" 
          value={subscriptions.length} 
          icon={<Users className="w-6 h-6" />}
          color="blue"
        />
        <DashboardCard 
          title="Active Plans" 
          value={activeCount} 
          icon={<ShieldCheck className="w-6 h-6" />}
          color="green"
        />
        <DashboardCard 
          title="Expired Plans" 
          value={expiredCount} 
          icon={<Clock className="w-6 h-6" />}
          color="red"
        />
      </div>

      <div className={`${adminPanel} p-3 sm:p-4`}>
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4 min-w-0">
          <div className="flex-1 min-w-0">
            <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Search by UID or Plan..." />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${adminSelect} sm:max-w-[200px] shrink-0`}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <Loader text="Loading subscriptions..." />
        ) : (
          <Table columns={columns} data={filteredSubs} />
        )}
      </div>

      {toast.show && (
        <ToastNotification 
          message={toast.message} 
          type={toast.type} 
          onClose={() => setToast({ ...toast, show: false })} 
        />
      )}
    </div>
  );
};

export default Subscriptions;
