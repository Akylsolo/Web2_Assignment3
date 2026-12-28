-- Assignment 3: Coworking and Meeting Rooms (Variant 21)
-- Student: Muratbek Akyl | Group: SE 2523
-- Schema: 3 domain tables (rooms, members, bookings) + bonus persistent api_cache

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number varchar(20) NOT NULL,
  name varchar(120) NOT NULL,
  room_type varchar(20) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'available',
  capacity integer NOT NULL,
  hourly_rate numeric(10, 2) NOT NULL,
  floor integer NOT NULL,
  available_from date NOT NULL,
  city varchar(80) NOT NULL DEFAULT 'Astana',
  amenities varchar(200) NOT NULL DEFAULT '',
  description varchar(500) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_rooms_room_number UNIQUE (room_number),
  CONSTRAINT chk_rooms_room_type CHECK (room_type IN ('desk', 'pod', 'meeting', 'conference')),
  CONSTRAINT chk_rooms_status CHECK (status IN ('available', 'occupied', 'maintenance')),
  CONSTRAINT chk_rooms_capacity CHECK (capacity BETWEEN 1 AND 200),
  CONSTRAINT chk_rooms_hourly_rate CHECK (hourly_rate BETWEEN 500 AND 500000),
  CONSTRAINT chk_rooms_floor CHECK (floor BETWEEN 1 AND 50)
);

CREATE TABLE IF NOT EXISTS members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(120) NOT NULL,
  email varchar(160) NOT NULL,
  membership_tier varchar(20) NOT NULL DEFAULT 'standard',
  phone varchar(40) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_members_email UNIQUE (email),
  CONSTRAINT chk_members_tier CHECK (membership_tier IN ('guest', 'standard', 'premium', 'corporate'))
);

-- Link table modeling the M:N relationship between rooms and members
-- ON DELETE RESTRICT prevents deleting a room or member that still has booking records,
-- preserving booking and revenue history (HTTP 409 Conflict on DELETE).
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL,
  member_id uuid NOT NULL,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  attendees integer NOT NULL DEFAULT 1,
  total_cost numeric(12, 2) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'confirmed',
  notes varchar(300) NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT fk_bookings_room FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_member FOREIGN KEY (member_id) REFERENCES members (id) ON DELETE RESTRICT,
  CONSTRAINT uq_bookings_room_member_start UNIQUE (room_id, member_id, start_time),
  CONSTRAINT chk_bookings_time_range CHECK (end_time > start_time),
  CONSTRAINT chk_bookings_attendees CHECK (attendees >= 1),
  CONSTRAINT chk_bookings_total_cost CHECK (total_cost >= 0),
  CONSTRAINT chk_bookings_status CHECK (status IN ('confirmed', 'cancelled', 'completed'))
);

-- Bonus: persistent external API cache that survives server restarts
CREATE TABLE IF NOT EXISTS api_cache (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes on every foreign key and search/filter columns
CREATE INDEX IF NOT EXISTS idx_bookings_room_id ON bookings (room_id);
CREATE INDEX IF NOT EXISTS idx_bookings_member_id ON bookings (member_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (status);
CREATE INDEX IF NOT EXISTS idx_bookings_start_time ON bookings (start_time);

CREATE INDEX IF NOT EXISTS idx_rooms_name_lower ON rooms (lower(name));
CREATE INDEX IF NOT EXISTS idx_rooms_room_type ON rooms (room_type);
CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms (status);
CREATE INDEX IF NOT EXISTS idx_rooms_city_lower ON rooms (lower(city));

CREATE INDEX IF NOT EXISTS idx_api_cache_fetched_at ON api_cache (fetched_at);
