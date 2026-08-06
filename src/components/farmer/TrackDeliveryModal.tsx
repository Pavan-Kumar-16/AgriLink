import { useEffect, useRef, useState } from 'react';
import { X, Navigation, Shield, Phone, MessageSquare } from 'lucide-react';
import L from 'leaflet';

interface TrackDeliveryModalProps {
  delivery: any;
  onClose: () => void;
}

// Custom Leaflet Icons
const pickupIcon = L.divIcon({
  className: 'custom-pickup-marker',
  html: `
    <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 24px; height: 24px;">
      <div style="position: absolute; width: 12px; height: 12px; background: #10B981; border: 2px solid white; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const destinationIcon = L.divIcon({
  className: 'custom-dest-marker',
  html: `
    <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 24px; height: 24px;">
      <div style="position: absolute; width: 12px; height: 12px; background: #F97316; border: 2px solid white; border-radius: 2px; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const truckIcon = L.divIcon({
  className: 'custom-truck-marker',
  html: `
    <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 36px; height: 36px;">
      <div class="pulse-ring" style="position: absolute; width: 36px; height: 36px; background: rgba(59, 130, 246, 0.3); border-radius: 50%;"></div>
      <div style="position: absolute; width: 24px; height: 24px; background: #3B82F6; border: 2px solid white; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px rgba(0,0,0,0.2);">
        <span style="font-size: 14px;">🚚</span>
      </div>
    </div>
  `,
  iconSize: [36, 36],
  iconAnchor: [18, 18]
});

