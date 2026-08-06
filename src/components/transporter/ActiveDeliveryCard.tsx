import { useState, useEffect } from 'react';
import { MapPin, Package, Navigation } from 'lucide-react';
import { supabase, Delivery } from '../../lib/supabase';

interface ActiveDeliveryCardProps {
  delivery: Delivery & {
    transport_requests?: {
      produce_type: string;
      quantity_kg: number;
      pickup_coordinates: { lat: number; lng: number };
      pickup_address: string | null;
      destination_coordinates: { lat: number; lng: number } | null;
      destination_address: string | null;
    };
  };
  onUpdate: () => void;
}

export default function ActiveDeliveryCard({ delivery, onUpdate }: ActiveDeliveryCardProps) {
  const [loading, setLoading] = useState(false);
  const request = delivery.transport_requests;

  // Real GPS tracking (if active and transporter is moving)
  useEffect(() => {
    if (delivery.status !== 'in_transit') return;

    let watchId: number;
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          await supabase
            .from('deliveries')
            .update({
              current_coordinates: { lat, lng }
            })
            .eq('id', delivery.id);
        },
        (err) => console.log('Transporter GPS watch error:', err),
        { enableHighAccuracy: true }
      );
    }

    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, [delivery.status, delivery.id]);

  // Demo Location Simulator (updates coordinates automatically along the route)
  useEffect(() => {
    if (delivery.status !== 'in_transit') return;

    let step = 0;
    const totalSteps = 30;
    const interval = setInterval(async () => {
      const pLat = request?.pickup_coordinates?.lat;
      const pLng = request?.pickup_coordinates?.lng;
      const dLat = request?.destination_coordinates?.lat;
      const dLng = request?.destination_coordinates?.lng;

      if (pLat && pLng && dLat && dLng) {
        step = (step + 1) % (totalSteps + 1);
        const fraction = step / totalSteps;
        const currentLat = pLat + (dLat - pLat) * fraction;
        const currentLng = pLng + (dLng - pLng) * fraction;

        await supabase
          .from('deliveries')
          .update({
            current_coordinates: { lat: currentLat, lng: currentLng }
          })
          .eq('id', delivery.id);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [delivery.status, delivery.id, request]);

  async function updateStatus(newStatus: 'in_transit' | 'delivered') {
    setLoading(true);
    try {
      const updates: Record<string, unknown> = { status: newStatus };

      if (newStatus === 'in_transit') {
        updates.pickup_time = new Date().toISOString();
      } else if (newStatus === 'delivered') {
        updates.delivery_time = new Date().toISOString();
      }

      const { error: deliveryError } = await supabase
        .from('deliveries')
        .update(updates)
        .eq('id', delivery.id);

      if (deliveryError) throw deliveryError;

      const { error: requestError } = await supabase
        .from('transport_requests')
        .update({ status: newStatus })
        .eq('id', delivery.request_id);

      if (requestError) throw requestError;

      onUpdate();
    } catch (error) {
      console.error('Error updating status:', error);
    } finally {
      setLoading(false);
    }
  }

  function openInMaps() {
    if (request?.pickup_coordinates && request?.destination_coordinates) {
      const pLat = request.pickup_coordinates.lat;
      const pLng = request.pickup_coordinates.lng;
      const dLat = request.destination_coordinates.lat;
      const dLng = request.destination_coordinates.lng;
      window.open(`https://www.google.com/maps/dir/?api=1&origin=${pLat},${pLng}&destination=${dLat},${dLng}`, '_blank');
    } else if (request?.pickup_coordinates) {
      const { lat, lng } = request.pickup_coordinates;
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
    }
  }

  if (!request) return null;

  return (
    <div className="bg-gradient-to-br from-green-50 to-blue-50 rounded-xl shadow-sm p-6 border-2 border-green-200">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-green-600 rounded-lg flex items-center justify-center">
            <Package className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{request.produce_type}</h3>
            <p className="text-sm text-gray-600">{request.quantity_kg} kg</p>
          </div>
        </div>
        <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
          {delivery.status === 'accepted' ? 'Ready for Pickup' : 'In Transit'}
        </span>
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex items-start gap-2 text-sm">
          <MapPin className="w-4 h-4 text-gray-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-gray-600">Pickup Location</p>
            <p className="text-gray-900 font-medium">
              {request.pickup_address || `${request.pickup_coordinates.lat.toFixed(4)}, ${request.pickup_coordinates.lng.toFixed(4)}`}
            </p>
          </div>
        </div>

        {request.destination_coordinates && (
          <div className="flex items-start gap-2 text-sm">
            <Navigation className="w-4 h-4 text-gray-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-gray-600">Destination</p>
              <p className="text-gray-900 font-medium">
                {request.destination_address || `${request.destination_coordinates.lat.toFixed(4)}, ${request.destination_coordinates.lng.toFixed(4)}`}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-3 pt-4 border-t border-gray-200">
        <button
          onClick={openInMaps}
          className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-white transition-colors flex items-center justify-center gap-2"
        >
          <Navigation className="w-4 h-4" />
          Navigate
        </button>
        {delivery.status === 'accepted' ? (
          <button
            onClick={() => updateStatus('in_transit')}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {loading ? 'Updating...' : 'Start Delivery'}
          </button>
        ) : (
          <button
            onClick={() => updateStatus('delivered')}
            disabled={loading}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {loading ? 'Updating...' : 'Mark Delivered'}
          </button>
        )}
      </div>
    </div>
  );
}
