-- Assignment 3: Seed Data for Coworking and Meeting Rooms (Variant 21)
-- Student: Muratbek Akyl | Group: SE 2523
-- Idempotent inserts (ON CONFLICT DO NOTHING) so npm run db:setup can run repeatedly.

-- 10 rooms (main table)
INSERT INTO rooms (
  id, room_number, name, room_type, status, capacity, hourly_rate, floor,
  available_from, city, amenities, description, created_at, updated_at
) VALUES
  (
    '21000000-0000-4000-8000-000000000001',
    'A-101', 'Astana Quiet Pod', 'pod', 'available', 2, 2500.00, 1,
    '2026-01-15', 'Astana',
    'Soundproof booth, USB-C hub, Dual monitor arm',
    'Private acoustic pod curated by Muratbek Akyl (SE 2523) for deep individual focus and 1-on-1 calls.',
    '2026-09-01T08:00:00.000Z', '2026-09-01T08:00:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000002',
    'A-102', 'Open Space Hot Desk #12', 'desk', 'available', 1, 1200.00, 1,
    '2026-01-10', 'Astana',
    'Ergonomic chair, Power strip, Locker access',
    'Dedicated ergonomic workstation in the sunlit ground-floor coworking lounge.',
    '2026-09-02T09:15:00.000Z', '2026-09-02T09:15:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000003',
    'B-201', 'Baiterek Meeting Room', 'meeting', 'available', 8, 6500.00, 2,
    '2026-02-01', 'Astana',
    '4K Projector, Glass whiteboard, Video conferencing bar',
    'Bright 8-seat meeting room designed for sprint planning and client presentations.',
    '2026-09-03T10:30:00.000Z', '2026-09-03T10:30:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000004',
    'B-204', 'Saryarka Collaboration Suite', 'meeting', 'occupied', 12, 9000.00, 2,
    '2026-02-10', 'Astana',
    'Projector, Wireless screen sharing, Coffee station',
    'Mid-sized team suite ideal for product workshops and design reviews.',
    '2026-09-04T11:00:00.000Z', '2026-09-04T11:00:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000005',
    'C-301', 'Nomad Grand Conference Hall', 'conference', 'available', 60, 28000.00, 3,
    '2026-03-01', 'Astana',
    'Laser projector, Stage microphones, PA sound system',
    'Full-scale auditorium with modular seating for tech meetups, hackathons, and town halls.',
    '2026-09-05T12:20:00.000Z', '2026-09-05T12:20:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000006',
    'B-209', 'Esil Silent Booth', 'pod', 'maintenance', 2, 2200.00, 2,
    '2026-04-01', 'Astana',
    'Acoustic foam, Ring light, Gigabit Ethernet',
    'Compact recording and interview pod currently undergoing ventilation upgrade.',
    '2026-09-06T13:45:00.000Z', '2026-09-06T13:45:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000007',
    'A-108', 'Window Standing Desk #4', 'desk', 'available', 1, 1500.00, 1,
    '2026-01-20', 'Almaty',
    'Motorized standing desk, Task lamp, Fast Wi-Fi',
    'Height-adjustable solo desk overlooking the courtyard garden.',
    '2026-09-07T14:10:00.000Z', '2026-09-07T14:10:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000008',
    'C-305', 'Khan Shatyr Boardroom', 'conference', 'available', 24, 16500.00, 3,
    '2026-03-15', 'Astana',
    'Dual 4K displays, Conference speakerphone, Whiteboard wall',
    'Executive boardroom with panoramic city views and catering setup.',
    '2026-09-08T15:30:00.000Z', '2026-09-08T15:30:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000009',
    'D-402', 'Alatau Brainstorm Room', 'meeting', 'available', 6, 5000.00, 4,
    '2026-04-10', 'Almaty',
    'Smart TV, Sticky-note wall, HDMI & AirPlay',
    'Cozy agile team room tailored for rapid prototyping and code reviews.',
    '2026-09-09T16:00:00.000Z', '2026-09-09T16:00:00.000Z'
  ),
  (
    '21000000-0000-4000-8000-000000000010',
    'D-405', 'Steppe Developer Pod', 'pod', 'occupied', 4, 3800.00, 4,
    '2026-05-01', 'Shymkent',
    'Ultrawide monitors, Mechanical keyboards, Whiteboard',
    'Small 4-person engineering pod equipped for pair programming sessions.',
    '2026-09-10T17:15:00.000Z', '2026-09-10T17:15:00.000Z'
  )
ON CONFLICT (id) DO NOTHING;

