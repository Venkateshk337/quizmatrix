import React, { useState, useEffect } from 'react';
import { paymentService } from '../services/paymentService';
import Table from '../components/Table';
import SearchBar from '../components/SearchBar';
import DashboardCard from '../components/DashboardCard';
import Loader from '../components/Loader';
import ToastNotification from '../components/ToastNotification';
import { CreditCard, DollarSign, Users } from 'lucide-react';

const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [filteredPayments, setFilteredPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  
  const [summary, setSummary] = useState({ totalRevenue: 0, monthlySubscribers: 0, yearlySubscribers: 0 });
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const fetchData = async () => {
    setLoading(true);
    const [paymentsResult, summaryResult] = await Promise.all([
      paymentService.getPayments(),
      paymentService.getRevenueSummary()
    ]);

    if (paymentsResult.success) {
      setPayments(paymentsResult.data);
      setFilteredPayments(paymentsResult.data);
    } else {
      setToast({ show: true, message: 'Failed to fetch payments', type: 'error' });
    }

    if (summaryResult.success) {
      setSummary(summaryResult.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    let filtered = payments;
    
    if (searchTerm) {
      filtered = filtered.filter(p => 
        (p.userId?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.id?.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    
    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => p.paymentStatus?.toLowerCase() === statusFilter.toLowerCase());
    }
    
    if (typeFilter !== 'all') {
      filtered = filtered.filter(p => p.subscriptionType?.toLowerCase() === typeFilter.toLowerCase());
    }

    setFilteredPayments(filtered);
  }, [searchTerm, statusFilter, typeFilter, payments]);

  const columns = [
    { header: 'Transaction ID', accessor: 'id', render: (row) => <span className="font-mono text-xs">{row.id.substring(0, 10)}...</span> },
    { header: 'User ID', accessor: 'userId', render: (row) => <span className="text-gray-500">{row.userId}</span> },
    { header: 'Amount', accessor: 'amount', render: (row) => <span className="font-bold text-gray-900">${row.amount?.toFixed(2)}</span> },
    { 
      header: 'Status', 
      accessor: 'paymentStatus',
      render: (row) => {
        const status = row.paymentStatus || 'Pending';
        const colors = {
          Success: 'bg-green-100 text-green-800',
          Pending: 'bg-yellow-100 text-yellow-800',
          Failed: 'bg-red-100 text-red-800'
        };
        return <span className={`px-2 py-1 rounded text-xs font-semibold ${colors[status] || colors.Pending}`}>{status}</span>;
      }
    },
    { 
      header: 'Type', 
      accessor: 'subscriptionType',
      render: (row) => (
        <span className={`px-2 py-1 rounded text-xs font-semibold bg-blue-50 text-blue-700`}>
          {row.subscriptionType || 'Monthly'}
        </span>
      )
    },
    { 
      header: 'Date', 
      accessor: 'paymentDate', 
      render: (row) => new Date(row.paymentDate || new Date()).toLocaleDateString()
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Payments & Subscriptions</h2>
        <p className="text-gray-600">Track revenue and subscription statuses</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <DashboardCard 
          title="Total Revenue" 
          value={`$${summary.totalRevenue.toFixed(2)}`} 
          icon={<DollarSign className="w-6 h-6" />}
          color="green"
        />
        <DashboardCard 
          title="Monthly Subs" 
          value={summary.monthlySubscribers} 
          icon={<CreditCard className="w-6 h-6" />}
          color="blue"
        />
        <DashboardCard 
          title="Yearly Subs" 
          value={summary.yearlySubscribers} 
          icon={<Users className="w-6 h-6" />}
          color="purple"
        />
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="flex flex-col md:flex-row gap-4 mb-4">
          <div className="flex-1">
            <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Search Transaction/User ID..." />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
          >
            <option value="all">All Types</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>

        {loading ? (
          <Loader text="Loading payments..." />
        ) : (
          <Table columns={columns} data={filteredPayments} />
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

export default Payments;
