import { useState, useEffect } from 'react';
import { Users, Truck, Package, TrendingUp, IndianRupee } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

interface Stats {
  totalFarmers: number;
  totalTransporters: number;
  totalRequests: number;
  activeDeliveries: number;
  completedDeliveries: number;
  totalRevenue: number;
}

export default function AdminDashboard() {
  const { profile, signOut } = useAuth();
  const [stats, setStats] = useState<Stats>({
    totalFarmers: 0,
    totalTransporters: 0,
    totalRequests: 0,
    activeDeliveries: 0,
    completedDeliveries: 0,
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      const { data: farmers } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'farmer');

      const { data: transporters } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'transporter');

      const { data: requests } = await supabase
        .from('transport_requests')
        .select('id', { count: 'exact', head: true });

      const { data: active } = await supabase
        .from('deliveries')
        .select('id', { count: 'exact', head: true })
        .in('status', ['accepted', 'in_transit']);

      const { data: completed } = await supabase
        .from('deliveries')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'delivered');

      const { data: revenue } = await supabase
        .from('deliveries')
        .select('final_cost')
        .eq('status', 'delivered')
        .not('final_cost', 'is', null);

      const totalRevenue = revenue?.reduce((sum, d) => sum + (d.final_cost || 0), 0) || 0;

      setStats({
        totalFarmers: farmers?.length || 0,
        totalTransporters: transporters?.length || 0,
        totalRequests: requests?.length || 0,
        activeDeliveries: active?.length || 0,
        completedDeliveries: completed?.length || 0,
        totalRevenue,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">AgriLink Admin</h1>
              <p className="text-sm text-gray-600">Welcome, {profile?.full_name}</p>
            </div>
            <button
              onClick={() => signOut()}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Platform Overview</h2>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Farmers</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.totalFarmers}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <Users className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Transporters</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.totalTransporters}</p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Truck className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Requests</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.totalRequests}</p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <Package className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Active Deliveries</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.activeDeliveries}</p>
                </div>
                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-orange-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Completed Deliveries</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.completedDeliveries}</p>
                </div>
                <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center">
                  <Package className="w-6 h-6 text-teal-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Total Revenue</p>
                  <p className="text-3xl font-bold text-gray-900">₹{stats.totalRevenue.toFixed(2)}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <IndianRupee className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Insights</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Average Deliveries per Farmer</span>
              <span className="font-semibold text-gray-900">
                {stats.totalFarmers > 0
                  ? (stats.totalRequests / stats.totalFarmers).toFixed(1)
                  : '0'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Completion Rate</span>
              <span className="font-semibold text-gray-900">
                {stats.totalRequests > 0
                  ? `${((stats.completedDeliveries / stats.totalRequests) * 100).toFixed(1)}%`
                  : '0%'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Average Revenue per Delivery</span>
              <span className="font-semibold text-gray-900">
                ${stats.completedDeliveries > 0
                  ? (stats.totalRevenue / stats.completedDeliveries).toFixed(2)
                  : '0.00'}
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
