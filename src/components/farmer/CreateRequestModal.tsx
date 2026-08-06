import { useState, useEffect, useRef } from 'react';
import { X, MapPin, Navigation, Search, Info } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import L from 'leaflet';

interface CreateRequestModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

// Preset mock locations for Indian markets/mandis
const MOCK_LOCATIONS = [
  { name: 'Azadpur Mandi', address: 'Azadpur, New Delhi, Delhi 110033', lat: 28.7042, lng: 77.1685, type: 'market' },
  { name: 'Vashi Agricultural Market', address: 'Sector 19, Vashi, Navi Mumbai, Maharashtra 400703', lat: 19.0728, lng: 73.0078, type: 'market' },
  { name: 'Koyambedu Wholesale Market', address: 'Koyambedu, Chennai, Tamil Nadu 600107', lat: 13.0732, lng: 80.1915, type: 'market' },
  { name: 'Kolar Fruit Market', address: 'Kolar, Karnataka 563101', lat: 13.1368, lng: 78.1292, type: 'market' },
  { name: 'Nashik Onion Market', address: 'Lasalgaon, Nashik, Maharashtra 422306', lat: 20.1448, lng: 74.2255, type: 'market' },
  { name: 'Kalyanpur Cold Storage', address: 'Kalyanpur, Kanpur, Uttar Pradesh 208017', lat: 26.4953, lng: 80.2592, type: 'storage' },
  { name: 'Guntur Chilly Yard', address: 'Grand Trunk Road, Guntur, Andhra Pradesh 522004', lat: 16.3067, lng: 80.4365, type: 'market' },
  { name: 'Amritsar Grain Market', address: 'Bhagat Namdev Ji Road, Amritsar, Punjab 143001', lat: 31.6214, lng: 74.8785, type: 'market' }
];

// Porter / Rapido vehicle options (Mini Truck & Large Truck only)
const VEHICLE_OPTIONS = [
  {
    id: 'mini_truck',
    name: 'Mini Truck (Tata Ace)',
    capacity: 'Up to 850 kg',
    baseFare: 250,
    ratePerKm: 20,
    description: 'Popular choice for standard farm produce loads',
    icon: 'tata_ace'
  },
  {
    id: 'large_truck',
    name: 'Large Truck (6-Tyre)',
    capacity: 'Up to 5 Tons',
    baseFare: 1200,
    ratePerKm: 38,
    description: 'Bulk commercial transport to distant states',
    icon: 'truck'
  }
];

