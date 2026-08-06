import { createClient } from '@supabase/supabase-js';

// Environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Detect if we should run in Demo Mode
export const isDemoMode =
  !supabaseUrl ||
  !supabaseAnonKey ||
  supabaseUrl === 'YOUR_SUPABASE_URL' ||
  supabaseAnonKey === 'YOUR_SUPABASE_ANON_KEY' ||
  supabaseUrl.includes('dummy-project');

// Export types exactly as expected by other components
export type UserRole = 'farmer' | 'transporter' | 'admin';
export type RequestStatus = 'pending' | 'accepted' | 'in_transit' | 'delivered' | 'cancelled';
export type VehicleType = 'motorcycle' | 'tricycle' | 'pickup' | 'truck' | 'tractor';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  language_preference: string;
  created_at: string;
  updated_at: string;
}

export interface Farmer {
  id: string;
  user_id: string;
  farm_location: unknown;
  farm_address: string | null;
  farm_coordinates: { lat: number; lng: number } | null;
  produce_types: string[];
  created_at: string;
  updated_at: string;
}

export interface Vehicle {
  id: string;
  transporter_id: string;
  vehicle_type: VehicleType;
  capacity_kg: number;
  cost_per_km: number;
  license_plate: string | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface TransportRequest {
  id: string;
  farmer_id: string;
  produce_type: string;
  quantity_kg: number;
  pickup_location: unknown;
  pickup_coordinates: { lat: number; lng: number };
  pickup_address: string | null;
  destination_coordinates: { lat: number; lng: number } | null;
  destination_address: string | null;
  preferred_pickup_time: string | null;
  status: RequestStatus;
  notes: string | null;
  estimated_distance_km: number | null;
  estimated_cost: number | null;
  created_at: string;
  updated_at: string;
}

export interface Delivery {
  id: string;
  request_id: string;
  vehicle_id: string;
  transporter_id: string;
  accepted_at: string;
  pickup_time: string | null;
  delivery_time: string | null;
  actual_distance_km: number | null;
  final_cost: number | null;
  route_data: unknown;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
}

export interface DeliveryTracking {
  id: string;
  delivery_id: string;
  current_location: unknown;
  current_coordinates: { lat: number; lng: number } | null;
  status_update: string | null;
  estimated_arrival: string | null;
  created_at: string;
}

export interface Feedback {
  id: string;
  delivery_id: string;
  rating: number;
  comment: string | null;
  created_by: string;
  created_at: string;
}

// ==========================================
// MOCK DATABASE & LOCAL STORAGE PERSISTENCE
// ==========================================

function getTableData(table: string): any[] {
  const key = `agrilink_mock_${table}`;
  const dataStr = localStorage.getItem(key);
  return dataStr ? JSON.parse(dataStr) : [];
}

function setTableData(table: string, data: any[]): void {
  const key = `agrilink_mock_${table}`;
  localStorage.setItem(key, JSON.stringify(data));
}

function seedMockDatabase() {
  const seedData: Record<string, any[]> = {
    profiles: [
      {
        id: 'farmer-id-1',
        email: 'farmer@agrilink.com',
        role: 'farmer',
        full_name: 'John Doe (Farmer)',
        phone: '+1 555-0199',
        language_preference: 'en',
        created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 86400000).toISOString()
      },
      {
        id: 'transporter-id-1',
        email: 'transporter@agrilink.com',
        role: 'transporter',
        full_name: 'Sarah Smith (Transporter)',
        phone: '+1 555-0200',
        language_preference: 'en',
        created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 86400000).toISOString()
      },
      {
        id: 'admin-id-1',
        email: 'admin@agrilink.com',
        role: 'admin',
        full_name: 'Alex Johnson (Admin)',
        phone: '+1 555-0300',
        language_preference: 'en',
        created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 86400000).toISOString()
      }
    ],
    farmers: [
      {
        id: 'farmer-profile-1',
        user_id: 'farmer-id-1',
        farm_address: 'Green Valley Farm, California',
        farm_coordinates: { lat: 37.7749, lng: -122.4194 },
        produce_types: ['Corn', 'Tomatoes', 'Apples'],
        created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 86400000).toISOString()
      }
    ],
    vehicles: [
      {
        id: 'vehicle-id-1',
        transporter_id: 'transporter-id-1',
        vehicle_type: 'truck',
        capacity_kg: 5000,
        cost_per_km: 2.5,
        license_plate: 'AGRI-TRK1',
        is_available: true,
        created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 10 * 86400000).toISOString()
      },
      {
        id: 'vehicle-id-2',
        transporter_id: 'transporter-id-1',
        vehicle_type: 'pickup',
        capacity_kg: 1500,
        cost_per_km: 1.5,
        license_plate: 'AGRI-PK1',
        is_available: true,
        created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 10 * 86400000).toISOString()
      }
    ],
    transport_requests: [
      {
        id: 'req-id-1',
        farmer_id: 'farmer-id-1',
        produce_type: 'Organic Tomatoes',
        quantity_kg: 1200,
        pickup_location: null,
        pickup_coordinates: { lat: 37.7749, lng: -122.4194 },
        pickup_address: 'Green Valley Farm, California',
        destination_coordinates: { lat: 34.0522, lng: -118.2437 },
        destination_address: 'Los Angeles Distribution Center',
        preferred_pickup_time: new Date(Date.now() + 86400000).toISOString(),
        status: 'pending',
        notes: 'Keep cool during transit.',
        estimated_distance_km: 610,
        estimated_cost: 1525,
        created_at: new Date(Date.now() - 3600000).toISOString(),
        updated_at: new Date(Date.now() - 3600000).toISOString()
      },
      {
        id: 'req-id-2',
        farmer_id: 'farmer-id-1',
        produce_type: 'Sweet Corn',
        quantity_kg: 3000,
        pickup_location: null,
        pickup_coordinates: { lat: 37.7749, lng: -122.4194 },
        pickup_address: 'Green Valley Farm, California',
        destination_coordinates: { lat: 37.3382, lng: -121.8863 },
        destination_address: 'San Jose Farmer Market',
        preferred_pickup_time: new Date(Date.now() + 172800000).toISOString(),
        status: 'pending',
        notes: 'Needs delivery before noon.',
        estimated_distance_km: 80,
        estimated_cost: 200,
        created_at: new Date(Date.now() - 7200000).toISOString(),
        updated_at: new Date(Date.now() - 7200000).toISOString()
      }
    ],
    deliveries: [],
    delivery_tracking: [],
    feedback: [],
    users: [
      { id: 'farmer-id-1', email: 'farmer@agrilink.com', password: 'password' },
      { id: 'transporter-id-1', email: 'transporter@agrilink.com', password: 'password' },
      { id: 'admin-id-1', email: 'admin@agrilink.com', password: 'password' }
    ]
  };

  for (const table in seedData) {
    const key = `agrilink_mock_${table}`;
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify(seedData[table]));
    }
  }
}