export default function TrackDeliveryModal({ delivery, onClose }: TrackDeliveryModalProps) {
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const truckMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);

  const request = delivery.transport_requests || {};
  const pickup = request.pickup_coordinates || {};
  const destination = request.destination_coordinates || {};
  
  const [remainingDistance, setRemainingDistance] = useState<number | null>(null);

  // Initialize Map
  useEffect(() => {
    const map = L.map('tracking-map', {
      center: [20.5937, 78.9629],
      zoom: 5,
      zoomControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    mapRef.current = map;

    // Load static markers
    if (pickup.lat && pickup.lng) {
      pickupMarkerRef.current = L.marker([pickup.lat, pickup.lng], { icon: pickupIcon }).addTo(map)
        .bindPopup(`<b>Pickup:</b> ${request.pickup_address || 'Pickup Mandi'}`);
    }

    if (destination.lat && destination.lng) {
      destMarkerRef.current = L.marker([destination.lat, destination.lng], { icon: destinationIcon }).addTo(map)
        .bindPopup(`<b>Destination:</b> ${request.destination_address || 'Destination Mandi'}`);
    }

    // Load OSRM Route
    if (pickup.lat && pickup.lng && destination.lat && destination.lng) {
      const fetchRoute = async () => {
        try {
          const url = `https://router.project-osrm.org/route/v1/driving/${pickup.lng},${pickup.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            if (data.routes && data.routes.length > 0) {
              const coords = data.routes[0].geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]);
              const polyline = L.polyline(coords, {
                color: '#10B981',
                weight: 5,
                opacity: 0.7
              }).addTo(map);
              routePolylineRef.current = polyline;

              // Fit bounds
              map.fitBounds(polyline.getBounds(), { padding: [50, 50] });
            }
          }
        } catch (err) {
          console.error('Error fetching tracking route:', err);
          // Fallback to straight line
          const polyline = L.polyline([[pickup.lat, pickup.lng], [destination.lat, destination.lng]], { color: '#10B981', weight: 5 }).addTo(map);
          routePolylineRef.current = polyline;
        }
      };
      fetchRoute();
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [pickup.lat, pickup.lng, destination.lat, destination.lng]);

  // Handle live updates to delivery coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Get current coords from delivery
    const liveCoords = delivery.current_coordinates || delivery.pickup_coordinates || pickup;
    if (liveCoords.lat && liveCoords.lng) {
      const lat = parseFloat(liveCoords.lat);
      const lng = parseFloat(liveCoords.lng);
      
      // Draw or update truck marker
      if (truckMarkerRef.current) {
        truckMarkerRef.current.setLatLng([lat, lng]);
      } else {
        truckMarkerRef.current = L.marker([lat, lng], { icon: truckIcon }).addTo(map)
          .bindPopup('<b>Live Truck Location</b>')
          .openPopup();
      }

      // Calculate distance remaining (using OSRM or straight-line approximation)
      if (destination.lat && destination.lng) {
        const R = 6371; // Earth's radius in km
        const dLat = (destination.lat - lat) * Math.PI / 180;
        const dLon = (destination.lng - lng) * Math.PI / 180;
        const a = 
          Math.sin(dLat/2) * Math.sin(dLat/2) +
          Math.cos(lat * Math.PI / 180) * Math.cos(destination.lat * Math.PI / 180) * 
          Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        setRemainingDistance(R * c);
      }
    }
  }, [delivery.current_coordinates, destination.lat, destination.lng, pickup]);

  const driverName = delivery.profiles?.full_name || 'AgriLink Transporter';
  const driverPhone = delivery.profiles?.phone || '+91 98765 43210';

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
      {/* Pulse Animation Style */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes trackingPulse {
          0% { transform: scale(0.5); opacity: 1; }
          100% { transform: scale(2.0); opacity: 0; }
        }
        .pulse-ring {
          animation: trackingPulse 2s infinite ease-out;
        }
      `}} />
      <div className="bg-white rounded-2xl max-w-4xl w-full h-[85vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100">
        
        {/* Header */}
        <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between z-10 flex-shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
              </span>
              Live Delivery Tracking
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">Tracking {request.produce_type || 'Cargo'} ({request.quantity_kg || 0} kg)</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1.5 hover:bg-gray-50 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Map and Info Layout */}
        <div className="flex-1 flex flex-col md:flex-row relative">
          
          {/* Map Container */}
          <div id="tracking-map" className="flex-1 h-full min-h-[300px] z-0"></div>

          {/* Sidebar Tracking Info Panel */}
          <div className="w-full md:w-80 bg-white border-t md:border-t-0 md:border-l border-gray-100 flex flex-col justify-between p-6 z-10 flex-shrink-0">
            <div className="space-y-6">
              
              {/* Trip Stats */}
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Trip Progress</h3>
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-blue-700 tracking-wider">Distance Left</p>
                      <p className="text-xl font-extrabold text-blue-950 mt-0.5">
                        {remainingDistance !== null ? `${remainingDistance.toFixed(1)} km` : 'Calculating...'}
                      </p>
                    </div>
                    <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white">
                      <Navigation className="w-5 h-5 rotate-45" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-gray-50 border border-gray-100 rounded-xl p-3">
                      <span className="text-[9px] uppercase font-bold text-gray-500 tracking-wider">Speed</span>
                      <p className="text-sm font-extrabold text-gray-900 mt-0.5">45 km/h</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-100 rounded-xl p-3">
                      <span className="text-[9px] uppercase font-bold text-gray-500 tracking-wider">Status</span>
                      <p className="text-sm font-extrabold text-green-700 mt-0.5 capitalize">{delivery.status.replace('_', ' ')}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Driver Details */}
              <div className="pt-6 border-t border-gray-100">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Transporter Details</h3>
                <div className="flex items-center gap-3 bg-gray-50 border border-gray-100 rounded-xl p-4">
                  <div className="w-10 h-10 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                    {driverName.split(' ').map((n: string) => n[0]).join('')}
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-gray-900">{driverName}</h4>
                    <p className="text-[10px] text-gray-500 mt-0.5">{driverPhone}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-3">
                  <a
                    href={`tel:${driverPhone}`}
                    className="flex items-center justify-center gap-1.5 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                  <button
                    type="button"
                    className="flex items-center justify-center gap-1.5 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-50 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Chat
                  </button>
                </div>
              </div>

            </div>

            {/* Verification Security Badge */}
            <div className="pt-6 border-t border-gray-100 flex items-center gap-2 text-[10px] text-gray-400">
              <Shield className="w-4 h-4 text-green-600 flex-shrink-0" />
              <span>Real-time GPS secured by AgriLink Optimization</span>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