const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Custom Leaflet Icons using DivIcon to avoid asset import bugs
const pickupIcon = L.divIcon({
  className: 'custom-pickup-marker',
  html: `
    <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 24px; height: 24px;">
      <div class="pulse-ring" style="position: absolute; width: 24px; height: 24px; background: rgba(16, 185, 129, 0.3); border-radius: 50%;"></div>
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
      <div class="pulse-ring" style="position: absolute; width: 24px; height: 24px; background: rgba(249, 115, 22, 0.3); border-radius: 50%;"></div>
      <div style="position: absolute; width: 12px; height: 12px; background: #F97316; border: 2px solid white; border-radius: 2px; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

export default function CreateRequestModal({ onClose, onSuccess }: CreateRequestModalProps) {
  const { user } = useAuth();
  const [produceType, setProduceType] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Location Selector States - default empty for user input
  const [pickupSearch, setPickupSearch] = useState('');
  const [pickupLat, setPickupLat] = useState('');
  const [pickupLng, setPickupLng] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');

  const [destSearch, setDestSearch] = useState('');
  const [destinationLat, setDestinationLat] = useState('');
  const [destinationLng, setDestinationLng] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');

  const [activeSelection, setActiveSelection] = useState<'pickup' | 'destination'>('pickup');
  const [showPickupSuggest, setShowPickupSuggest] = useState(false);
  const [showDestSuggest, setShowDestSuggest] = useState(false);

  const [filteredPickupSuggest, setFilteredPickupSuggest] = useState<any[]>(MOCK_LOCATIONS);
  const [filteredDestSuggest, setFilteredDestSuggest] = useState<any[]>(MOCK_LOCATIONS);

  const [distance, setDistance] = useState(0);
  const [routeCoordinates, setRouteCoordinates] = useState<[number, number][]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState(VEHICLE_OPTIONS[0]); // Default Tata Ace (now first item)
  const [estimatedCost, setEstimatedCost] = useState(0);

  // Leaflet map refs
  const mapRef = useRef<L.Map | null>(null);
  const pickupMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);

  const activeSelectionRef = useRef(activeSelection);
  useEffect(() => {
    activeSelectionRef.current = activeSelection;
  }, [activeSelection]);

  // Leaflet Map Initialization
  useEffect(() => {
    const map = L.map('leaflet-map', {
      center: [20.5937, 78.9629], // Center of India
      zoom: 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    mapRef.current = map;

    // Handle clicking map to set pins
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const latStr = lat.toFixed(6);
      const lngStr = lng.toFixed(6);
      const addr = `Pin on Map (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

      if (activeSelectionRef.current === 'pickup') {
        setPickupLat(latStr);
        setPickupLng(lngStr);
        setPickupAddress(addr);
        setPickupSearch(addr);
      } else {
        setDestinationLat(latStr);
        setDestinationLng(lngStr);
        setDestinationAddress(addr);
        setDestSearch(addr);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update Leaflet Markers and Polyline route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Pickup Marker
    if (pickupLat && pickupLng) {
      const lat = parseFloat(pickupLat);
      const lng = parseFloat(pickupLng);
      if (!isNaN(lat) && !isNaN(lng)) {
        if (pickupMarkerRef.current) {
          pickupMarkerRef.current.setLatLng([lat, lng]);
        } else {
          pickupMarkerRef.current = L.marker([lat, lng], { icon: pickupIcon }).addTo(map)
            .bindPopup('<b>Pickup Point</b>')
            .openPopup();
        }
      }
    } else {
      if (pickupMarkerRef.current) {
        pickupMarkerRef.current.remove();
        pickupMarkerRef.current = null;
      }
    }

    // Destination Marker
    if (destinationLat && destinationLng) {
      const lat = parseFloat(destinationLat);
      const lng = parseFloat(destinationLng);
      if (!isNaN(lat) && !isNaN(lng)) {
        if (destMarkerRef.current) {
          destMarkerRef.current.setLatLng([lat, lng]);
        } else {
          destMarkerRef.current = L.marker([lat, lng], { icon: destinationIcon }).addTo(map)
            .bindPopup('<b>Destination Point</b>')
            .openPopup();
        }
      }
    } else {
      if (destMarkerRef.current) {
        destMarkerRef.current.remove();
        destMarkerRef.current = null;
      }
    }

    // Route line
    if (routeCoordinates && routeCoordinates.length > 0) {
      if (routePolylineRef.current) {
        routePolylineRef.current.setLatLngs(routeCoordinates);
      } else {
        routePolylineRef.current = L.polyline(routeCoordinates, {
          color: '#10B981',
          weight: 5,
          opacity: 0.8
        }).addTo(map);
      }

      // Auto-fit screen bounds
      const bounds = L.latLngBounds(routeCoordinates);
      map.fitBounds(bounds, { padding: [50, 50] });
    } else {
      if (routePolylineRef.current) {
        routePolylineRef.current.remove();
        routePolylineRef.current = null;
      }

      // If only one pin is set, center on it
      if (pickupLat && pickupLng && (!destinationLat || !destinationLng)) {
        const lat = parseFloat(pickupLat);
        const lng = parseFloat(pickupLng);
        if (!isNaN(lat) && !isNaN(lng)) {
          map.setView([lat, lng], 12);
        }
      } else if (destinationLat && destinationLng && (!pickupLat || !pickupLng)) {
        const lat = parseFloat(destinationLat);
        const lng = parseFloat(destinationLng);
        if (!isNaN(lat) && !isNaN(lng)) {
          map.setView([lat, lng], 12);
        }
      }
    }
  }, [pickupLat, pickupLng, destinationLat, destinationLng, routeCoordinates]);

  // Fetch real geocoding search results for Indian pickup address (debounced)
  useEffect(() => {
    if (!pickupSearch || pickupSearch.startsWith('Pin on Map') || pickupSearch.startsWith('Current Location') || pickupSearch.length < 3) {
      setFilteredPickupSuggest(MOCK_LOCATIONS.filter(loc =>
        loc.name.toLowerCase().includes(pickupSearch.toLowerCase()) ||
        loc.address.toLowerCase().includes(pickupSearch.toLowerCase())
      ));
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(pickupSearch)}&countrycodes=in&limit=5`;
        const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            const suggestions = data.map((item: any) => ({
              name: item.display_name.split(',')[0],
              address: item.display_name,
              lat: parseFloat(item.lat),
              lng: parseFloat(item.lon),
              type: 'location'
            }));
            setFilteredPickupSuggest(suggestions);
          }
        }
      } catch (err) {
        console.error('Nominatim error:', err);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [pickupSearch]);

  // Fetch real geocoding search results for Indian destination address (debounced)
  useEffect(() => {
    if (!destSearch || destSearch.startsWith('Pin on Map') || destSearch.startsWith('Current Location') || destSearch.length < 3) {
      setFilteredDestSuggest(MOCK_LOCATIONS.filter(loc =>
        loc.name.toLowerCase().includes(destSearch.toLowerCase()) ||
        loc.address.toLowerCase().includes(destSearch.toLowerCase())
      ));
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(destSearch)}&countrycodes=in&limit=5`;
        const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            const suggestions = data.map((item: any) => ({
              name: item.display_name.split(',')[0],
              address: item.display_name,
              lat: parseFloat(item.lat),
              lng: parseFloat(item.lon),
              type: 'location'
            }));
            setFilteredDestSuggest(suggestions);
          }
        }
      } catch (err) {
        console.error('Nominatim error:', err);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [destSearch]);

  // Fetch real driving route and distance using OSRM
  useEffect(() => {
    if (pickupLat && pickupLng && destinationLat && destinationLng) {
      const pLat = parseFloat(pickupLat);
      const pLng = parseFloat(pickupLng);
      const dLat = parseFloat(destinationLat);
      const dLng = parseFloat(destinationLng);

      if (!isNaN(pLat) && !isNaN(pLng) && !isNaN(dLat) && !isNaN(dLng)) {
        const fetchRouteData = async () => {
          try {
            const url = `https://router.project-osrm.org/route/v1/driving/${pLng},${pLat};${dLng},${dLat}?overview=full&geometries=geojson`;
            const res = await fetch(url);
            if (res.ok) {
              const data = await res.json();
              if (data.routes && data.routes.length > 0) {
                const route = data.routes[0];
                const distKm = route.distance / 1000;
                const coords = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]);
                setDistance(distKm);
                setRouteCoordinates(coords);
                return;
              }
            }
          } catch (err) {
            console.error('OSRM route error:', err);
          }

          // Fallback to straight-line distance if OSRM fails
          const dist = getDistanceKm(pLat, pLng, dLat, dLng);
          setDistance(dist);
          setRouteCoordinates([[pLat, pLng], [dLat, dLng]]);
        };

        fetchRouteData();
      }
    } else {
      setDistance(0);
      setRouteCoordinates([]);
    }
  }, [pickupLat, pickupLng, destinationLat, destinationLng]);

  // Update dynamic estimated cost when distance or selected vehicle changes
  useEffect(() => {
    if (distance > 0) {
      const cost = selectedVehicle.baseFare + distance * selectedVehicle.ratePerKm;
      setEstimatedCost(cost);
    } else {
      setEstimatedCost(0);
    }
  }, [distance, selectedVehicle]);

  // Geolocation API
  function getCurrentLocation(isPickup: boolean) {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toString();
        const lng = position.coords.longitude.toString();
        const addr = `Current Location (${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)})`;

        if (isPickup) {
          setPickupLat(lat);
          setPickupLng(lng);
          setPickupAddress(addr);
          setPickupSearch(addr);
        } else {
          setDestinationLat(lat);
          setDestinationLng(lng);
          setDestinationAddress(addr);
          setDestSearch(addr);
        }
      },
      () => {
        setError('Unable to retrieve your location');
      }
    );
  }

  const selectPickupPreset = (loc: any) => {
    setPickupLat(loc.lat.toString());
    setPickupLng(loc.lng.toString());
    setPickupAddress(loc.address || loc.name);
    setPickupSearch(loc.name);
    setShowPickupSuggest(false);
  };

  const selectDestPreset = (loc: any) => {
    setDestinationLat(loc.lat.toString());
    setDestinationLng(loc.lng.toString());
    setDestinationAddress(loc.address || loc.name);
    setDestSearch(loc.name);
    setShowDestSuggest(false);
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!pickupLat || !pickupLng) {
        throw new Error('Pickup location is required');
      }
      if (!destinationLat || !destinationLng) {
        throw new Error('Destination location is required');
      }

      const pickupCoords = {
        lat: parseFloat(pickupLat),
        lng: parseFloat(pickupLng),
      };

      const destinationCoords = {
        lat: parseFloat(destinationLat),
        lng: parseFloat(destinationLng),
      };

      // Appending Selected Vehicle specifications to Notes so Transporters know details
      const vehicleDetails = `[Vehicle Requested: ${selectedVehicle.name}]`;
      const finalNotes = notes ? `${vehicleDetails} ${notes}` : vehicleDetails;

      const { error } = await supabase.from('transport_requests').insert({
        farmer_id: user?.id,
        produce_type: produceType,
        quantity_kg: parseFloat(quantity),
        pickup_location: `POINT(${pickupCoords.lng} ${pickupCoords.lat})`,
        pickup_coordinates: pickupCoords,
        pickup_address: pickupAddress || null,
        destination_coordinates: destinationCoords,
        destination_address: destinationAddress || null,
        estimated_distance_km: parseFloat(distance.toFixed(2)),
        estimated_cost: parseFloat(estimatedCost.toFixed(2)),
        notes: finalNotes || null,
        status: 'pending',
      });

      if (error) throw error;
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
      {/* Custom styles for Leaflet pulse markers and custom scrollbars */}
      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes markerPulse {
          0% { transform: scale(0.5); opacity: 1; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        .pulse-ring {
          animation: markerPulse 1.8s infinite ease-out;
        }
        /* Custom scrollbar for vehicle list */
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f1f1;
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}} />
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100">

        {/* Header */}
        <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Request Smart Transport</h2>
            <p className="text-xs text-gray-500 mt-0.5">Define your cargo details and map your delivery route</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1.5 hover:bg-gray-50 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Form and Map Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">

          {/* Left Panel: Form Controls */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 p-6 space-y-5 border-r border-gray-100 flex flex-col justify-between overflow-y-auto max-h-[75vh] lg:max-h-none">
            <div className="space-y-4">

              {/* Product Info Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="produceType" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Produce Type
                  </label>
                  <input
                    id="produceType"
                    type="text"
                    required
                    value={produceType}
                    onChange={(e) => setProduceType(e.target.value)}
                    placeholder="e.g., Tomatoes, Rice, Cassava"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm transition-all"
                  />
                </div>

                <div>
                  <label htmlFor="quantity" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Quantity (kg)
                  </label>
                  <input
                    id="quantity"
                    type="number"
                    required
                    min="1"
                    step="0.1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="Total weight in kg"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm transition-all"
                  />
                </div>
              </div>

              {/* Ride-Hailing Address Selector (Uber/Rapido style) */}
              <div className="bg-gray-50 border border-gray-100 rounded-2xl p-5 relative mt-2">
                <div className="font-semibold text-sm text-gray-900 mb-4 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-green-600" />
                  Route Details
                </div>

                {/* Vertical Connector Line Graphic */}
                <div className="absolute left-[33px] top-[72px] bottom-[68px] w-0.5 border-l-2 border-dashed border-gray-300 pointer-events-none"></div>

                <div className="space-y-4 relative">

                  {/* Pickup Search Field */}
                  <div className="relative">
                    <div className="flex items-start gap-3">
                      <div className="w-4 h-4 rounded-full bg-green-500 border-2 border-white ring-2 ring-green-100 flex-shrink-0 mt-3 z-10"></div>
                      <div className="flex-1 relative">
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Enter Pickup Address (Search places in India)"
                            value={pickupSearch}
                            onChange={(e) => {
                              setPickupSearch(e.target.value);
                              setShowPickupSuggest(true);
                            }}
                            onFocus={() => {
                              setShowPickupSuggest(true);
                              setActiveSelection('pickup');
                            }}
                            className={`w-full pl-9 pr-4 py-2 border rounded-xl text-sm transition-all ${activeSelection === 'pickup'
                                ? 'border-green-500 ring-2 ring-green-100 bg-white'
                                : 'border-gray-200 bg-white'
                              }`}
                          />
                          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                        </div>

                        {/* Dropdown Suggestions */}
                        {showPickupSuggest && pickupSearch && (
                          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-100 rounded-xl shadow-xl max-h-48 overflow-y-auto z-40">
                            {filteredPickupSuggest.length === 0 ? (
                              <div className="px-4 py-2.5 text-xs text-gray-500">No matching locations found</div>
                            ) : (
                              filteredPickupSuggest.map((loc, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => selectPickupPreset(loc)}
                                  className="w-full text-left px-4 py-2.5 hover:bg-gray-50 flex items-start gap-2 border-b border-gray-50 last:border-0"
                                >
                                  <MapPin className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                                  <div>
                                    <div className="font-semibold text-xs text-gray-900">{loc.name}</div>
                                    <div className="text-[10px] text-gray-500 mt-0.5">{loc.address}</div>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Destination Search Field */}
                  <div className="relative">
                    <div className="flex items-start gap-3">
                      <div className="w-4 h-4 bg-orange-600 border-2 border-white ring-2 ring-orange-100 flex-shrink-0 mt-3 z-10"></div>
                      <div className="flex-1 relative">
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Enter Destination Address (Search places in India)"
                            value={destSearch}
                            onChange={(e) => {
                              setDestSearch(e.target.value);
                              setShowDestSuggest(true);
                            }}
                            onFocus={() => {
                              setShowDestSuggest(true);
                              setActiveSelection('destination');
                            }}
                            className={`w-full pl-9 pr-4 py-2 border rounded-xl text-sm transition-all ${activeSelection === 'destination'
                                ? 'border-orange-500 ring-2 ring-orange-100 bg-white'
                                : 'border-gray-200 bg-white'
                              }`}
                          />
                          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                        </div>

                        {/* Dropdown Suggestions */}
                        {showDestSuggest && destSearch && (
                          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-100 rounded-xl shadow-xl max-h-48 overflow-y-auto z-40">
                            {filteredDestSuggest.length === 0 ? (
                              <div className="px-4 py-2.5 text-xs text-gray-500">No matching locations found</div>
                            ) : (
                              filteredDestSuggest.map((loc, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => selectDestPreset(loc)}
                                  className="w-full text-left px-4 py-2.5 hover:bg-gray-50 flex items-start gap-2 border-b border-gray-50 last:border-0"
                                >
                                  <MapPin className="w-4 h-4 text-orange-600 mt-0.5 flex-shrink-0" />
                                  <div>
                                    <div className="font-semibold text-xs text-gray-900">{loc.name}</div>
                                    <div className="text-[10px] text-gray-500 mt-0.5">{loc.address}</div>
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                </div>

                {/* Helper buttons */}
                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <button
                    type="button"
                    onClick={() => getCurrentLocation(activeSelection === 'pickup')}
                    className="text-green-600 hover:text-green-700 font-semibold flex items-center gap-1"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Use Current GPS Location
                  </button>
                  <span className="text-gray-400">
                    Currently placing: <strong>{activeSelection}</strong>
                  </span>
                </div>
              </div>

              {/* Porter/Rapido-Style Vehicle Selection Section */}
              {distance > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Select Vehicle (Porter / Rapido style)
                  </label>
                  <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                    {VEHICLE_OPTIONS.map((vehicle) => {
                      const estFare = vehicle.baseFare + distance * vehicle.ratePerKm;
                      const isSelected = selectedVehicle.id === vehicle.id;
                      return (
                        <button
                          key={vehicle.id}
                          type="button"
                          onClick={() => setSelectedVehicle(vehicle)}
                          className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${isSelected
                              ? 'border-green-600 bg-green-50/50 ring-2 ring-green-100'
                              : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-2xl">
                              {vehicle.icon === 'bike' && '🏍️'}
                              {vehicle.icon === 'auto' && '🛺'}
                              {vehicle.icon === 'tata_ace' && '🚚'}
                              {vehicle.icon === 'pickup' && '🛻'}
                              {vehicle.icon === 'truck' && '🚛'}
                            </span>
                            <div>
                              <div className="font-bold text-xs text-gray-900 flex items-center gap-1.5">
                                {vehicle.name}
                                <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                                  {vehicle.capacity}
                                </span>
                              </div>
                              <div className="text-[10px] text-gray-500 mt-0.5">{vehicle.description}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-extrabold text-sm text-green-700">
                              ₹{estFare.toFixed(0)}
                            </div>
                            <div className="text-[9px] text-gray-400 mt-0.5">₹{vehicle.ratePerKm}/km</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Ride estimates info card */}
              {distance > 0 && (
                <div className="grid grid-cols-2 gap-4 bg-gradient-to-r from-emerald-600 to-green-600 border border-emerald-500 rounded-2xl p-4 text-white shadow-md">
                  <div className="space-y-0.5">
                    <span className="text-[9px] uppercase font-bold text-emerald-100 tracking-wider">Total Distance</span>
                    <div className="text-xl font-extrabold flex items-baseline gap-0.5">
                      {distance.toFixed(1)} <span className="text-xs font-semibold">km</span>
                    </div>
                  </div>
                  <div className="space-y-0.5 border-l border-emerald-500 pl-4">
                    <span className="text-[9px] uppercase font-bold text-emerald-100 tracking-wider">Est. Trip Fare ({selectedVehicle.name})</span>
                    <div className="text-xl font-extrabold">
                      ₹{estimatedCost.toFixed(2)}
                    </div>
                  </div>
                </div>
              )}

              {/* Additional Notes */}
              <div>
                <label htmlFor="notes" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Special Instructions
                </label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. Needs refrigerated truck, fragile handling"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm transition-all resize-none"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs mt-3">
                {error}
              </div>
            )}

            {/* Footer actions */}
            <div className="flex gap-3 pt-6 border-t border-gray-100 mt-5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-2.5 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed shadow-sm text-sm"
              >
                {loading ? 'Submitting...' : 'Confirm Request'}
              </button>
            </div>
          </form>

          {/* Right Panel: Interactive Leaflet Map */}
          <div className="lg:col-span-5 bg-slate-900 relative flex flex-col h-[350px] lg:h-auto min-h-[350px]">

            {/* Map Interaction Toolbar Overlay */}
            <div className="absolute top-4 left-4 right-4 z-[1000] flex gap-2">
              <button
                type="button"
                onClick={() => setActiveSelection('pickup')}
                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5 ${activeSelection === 'pickup'
                    ? 'bg-green-600 text-white border-2 border-white'
                    : 'bg-white text-gray-800 hover:bg-gray-50 border border-gray-200'
                  }`}
              >
                <span className="h-2 w-2 rounded-full bg-green-500 border border-white"></span>
                Set Pickup Pin
              </button>
              <button
                type="button"
                onClick={() => setActiveSelection('destination')}
                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5 ${activeSelection === 'destination'
                    ? 'bg-orange-600 text-white border-2 border-white'
                    : 'bg-white text-gray-800 hover:bg-gray-50 border border-gray-200'
                  }`}
              >
                <span className="h-2 w-2 bg-orange-600 border border-white"></span>
                Set Destination Pin
              </button>
            </div>

            {/* Click Map Helper Banner */}
            <div className="absolute bottom-4 left-4 right-4 z-[1000] bg-slate-950/80 backdrop-blur-xs text-white/90 text-[10px] px-3 py-2 rounded-lg text-center font-medium border border-white/10 flex items-center justify-center gap-1 pointer-events-none">
              <Info className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
              Click anywhere on the map to position your active pin
            </div>

            {/* Leaflet map container */}
            <div
              id="leaflet-map"
              className="w-full h-full min-h-[350px] flex-1 z-0 rounded-b-2xl lg:rounded-r-2xl lg:rounded-bl-none"
            ></div>
          </div>

        </div>
      </div>
    </div>
  );
}
