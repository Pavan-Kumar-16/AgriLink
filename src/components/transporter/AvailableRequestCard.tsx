import { useState } from 'react';
import { MapPin, Package, TrendingUp, Truck } from 'lucide-react';
import { supabase, TransportRequest, Vehicle } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface AvailableRequestCardProps {
  request: TransportRequest;
  vehicles: Vehicle[];
  onAccept: () => void;
}

export default function AvailableRequestCard({ request, vehicles, onAccept }: AvailableRequestCardProps) {
  const { user } = useAuth();
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleAccept() {
    if (!selectedVehicle) {
      setError('Please select a vehicle');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { error: deliveryError } = await supabase.from('deliveries').insert({
        request_id: request.id,
        vehicle_id: selectedVehicle,
        transporter_id: user?.id,
        status: 'accepted',
      });

      if (deliveryError) throw deliveryError;

      const { error: requestError } = await supabase
        .from('transport_requests')
        .update({ status: 'accepted' })
        .eq('id', request.id);

      if (requestError) throw requestError;

      onAccept();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept request');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
            <Package className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{request.produce_type}</h3>
            <p className="text-sm text-gray-600">{request.quantity_kg} kg</p>
          </div>
        </div>
        <span className="text-sm text-gray-500">
          {new Date(request.created_at).toLocaleDateString()}
        </span>
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex items-start gap-2 text-sm">
          <MapPin className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-gray-600">Pickup</p>
            <p className="text-gray-900">
              {request.pickup_address || `${request.pickup_coordinates.lat.toFixed(4)}, ${request.pickup_coordinates.lng.toFixed(4)}`}
            </p>
          </div>
        </div>

        {request.destination_coordinates && (
          <div className="flex items-start gap-2 text-sm">
            <TrendingUp className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-gray-600">Destination</p>
              <p className="text-gray-900">
                {request.destination_address || `${request.destination_coordinates.lat.toFixed(4)}, ${request.destination_coordinates.lng.toFixed(4)}`}
              </p>
            </div>
          </div>
        )}

        {request.notes && (
          <div className="pt-2 border-t border-gray-100">
            <p className="text-sm text-gray-600">{request.notes}</p>
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 pt-4">
        <label htmlFor={`vehicle-${request.id}`} className="block text-sm font-medium text-gray-700 mb-2">
          Select Vehicle
        </label>
        <div className="flex gap-3">
          <select
            id={`vehicle-${request.id}`}
            value={selectedVehicle}
            onChange={(e) => {
              setSelectedVehicle(e.target.value);
              setError('');
            }}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
          >
            <option value="">Choose a vehicle</option>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.vehicle_type.charAt(0).toUpperCase() + vehicle.vehicle_type.slice(1)} - {vehicle.capacity_kg}kg
                {vehicle.license_plate ? ` (${vehicle.license_plate})` : ''}
              </option>
            ))}
          </select>
          <button
            onClick={handleAccept}
            disabled={loading || !selectedVehicle}
            className="px-6 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Truck className="w-4 h-4" />
            {loading ? 'Accepting...' : 'Accept'}
          </button>
        </div>
        {error && (
          <p className="text-sm text-red-600 mt-2">{error}</p>
        )}
      </div>
    </div>
  );
}
