-- Enable PostGIS extension for geographic data
CREATE EXTENSION IF NOT EXISTS postgis;

-- Create enum types
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('farmer', 'transporter', 'admin');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE request_status AS ENUM ('pending', 'accepted', 'in_transit', 'delivered', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE vehicle_type AS ENUM ('motorcycle', 'tricycle', 'pickup', 'truck', 'tractor');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Profiles table (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'farmer',
  full_name text NOT NULL,
  phone text,
  language_preference text DEFAULT 'en',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Farmers table
CREATE TABLE IF NOT EXISTS farmers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  farm_location geography(POINT, 4326),
  farm_address text,
  farm_coordinates jsonb,
  produce_types text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE farmers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Farmers can view own data"
  ON farmers FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  ));

CREATE POLICY "Farmers can update own data"
  ON farmers FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Farmers can insert own data"
  ON farmers FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Vehicles table
CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transporter_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  vehicle_type vehicle_type NOT NULL,
  capacity_kg numeric NOT NULL,
  cost_per_km numeric NOT NULL,
  license_plate text,
  is_available boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Transporters can view own vehicles"
  ON vehicles FOR SELECT
  TO authenticated
  USING (transporter_id = auth.uid() OR EXISTS (
    SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  ));

CREATE POLICY "Transporters can manage own vehicles"
  ON vehicles FOR INSERT
  TO authenticated
  WITH CHECK (transporter_id = auth.uid());

CREATE POLICY "Transporters can update own vehicles"
  ON vehicles FOR UPDATE
  TO authenticated
  USING (transporter_id = auth.uid())
  WITH CHECK (transporter_id = auth.uid());

CREATE POLICY "Transporters can delete own vehicles"
  ON vehicles FOR DELETE
  TO authenticated
  USING (transporter_id = auth.uid());

-- Transport requests table
CREATE TABLE IF NOT EXISTS transport_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  produce_type text NOT NULL,
  quantity_kg numeric NOT NULL,
  pickup_location geography(POINT, 4326) NOT NULL,
  pickup_coordinates jsonb NOT NULL,
  pickup_address text,
  destination_coordinates jsonb,
  destination_address text,
  preferred_pickup_time timestamptz,
  status request_status DEFAULT 'pending',
  notes text,
  estimated_distance_km numeric,
  estimated_cost numeric,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transport_requests_status ON transport_requests(status);
CREATE INDEX IF NOT EXISTS idx_transport_requests_farmer ON transport_requests(farmer_id);
CREATE INDEX IF NOT EXISTS idx_transport_requests_pickup_location ON transport_requests USING GIST(pickup_location);

ALTER TABLE transport_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Farmers can view own requests"
  ON transport_requests FOR SELECT
  TO authenticated
  USING (farmer_id = auth.uid() OR EXISTS (
    SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('transporter', 'admin')
  ));

CREATE POLICY "Farmers can create requests"
  ON transport_requests FOR INSERT
  TO authenticated
  WITH CHECK (farmer_id = auth.uid());

CREATE POLICY "Farmers can update own requests"
  ON transport_requests FOR UPDATE
  TO authenticated
  USING (farmer_id = auth.uid() OR EXISTS (
    SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('transporter', 'admin')
  ))
  WITH CHECK (farmer_id = auth.uid() OR EXISTS (
    SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('transporter', 'admin')
  ));

-- Deliveries table
CREATE TABLE IF NOT EXISTS deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid UNIQUE NOT NULL REFERENCES transport_requests(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  transporter_id uuid NOT NULL REFERENCES profiles(id),
  accepted_at timestamptz DEFAULT now(),
  pickup_time timestamptz,
  delivery_time timestamptz,
  actual_distance_km numeric,
  final_cost numeric,
  route_data jsonb,
  status request_status DEFAULT 'accepted',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliveries_transporter ON deliveries(transporter_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);

ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view related deliveries"
  ON deliveries FOR SELECT
  TO authenticated
  USING (
    transporter_id = auth.uid() OR
    EXISTS (SELECT 1 FROM transport_requests WHERE transport_requests.id = deliveries.request_id AND transport_requests.farmer_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

CREATE POLICY "Transporters can create deliveries"
  ON deliveries FOR INSERT
  TO authenticated
  WITH CHECK (transporter_id = auth.uid());

CREATE POLICY "Transporters can update own deliveries"
  ON deliveries FOR UPDATE
  TO authenticated
  USING (transporter_id = auth.uid())
  WITH CHECK (transporter_id = auth.uid());

-- Delivery tracking table
CREATE TABLE IF NOT EXISTS delivery_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  current_location geography(POINT, 4326),
  current_coordinates jsonb,
  status_update text,
  estimated_arrival timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_delivery_tracking_delivery ON delivery_tracking(delivery_id);
CREATE INDEX IF NOT EXISTS idx_delivery_tracking_created ON delivery_tracking(created_at DESC);

ALTER TABLE delivery_tracking ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view related tracking"
  ON delivery_tracking FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM deliveries
      WHERE deliveries.id = delivery_tracking.delivery_id
      AND (
        deliveries.transporter_id = auth.uid() OR
        EXISTS (SELECT 1 FROM transport_requests WHERE transport_requests.id = deliveries.request_id AND transport_requests.farmer_id = auth.uid()) OR
        EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
      )
    )
  );

CREATE POLICY "Transporters can add tracking updates"
  ON delivery_tracking FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM deliveries
      WHERE deliveries.id = delivery_tracking.delivery_id
      AND deliveries.transporter_id = auth.uid()
    )
  );

-- Feedback table
CREATE TABLE IF NOT EXISTS feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  rating integer CHECK (rating >= 1 AND rating <= 5),
  comment text,
  created_by uuid NOT NULL REFERENCES profiles(id),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedback_delivery ON feedback(delivery_id);

ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view feedback for their deliveries"
  ON feedback FOR SELECT
  TO authenticated
  USING (
    created_by = auth.uid() OR
    EXISTS (
      SELECT 1 FROM deliveries
      WHERE deliveries.id = feedback.delivery_id
      AND (
        deliveries.transporter_id = auth.uid() OR
        EXISTS (SELECT 1 FROM transport_requests WHERE transport_requests.id = deliveries.request_id AND transport_requests.farmer_id = auth.uid())
      )
    ) OR
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

CREATE POLICY "Users can create feedback for their deliveries"
  ON feedback FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM deliveries
      WHERE deliveries.id = feedback.delivery_id
      AND (
        deliveries.transporter_id = auth.uid() OR
        EXISTS (SELECT 1 FROM transport_requests WHERE transport_requests.id = deliveries.request_id AND transport_requests.farmer_id = auth.uid())
      )
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Add triggers for updated_at
DO $$ BEGIN
  CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TRIGGER update_farmers_updated_at BEFORE UPDATE ON farmers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TRIGGER update_vehicles_updated_at BEFORE UPDATE ON vehicles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TRIGGER update_transport_requests_updated_at BEFORE UPDATE ON transport_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TRIGGER update_deliveries_updated_at BEFORE UPDATE ON deliveries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;