// Automatically seed mock database when imported in Demo Mode
if (typeof window !== 'undefined') {
  seedMockDatabase();
}

// ==========================================
// MOCK BUILDERS FOR FLUENT CHAINABLE QUERY API
// ==========================================

class MockPromise {
  private data: any;
  constructor(data: any) {
    this.data = data;
  }
  select() {
    return this;
  }
  single() {
    return {
      then: (resolve: any) => {
        resolve({ data: Array.isArray(this.data) ? this.data[0] || null : this.data, error: null });
      }
    };
  }
  then(resolve: any, reject: any) {
    return Promise.resolve({ data: this.data, error: null }).then(resolve, reject);
  }
}

class MockUpdateBuilder {
  private table: string;
  private filters: Array<(item: any) => boolean>;
  private values: any;

  constructor(table: string, filters: Array<(item: any) => boolean>, values: any) {
    this.table = table;
    this.filters = [...filters];
    this.values = values;
  }

  eq(column: string, value: any) {
    this.filters.push(item => item[column] === value);
    return this;
  }

  in(column: string, values: any[]) {
    this.filters.push(item => values.includes(item[column]));
    return this;
  }

  select() {
    return this;
  }

  single() {
    return {
      then: (resolve: any) => {
        const result = this.execute();
        resolve({ data: result[0] || null, error: null });
      }
    };
  }

  then(resolve: any, reject: any) {
    const result = this.execute();
    return Promise.resolve({ data: result, error: null }).then(resolve, reject);
  }

  private execute() {
    const data = getTableData(this.table);
    const updated: any[] = [];

    const updatedData = data.map(item => {
      let matches = true;
      for (const filter of this.filters) {
        if (!filter(item)) {
          matches = false;
          break;
        }
      }

      if (matches) {
        const updatedItem = {
          ...item,
          ...this.values,
          updated_at: new Date().toISOString()
        };
        updated.push(updatedItem);
        return updatedItem;
      }
      return item;
    });

    setTableData(this.table, updatedData);
    return updated;
  }
}

