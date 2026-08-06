import { Clock, MapPin, Package, TrendingUp, Truck } from 'lucide-react';
import { TransportRequest } from '../../lib/supabase';

interface RequestCardProps {
  request: TransportRequest;
  activeDelivery?: any;
  onTrack?: () => void;
  onUpdate: () => void;
}

export default function RequestCard({ request, activeDelivery, onTrack }: RequestCardProps) {
  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800',
    accepted: 'bg-blue-100 text-blue-800',
    in_transit: 'bg-green-100 text-green-800',
    delivered: 'bg-gray-100 text-gray-800',
    cancelled: 'bg-red-100 text-red-800',
  };

  const statusText = {
    pending: 'Pending',
    accepted: 'Accepted',
    in_transit: 'In Transit',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
            <Package className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{request.produce_type}</h3>
            <p className="text-sm text-gray-600">{request.quantity_kg} kg</p>
          </div>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-sm font-medium ${statusColors[request.status]}`}
        >
          {statusText[request.status]}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-start gap-2 text-sm">
          <MapPin className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-gray-600">Pickup</p>
            <p className="text-gray-900 font-semibold text-xs">
              {request.pickup_address || `${request.pickup_coordinates.lat.toFixed(4)}, ${request.pickup_coordinates.lng.toFixed(4)}`}
            </p>
          </div>
        </div>

        {request.destination_coordinates && (
          <div className="flex items-start gap-2 text-sm">
            <TrendingUp className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-gray-600">Destination</p>
              <p className="text-gray-900 font-semibold text-xs">
                {request.destination_address || `${request.destination_coordinates.lat.toFixed(4)}, ${request.destination_coordinates.lng.toFixed(4)}`}
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Clock className="w-4 h-4" />
          <span>Created {new Date(request.created_at).toLocaleDateString()}</span>
        </div>

        {request.notes && (
          <div className="mt-3 pt-3 border-t border-gray-100">
            <p className="text-xs text-gray-600">{request.notes}</p>
          </div>
        )}

        {/* Live Tracking Trigger Button */}
        {activeDelivery && (
          <div className="mt-4 pt-3 border-t border-gray-100">
            <button
              onClick={onTrack}
              type="button"
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition-all shadow-md hover:shadow-lg transform active:scale-[0.98]"
            >
              <Truck className="w-4 h-4 animate-bounce" />
              Track Live Location
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