-- 6 members (second table)
INSERT INTO members (id, full_name, email, membership_tier, phone, created_at) VALUES
  (
    '22000000-0000-4000-8000-000000000001',
    'Muratbek Akyl (SE 2523)', 'muratbek.akyl@example.edu', 'premium', '+7-701-000-0001',
    '2026-08-20T09:00:00.000Z'
  ),
  (
    '22000000-0000-4000-8000-000000000002',
    'Amina Serikbay', 'amina.serikbay@example.edu', 'corporate', '+7-701-000-0002',
    '2026-08-21T10:00:00.000Z'
  ),
  (
    '22000000-0000-4000-8000-000000000003',
    'Daniyar Nurlan', 'daniyar.nurlan@example.edu', 'standard', '+7-701-000-0003',
    '2026-08-22T11:00:00.000Z'
  ),
  (
    '22000000-0000-4000-8000-000000000004',
    'Madina Tolegen', 'madina.tolegen@example.edu', 'premium', '+7-701-000-0004',
    '2026-08-23T12:00:00.000Z'
  ),
  (
    '22000000-0000-4000-8000-000000000005',
    'Bekzat Akhmetov', 'bekzat.akhmetov@example.edu', 'guest', '+7-701-000-0005',
    '2026-08-24T13:00:00.000Z'
  ),
  (
    '22000000-0000-4000-8000-000000000006',
    'Saltanat Kassymova', 'saltanat.kassymova@example.edu', 'corporate', '+7-701-000-0006',
    '2026-08-25T14:00:00.000Z'
  )
ON CONFLICT (id) DO NOTHING;

-- 10 bookings (link table modeling M:N between rooms and members)
-- Rooms A-108 (...0007) and D-402 (...0009) intentionally have no bookings so DELETE 204 can be tested.
INSERT INTO bookings (
  id, room_id, member_id, start_time, end_time, attendees, total_cost, status, notes, created_at
) VALUES
  (
    '23000000-0000-4000-8000-000000000001',
    '21000000-0000-4000-8000-000000000001',
    '22000000-0000-4000-8000-000000000001',
    '2026-10-01T09:00:00+05:00', '2026-10-01T11:00:00+05:00', 1, 4250.00,
    'completed', 'Deep focus session — Muratbek Akyl (SE 2523)', '2026-09-25T10:00:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000002',
    '21000000-0000-4000-8000-000000000003',
    '22000000-0000-4000-8000-000000000001',
    '2026-10-03T14:00:00+05:00', '2026-10-03T16:00:00+05:00', 6, 11050.00,
    'completed', 'Sprint planning for Web2 project', '2026-09-26T12:00:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000003',
    '21000000-0000-4000-8000-000000000003',
    '22000000-0000-4000-8000-000000000002',
    '2026-10-05T10:00:00+05:00', '2026-10-05T13:00:00+05:00', 7, 15600.00,
    'confirmed', 'Quarterly client architecture review', '2026-09-27T09:30:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000004',
    '21000000-0000-4000-8000-000000000004',
    '22000000-0000-4000-8000-000000000006',
    '2026-10-06T11:00:00+05:00', '2026-10-06T15:00:00+05:00', 10, 28800.00,
    'completed', 'Design system workshop', '2026-09-28T11:00:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000005',
    '21000000-0000-4000-8000-000000000005',
    '22000000-0000-4000-8000-000000000002',
    '2026-10-10T09:00:00+05:00', '2026-10-10T12:00:00+05:00', 45, 67200.00,
    'completed', 'Tech meetup keynote', '2026-09-29T15:00:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000006',
    '21000000-0000-4000-8000-000000000002',
    '22000000-0000-4000-8000-000000000003',
    '2026-10-12T08:00:00+05:00', '2026-10-12T12:00:00+05:00', 1, 4800.00,
    'completed', 'Morning remote work block', '2026-10-01T08:30:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000007',
    '21000000-0000-4000-8000-000000000008',
    '22000000-0000-4000-8000-000000000004',
    '2026-10-14T13:00:00+05:00', '2026-10-14T15:00:00+05:00', 18, 28050.00,
    'confirmed', 'Executive product roadmap sync', '2026-10-02T14:20:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000008',
    '21000000-0000-4000-8000-000000000010',
    '22000000-0000-4000-8000-000000000003',
    '2026-10-15T10:00:00+05:00', '2026-10-15T13:00:00+05:00', 3, 11400.00,
    'confirmed', 'Pair programming sprint', '2026-10-03T16:00:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000009',
    '21000000-0000-4000-8000-000000000001',
    '22000000-0000-4000-8000-000000000005',
    '2026-10-16T16:00:00+05:00', '2026-10-16T17:00:00+05:00', 1, 2500.00,
    'cancelled', 'Guest cancelled due to travel change', '2026-10-04T09:00:00.000Z'
  ),
  (
    '23000000-0000-4000-8000-000000000010',
    '21000000-0000-4000-8000-000000000008',
    '22000000-0000-4000-8000-000000000006',
    '2026-10-18T10:00:00+05:00', '2026-10-18T13:00:00+05:00', 20, 39600.00,
    'completed', 'Annual strategy board meeting', '2026-10-05T11:45:00.000Z'
  )
ON CONFLICT (id) DO NOTHING;
