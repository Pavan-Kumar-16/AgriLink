import { useState, useEffect } from 'react';
import { Truck, Package, Plus, Clock, CheckCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase, TransportRequest, Delivery } from '../../lib/supabase';
import CreateRequestModal from './CreateRequestModal';
import RequestCard from './RequestCard';
import TrackDeliveryModal from './TrackDeliveryModal';

export default function FarmerDashboard() {
  const { profile, signOut } = useAuth();
  const [requests, setRequests] = useState<TransportRequest[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTrackingDelivery, setSelectedTrackingDelivery] = useState<any | null>(null);

  useEffect(() => {
    loadData();

    // Poll data every 4 seconds to get transporter real-time coordinate updates
    const interval = setInterval(() => {
      loadData();
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  async function loadData() {
    try {
      const { data: requestsData } = await supabase
        .from('transport_requests')
        .select('*')
        .order('created_at', { ascending: false });

      const { data: deliveriesData } = await supabase
        .from('deliveries')
        .select(`
          *,
          transport_requests!inner(farmer_id)
        `)
        .order('created_at', { ascending: false });

      setRequests(requestsData || []);
      setDeliveries(deliveriesData || []);

      // If tracking modal is open, update its delivery coordinates state dynamically!
      setSelectedTrackingDelivery((prev: any) => {
        if (!prev) return null;
        const updated = (deliveriesData || []).find((d: any) => d.id === prev.id);
        return updated || prev;
      });
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  }

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const activeDeliveries = deliveries.filter(d => ['accepted', 'in_transit'].includes(d.status));
  const completedDeliveries = deliveries.filter(d => d.status === 'delivered');

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">AgriLink</h1>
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Pending Requests</p>
                <p className="text-3xl font-bold text-gray-900">{pendingRequests.length}</p>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                <Clock className="w-6 h-6 text-yellow-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Active Deliveries</p>
                <p className="text-3xl font-bold text-gray-900">{activeDeliveries.length}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Truck className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Completed</p>
                <p className="text-3xl font-bold text-gray-900">{completedDeliveries.length}</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">Transport Requests</h2>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-green-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            New Request
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No transport requests yet</h3>
            <p className="text-gray-600 mb-6">Create your first request to get started</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 bg-green-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-green-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Create Request
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {requests.map((request) => {
              const activeDelivery = deliveries.find(
                (d) => d.request_id === request.id && ['accepted', 'in_transit'].includes(d.status)
              );
              return (
                <RequestCard
                  key={request.id}
                  request={request}
                  activeDelivery={activeDelivery}
                  onTrack={() => setSelectedTrackingDelivery(activeDelivery)}
                  onUpdate={loadData}
                />
              );
            })}
          </div>
        )}
      </main>

      {showCreateModal && (
        <CreateRequestModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            loadData();
          }}
        />
      )}

      {selectedTrackingDelivery && (
        <TrackDeliveryModal
          delivery={selectedTrackingDelivery}
          onClose={() => setSelectedTrackingDelivery(null)}
        />
      )}
    </div>
  );
}