class MockDeleteBuilder {
  private table: string;
  private filters: Array<(item: any) => boolean>;

  constructor(table: string, filters: Array<(item: any) => boolean>) {
    this.table = table;
    this.filters = [...filters];
  }

  eq(column: string, value: any) {
    this.filters.push(item => item[column] === value);
    return this;
  }

  then(resolve: any, reject: any) {
    const data = getTableData(this.table);
    const remaining: any[] = [];
    const deleted: any[] = [];

    for (const item of data) {
      let matches = true;
      for (const filter of this.filters) {
        if (!filter(item)) {
          matches = false;
          break;
        }
      }

      if (matches) {
        deleted.push(item);
      } else {
        remaining.push(item);
      }
    }

    setTableData(this.table, remaining);
    return Promise.resolve({ data: deleted, error: null }).then(resolve, reject);
  }
}

class MockQueryBuilder {
  private table: string;
  private filters: Array<(item: any) => boolean> = [];
  private sortCol: string | null = null;
  private sortAsc: boolean = true;
  private limitVal: number | null = null;

  constructor(table: string) {
    this.table = table;
  }

  select(columns?: string, options?: any) {
    return this;
  }

  insert(values: any) {
    const data = getTableData(this.table);
    const records = Array.isArray(values) ? values : [values];
    const inserted: any[] = [];

    for (const rec of records) {
      const newRec = {
        id: rec.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
        created_at: rec.created_at || new Date().toISOString(),
        updated_at: rec.updated_at || new Date().toISOString(),
        ...rec
      };
      data.push(newRec);
      inserted.push(newRec);
    }

    setTableData(this.table, data);
    return new MockPromise(inserted);
  }

  update(values: any) {
    return new MockUpdateBuilder(this.table, this.filters, values);
  }

  delete() {
    return new MockDeleteBuilder(this.table, this.filters);
  }

  eq(column: string, value: any) {
    this.filters.push(item => item[column] === value);
    return this;
  }

  in(column: string, values: any[]) {
    this.filters.push(item => values.includes(item[column]));
    return this;
  }

  not(column: string, operator: string, value: any) {
    if (operator === 'is' && value === null) {
      this.filters.push(item => item[column] !== null && item[column] !== undefined);
    } else {
      this.filters.push(item => item[column] !== value);
    }
    return this;
  }

  order(column: string, { ascending = true } = {}) {
    this.sortCol = column;
    this.sortAsc = ascending;
    return this;
  }

  limit(n: number) {
    this.limitVal = n;
    return this;
  }

  maybeSingle() {
    return {
      then: (resolve: any) => {
        const result = this.execute();
        resolve({ data: result[0] || null, error: null });
      }
    };
  }

  single() {
    return {
      then: (resolve: any) => {
        const result = this.execute();
        resolve({ data: result[0] || null, error: result[0] ? null : new Error('No rows found') });
      }
    };
  }

  then(resolve: any, reject: any) {
    const result = this.execute();
    return Promise.resolve({ data: result, error: null }).then(resolve, reject);
  }

  private execute() {
    let data = getTableData(this.table);

    // Apply filters
    for (const filter of this.filters) {
      data = data.filter(filter);
    }

    // Apply sorting
    if (this.sortCol) {
      const col = this.sortCol;
      const asc = this.sortAsc;
      data.sort((a, b) => {
        const valA = a[col];
        const valB = b[col];
        if (valA === valB) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;
        const comparison = valA < valB ? -1 : 1;
        return asc ? comparison : -comparison;
      });
    }

    // Apply limit
    if (this.limitVal !== null) {
      data = data.slice(0, this.limitVal);
    }

    // Populate Joins
    return data.map(item => this.populateJoins(item));
  }

