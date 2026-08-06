import { useState, useEffect } from 'react';
import { Truck, MapPin, Package, IndianRupee, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase, TransportRequest, Vehicle, Delivery } from '../../lib/supabase';
import AvailableRequestCard from './AvailableRequestCard';
import ActiveDeliveryCard from './ActiveDeliveryCard';
import VehicleManagement from './VehicleManagement';

export default function TransporterDashboard() {
  const { profile, signOut } = useAuth();
  const [availableRequests, setAvailableRequests] = useState<TransportRequest[]>([]);
  const [activeDeliveries, setActiveDeliveries] = useState<Delivery[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [showVehicleManagement, setShowVehicleManagement] = useState(false);
  const [totalEarnings, setTotalEarnings] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const { data: requestsData } = await supabase
        .from('transport_requests')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      const { data: deliveriesData } = await supabase
        .from('deliveries')
        .select(`
          *,
          transport_requests(*)
        `)
        .in('status', ['accepted', 'in_transit'])
        .order('created_at', { ascending: false });

      const { data: vehiclesData } = await supabase
        .from('vehicles')
        .select('*')
        .order('created_at', { ascending: false });

      const { data: completedData } = await supabase
        .from('deliveries')
        .select('final_cost')
        .eq('status', 'delivered')
        .not('final_cost', 'is', null);

      const earnings = completedData?.reduce((sum, d) => sum + (d.final_cost || 0), 0) || 0;

      setAvailableRequests(requestsData || []);
      setActiveDeliveries(deliveriesData || []);
      setVehicles(vehiclesData || []);
      setTotalEarnings(earnings);
    } catch (error) {
      console.error('Error loading data:', error);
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
              <h1 className="text-2xl font-bold text-gray-900">AgriLink Transporter</h1>
              <p className="text-sm text-gray-600">Welcome, {profile?.full_name}</p>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setShowVehicleManagement(true)}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
              >
                <Settings className="w-5 h-5" />
                <span className="hidden sm:inline">Vehicles</span>
              </button>
              <button
                onClick={() => signOut()}
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Available Requests</p>
                <p className="text-3xl font-bold text-gray-900">{availableRequests.length}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Active Deliveries</p>
                <p className="text-3xl font-bold text-gray-900">{activeDeliveries.length}</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <Truck className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Earnings</p>
                <p className="text-3xl font-bold text-gray-900">₹{totalEarnings.toFixed(2)}</p>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                <IndianRupee className="w-6 h-6 text-yellow-600" />
              </div>
            </div>
          </div>
        </div>

        {vehicles.length === 0 && !loading && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 mb-8">
            <div className="flex items-start gap-3">
              <Truck className="w-6 h-6 text-yellow-600 mt-0.5" />
              <div>
                <h3 className="font-medium text-yellow-900 mb-1">Add Your Vehicle</h3>
                <p className="text-sm text-yellow-700 mb-3">
                  You need to add at least one vehicle to accept delivery requests.
                </p>
                <button
                  onClick={() => setShowVehicleManagement(true)}
                  className="text-sm font-medium text-yellow-900 underline hover:no-underline"
                >
                  Add Vehicle Now
                </button>
              </div>
            </div>
          </div>
        )}

        {activeDeliveries.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Active Deliveries</h2>
            <div className="grid grid-cols-1 gap-4">
              {activeDeliveries.map((delivery) => (
                <ActiveDeliveryCard
                  key={delivery.id}
                  delivery={delivery}
                  onUpdate={loadData}
                />
              ))}
            </div>
          </div>
        )}

        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-4">Available Requests</h2>
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : availableRequests.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm p-12 text-center">
              <MapPin className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No available requests</h3>
              <p className="text-gray-600">Check back later for new transport requests</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {availableRequests.map((request) => (
                <AvailableRequestCard
                  key={request.id}
                  request={request}
                  vehicles={vehicles}
                  onAccept={loadData}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {showVehicleManagement && (
        <VehicleManagement
          vehicles={vehicles}
          onClose={() => setShowVehicleManagement(false)}
          onUpdate={loadData}
        />
      )}
    </div>
  );
}
