import { useState } from 'react';
import { X, Truck, Plus, Trash2 } from 'lucide-react';
import { supabase, Vehicle, VehicleType } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface VehicleManagementProps {
  vehicles: Vehicle[];
  onClose: () => void;
  onUpdate: () => void;
}

export default function VehicleManagement({ vehicles, onClose, onUpdate }: VehicleManagementProps) {
  const { user } = useAuth();
  const [showAddForm, setShowAddForm] = useState(false);
  const [vehicleType, setVehicleType] = useState<VehicleType>('pickup');
  const [capacity, setCapacity] = useState('');
  const [costPerKm, setCostPerKm] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleAddVehicle(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error } = await supabase.from('vehicles').insert({
        transporter_id: user?.id,
        vehicle_type: vehicleType,
        capacity_kg: parseFloat(capacity),
        cost_per_km: parseFloat(costPerKm),
        license_plate: licensePlate || null,
        is_available: true,
      });

      if (error) throw error;

      setShowAddForm(false);
      setVehicleType('pickup');
      setCapacity('');
      setCostPerKm('');
      setLicensePlate('');
      onUpdate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add vehicle');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteVehicle(vehicleId: string) {
    if (!confirm('Are you sure you want to delete this vehicle?')) return;

    try {
      const { error } = await supabase.from('vehicles').delete().eq('id', vehicleId);
      if (error) throw error;
      onUpdate();
    } catch (err) {
      console.error('Error deleting vehicle:', err);
    }
  }

  async function toggleAvailability(vehicleId: string, currentStatus: boolean) {
    try {
      const { error } = await supabase
        .from('vehicles')
        .update({ is_available: !currentStatus })
        .eq('id', vehicleId);

      if (error) throw error;
      onUpdate();
    } catch (err) {
      console.error('Error updating vehicle:', err);
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">Vehicle Management</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {!showAddForm && (
            <button
              onClick={() => setShowAddForm(true)}
              className="w-full mb-6 flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-green-500 hover:text-green-600 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Add New Vehicle
            </button>
          )}

          {showAddForm && (
            <form onSubmit={handleAddVehicle} className="mb-6 p-4 bg-gray-50 rounded-lg space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="vehicleType" className="block text-sm font-medium text-gray-700 mb-1">
                    Vehicle Type
                  </label>
                  <select
                    id="vehicleType"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="motorcycle">Motorcycle</option>
                    <option value="tricycle">Tricycle</option>
                    <option value="pickup">Pickup</option>
                    <option value="truck">Truck</option>
                    <option value="tractor">Tractor</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="capacity" className="block text-sm font-medium text-gray-700 mb-1">
                    Capacity (kg)
                  </label>
                  <input
                    id="capacity"
                    type="number"
                    required
                    min="1"
                    step="0.1"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label htmlFor="costPerKm" className="block text-sm font-medium text-gray-700 mb-1">
                    Cost per km (₹)
                  </label>
                  <input
                    id="costPerKm"
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={costPerKm}
                    onChange={(e) => setCostPerKm(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label htmlFor="licensePlate" className="block text-sm font-medium text-gray-700 mb-1">
                    License Plate (Optional)
                  </label>
                  <input
                    id="licensePlate"
                    type="text"
                    value={licensePlate}
                    onChange={(e) => setLicensePlate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setError('');
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {loading ? 'Adding...' : 'Add Vehicle'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {vehicles.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Truck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p>No vehicles added yet</p>
              </div>
            ) : (
              vehicles.map((vehicle) => (
                <div
                  key={vehicle.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                      <Truck className="w-6 h-6 text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {vehicle.vehicle_type.charAt(0).toUpperCase() + vehicle.vehicle_type.slice(1)}
                        {vehicle.license_plate && ` - ${vehicle.license_plate}`}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Capacity: {vehicle.capacity_kg}kg • ₹{vehicle.cost_per_km}/km
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vehicle.is_available}
                        onChange={() => toggleAvailability(vehicle.id, vehicle.is_available)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
                    </label>
                    <button
                      onClick={() => handleDeleteVehicle(vehicle.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