  private populateJoins(item: any) {
    const newItem = { ...item };

    if (this.table === 'transport_requests') {
      const profiles = getTableData('profiles');
      const profile = profiles.find(p => p.id === item.farmer_id);
      if (profile) {
        newItem.profiles = { full_name: profile.full_name, phone: profile.phone };
      }
    }

    if (this.table === 'vehicles') {
      const profiles = getTableData('profiles');
      const profile = profiles.find(p => p.id === item.transporter_id);
      if (profile) {
        newItem.profiles = { full_name: profile.full_name, phone: profile.phone };
      }
    }

    if (this.table === 'deliveries') {
      const requests = getTableData('transport_requests');
      const request = requests.find(r => r.id === item.request_id);
      if (request) {
        const profiles = getTableData('profiles');
        const farmerProfile = profiles.find(p => p.id === request.farmer_id);
        newItem.transport_requests = {
          ...request,
          profiles: farmerProfile ? { full_name: farmerProfile.full_name, phone: farmerProfile.phone } : null
        };
      }

      const profiles = getTableData('profiles');
      const transporterProfile = profiles.find(p => p.id === item.transporter_id);
      if (transporterProfile) {
        newItem.profiles = { full_name: transporterProfile.full_name, phone: transporterProfile.phone };
        newItem.transporter = transporterProfile;
      }

      const vehicles = getTableData('vehicles');
      const vehicle = vehicles.find(v => v.id === item.vehicle_id);
      if (vehicle) {
        newItem.vehicle = vehicle;
      }
    }

    return newItem;
  }
}

// ==========================================
// MOCK AUTH ENGINE
// ==========================================

const mockAuth = {
  getSession: async () => {
    const sessionStr = localStorage.getItem('agrilink_demo_session');
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      return { data: { session }, error: null };
    }
    return { data: { session: null }, error: null };
  },

  onAuthStateChange: (callback: any) => {
    const handleStorageChange = () => {
      const sessionStr = localStorage.getItem('agrilink_demo_session');
      const session = sessionStr ? JSON.parse(sessionStr) : null;
      callback('SIGNED_IN', session);
    };

    window.addEventListener('storage', handleStorageChange);

    const sessionStr = localStorage.getItem('agrilink_demo_session');
    const session = sessionStr ? JSON.parse(sessionStr) : null;
    setTimeout(() => callback(session ? 'SIGNED_IN' : 'SIGNED_OUT', session), 0);

    return {
      data: {
        subscription: {
          unsubscribe: () => {
            window.removeEventListener('storage', handleStorageChange);
          }
        }
      }
    };
  },

  signUp: async ({ email, password }: any) => {
    const users = getTableData('users');
    const existing = users.find(u => u.email === email);
    if (existing) {
      return { data: { user: null }, error: new Error('User already exists') };
    }

    const userId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2);
    const newUser = { id: userId, email, password };
    users.push(newUser);
    setTableData('users', users);

    const mockUser = {
      id: userId,
      email,
      user_metadata: {},
      aud: 'authenticated',
      role: 'authenticated',
      created_at: new Date().toISOString()
    };

    return { data: { user: mockUser }, error: null };
  },

  signInWithPassword: async ({ email, password }: any) => {
    const users = getTableData('users');
    const user = users.find(u => u.email === email);
    if (!user || user.password !== password) {
      return { data: { session: null }, error: new Error('Invalid login credentials') };
    }

    const profiles = getTableData('profiles');
    const profile = profiles.find(p => p.id === user.id);

    const mockUser = {
      id: user.id,
      email,
      user_metadata: {},
      aud: 'authenticated',
      role: 'authenticated',
      created_at: new Date().toISOString()
    };

    const mockSession = {
      access_token: 'dummy-token',
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: 'dummy-refresh',
      user: mockUser
    };

    localStorage.setItem('agrilink_demo_session', JSON.stringify(mockSession));
    window.dispatchEvent(new Event('storage'));

    return { data: { session: mockSession, user: mockUser }, error: null };
  },

  signOut: async () => {
    localStorage.removeItem('agrilink_demo_session');
    window.dispatchEvent(new Event('storage'));
    return { error: null };
  }
};

// ==========================================
// EXPORT CLIENT (HYBRID: REAL OR MOCK)
// ==========================================

let clientInstance: any;

if (isDemoMode) {
  clientInstance = {
    auth: mockAuth,
    from: (table: string) => new MockQueryBuilder(table)
  };
} else {
  try {
    clientInstance = createClient(supabaseUrl, supabaseAnonKey);
  } catch (err) {
    console.error('Failed to create real Supabase client, falling back to Mock/Demo Mode:', err);
    clientInstance = {
      auth: mockAuth,
      from: (table: string) => new MockQueryBuilder(table)
    };
  }
}

export const supabase = clientInstance;
