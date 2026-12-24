from datetime import date, datetime, timedelta
import json
import random
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import (
    Attraction,
    AuditLog,
    Booking,
    Guest,
    HousekeepingTask,
    Notification,
    Payment,
    PricingRule,
    Property,
    Review,
    Room,
    ServiceRequest,
    TravelPackage,
    User,
)
from .services.pricing_service import generate_recommendations


def seed_database(db: Session):
    """Idempotent seed: only inserts initial dataset if users table is empty."""
    if db.query(User).count() > 0:
        return

    rng = random.Random(42)

    # 1. Users (3 seeded demo roles)
    admin = User(
        email="admin@nexgile-travai.com",
        full_name="Aarav Mehta",
        hashed_password=hash_password("Admin@123"),
        role="admin",
        phone="+1-555-0101",
    )
    staff = User(
        email="staff@nexgile-travai.com",
        full_name="Maya Nair",
        hashed_password=hash_password("Staff@123"),
        role="staff",
        phone="+1-555-0102",
    )
    guest_user = User(
        email="guest@nexgile-travai.com",
        full_name="Rohan Kapoor",
        hashed_password=hash_password("Guest@123"),
        role="guest",
        phone="+1-555-0103",
    )
    db.add_all([admin, staff, guest_user])
    db.flush()

    # 2. Five Properties
    prop_data = [
        {
            "name": "Nexgile Grand Marina",
            "location": "Goa, India",
            "property_type": "Resort",
            "description": "Oceanfront flagship resort offering infinity pools, curated coastal dining, and enterprise conference suites.",
            "amenities": ["Ocean View", "Infinity Pool", "Spa", "Free Wi-Fi", "Breakfast Included", "Airport Shuttle", "Gym"],
            "contact_email": "marina@nexgile-travai.com",
            "contact_phone": "+91-832-555-0101",
            "rating": 4.8,
            "image_url": "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&auto=format&fit=crop",
        },
        {
            "name": "Nexgile Skyline Tower",
            "location": "Mumbai, India",
            "property_type": "Business Hotel",
            "description": "High-rise urban sanctuary in the financial district designed for executives and seamless corporate travel.",
            "amenities": ["Rooftop Lounge", "Business Center", "Free Wi-Fi", "Gym", "Valet Parking", "24/7 Room Service"],
            "contact_email": "skyline@nexgile-travai.com",
            "contact_phone": "+91-22-555-0102",
            "rating": 4.7,
            "image_url": "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=800&auto=format&fit=crop",
        },
        {
            "name": "Nexgile Heritage Haveli",
            "location": "Jaipur, India",
            "property_type": "Boutique",
            "description": "Restored royal courtyard property combining sandstone architecture with modern luxury hospitality.",
            "amenities": ["Heritage Courtyard", "Pool", "Cultural Tours", "Spa", "Fine Dining", "Free Wi-Fi"],
            "contact_email": "haveli@nexgile-travai.com",
            "contact_phone": "+91-141-555-0103",
            "rating": 4.9,
            "image_url": "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop",
        },
        {
            "name": "Nexgile Alpine Retreat",
            "location": "Manali, India",
            "property_type": "Resort",
            "description": "Mountain cedar chalet resort overlooking snow-capped peaks with heated suites and adventure concierge.",
            "amenities": ["Mountain View", "Fireplace", "Spa", "Free Wi-Fi", "Guided Treks", "Breakfast Included"],
            "contact_email": "alpine@nexgile-travai.com",
            "contact_phone": "+91-1902-555-0104",
            "rating": 4.6,
            "image_url": "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800&auto=format&fit=crop",
        },
        {
            "name": "Nexgile TechPark Suites",
            "location": "Bengaluru, India",
            "property_type": "Business Hotel",
            "description": "Smart extended-stay suites minutes from major tech corridors featuring coworking pods and EV charging.",
            "amenities": ["Coworking Lounge", "EV Charging", "Free Wi-Fi", "Gym", "Kitchenette", "Airport Shuttle"],
            "contact_email": "techpark@nexgile-travai.com",
            "contact_phone": "+91-80-555-0105",
            "rating": 4.5,
            "image_url": "https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=800&auto=format&fit=crop",
        },
    ]

    properties: list[Property] = []
    for pd in prop_data:
        p = Property(
            name=pd["name"],
            location=pd["location"],
            property_type=pd["property_type"],
            description=pd["description"],
            amenities=json.dumps(pd["amenities"]),
            contact_email=pd["contact_email"],
            contact_phone=pd["contact_phone"],
            rating=pd["rating"],
            image_url=pd["image_url"],
        )
        db.add(p)
        properties.append(p)
    db.flush()

    # 3. Thirty Rooms (6 per property)
    room_templates = [
        ("101", "Standard", 120, 2, 1, ["Free Wi-Fi", "Smart TV", "Coffee Maker", "Air Conditioning"]),
        ("102", "Standard", 130, 2, 1, ["Free Wi-Fi", "Smart TV", "Work Desk", "Air Conditioning"]),
        ("201", "Deluxe", 185, 3, 2, ["Free Wi-Fi", "Balcony", "Mini Bar", "Rain Shower", "Smart TV"]),
        ("202", "Deluxe", 195, 3, 2, ["Free Wi-Fi", "King Bed", "Mini Bar", "Breakfast Included"]),
        ("301", "Executive", 260, 3, 3, ["Free Wi-Fi", "Lounge Access", "Work Desk", "Espresso Machine", "Bathtub"]),
        ("401", "Suite", 380, 4, 4, ["Free Wi-Fi", "Panoramic View", "Living Area", "Jacuzzi", "Butler Service"]),
    ]
    status_cycle = ["Available", "Occupied", "Available", "Reserved", "Cleaning", "Available"]
    rooms: list[Room] = []
    for pi, prop in enumerate(properties):
        price_factor = [1.15, 1.25, 1.1, 0.95, 1.0][pi]
        for ri, (num, rtype, base, occ, floor, amen) in enumerate(room_templates):
            bp = round(base * price_factor, 0)
            st = status_cycle[(pi + ri) % len(status_cycle)]
            if pi == 3 and ri == 4:
                st = "Maintenance"
            room = Room(
                property_id=prop.id,
                room_number=num,
                room_type=rtype,
                base_price=bp,
                current_price=bp,
                min_price=round(bp * 0.75, 0),
                max_price=round(bp * 1.55, 0),
                max_occupancy=occ,
                amenities=json.dumps(amen),
                status=st,
                description=f"Spacious {rtype.lower()} accommodation at {prop.name} with curated amenities and natural light.",
                floor=floor,
            )
            db.add(room)
            rooms.append(room)
    db.flush()

    # 4. Twenty Guests (first linked to demo guest_user)
    guest_names = [
        ("Rohan Kapoor", "guest@nexgile-travai.com", "+91-98100-10001", "Gold", 2450, "Leisure", "India", ["High Floor", "Late Check-out"]),
        ("Ananya Sharma", "ananya.sharma@example.com", "+91-98100-10002", "Platinum", 5120, "VIP", "India", ["Ocean View", "Spa Access"]),
        ("Liam O'Connor", "liam.oconnor@example.com", "+44-7700-90003", "Silver", 980, "Business", "UK", ["Quiet Room", "Early Breakfast"]),
        ("Sophia Chen", "sophia.chen@example.com", "+1-415-555-0104", "Gold", 3100, "Business", "USA", ["Coworking Access", "Express Check-in"]),
        ("Vikram Patel", "vikram.patel@example.com", "+91-98100-10005", "Silver", 1400, "Family", "India", ["Extra Bed", "Adjoining Rooms"]),
        ("Elena Rossi", "elena.rossi@example.com", "+39-06-555-0106", "Gold", 2780, "Leisure", "Italy", ["Balcony", "Vegetarian Dining"]),
        ("Marcus Weber", "marcus.weber@example.com", "+49-30-555-0107", "Platinum", 4890, "VIP", "Germany", ["Airport Pickup", "Suite Upgrade"]),
        ("Priya Verma", "priya.verma@example.com", "+91-98100-10008", "Bronze", 450, "Solo", "India", ["Wi-Fi Desk", "Vegan Options"]),
        ("Noah Williams", "noah.williams@example.com", "+1-212-555-0109", "Silver", 1120, "Business", "USA", ["Gym Access", "High Floor"]),
        ("Aisha Al-Mansoor", "aisha.m@example.com", "+971-50-555-0110", "Platinum", 6200, "VIP", "UAE", ["Private Transfer", "Halal Dining"]),
        ("Kabir Malhotra", "kabir.m@example.com", "+91-98100-10011", "Gold", 2300, "Family", "India", ["Poolside Room", "Kids Menu"]),
        ("Chloe Dubois", "chloe.dubois@example.com", "+33-1-555-0112", "Silver", 890, "Leisure", "France", ["Heritage View", "Late Check-out"]),
        ("Arjun Reddy", "arjun.reddy@example.com", "+91-98100-10013", "Silver", 1560, "Business", "India", ["Quiet Zone", "Invoice Copy"]),
        ("Hannah Kim", "hannah.kim@example.com", "+82-2-555-0114", "Gold", 2950, "Leisure", "South Korea", ["Non-Smoking", "City View"]),
        ("Lucas Silva", "lucas.silva@example.com", "+55-11-555-0115", "Bronze", 380, "Solo", "Brazil", ["Flexible Check-in"]),
        ("Neha Gupta", "neha.gupta@example.com", "+91-98100-10016", "Silver", 1210, "Family", "India", ["Crib Request", "Ground Floor"]),
        ("Daniel Brooks", "daniel.brooks@example.com", "+61-2-555-0117", "Gold", 2640, "Business", "Australia", ["Desk Lamp", "Coffee Machine"]),
        ("Fatima Khan", "fatima.khan@example.com", "+91-98100-10018", "Bronze", 520, "Leisure", "India", ["Balcony", "Breakfast"]),
        ("Siddharth Joshi", "siddharth.j@example.com", "+91-98100-10019", "Gold", 3340, "VIP", "India", ["Spa Package", "Corner Suite"]),
        ("Olivia Martinez", "olivia.m@example.com", "+34-91-555-0120", "Silver", 1090, "Leisure", "Spain", ["Sea Breeze Room", "Tour Desk"]),
    ]

    guests: list[Guest] = []
    for idx, (fn, em, ph, tier, pts, seg, nat, prefs) in enumerate(guest_names):
        g = Guest(
            user_id=guest_user.id if idx == 0 else None,
            full_name=fn,
            email=em,
            phone=ph,
            loyalty_tier=tier,
            loyalty_points=pts,
            segment=seg,
            nationality=nat,
            preferences=json.dumps(prefs),
            special_requests="Prefer pillows without down feathers" if idx % 4 == 0 else "",
        )
        db.add(g)
        guests.append(g)
    db.flush()

    # 5. Fifty Historical & Active Bookings (spread across last 6 months + upcoming)
    today = date.today()
    channels = ["Direct", "Website", "Marketplace", "Corporate", "AI Concierge"]
    payment_methods = ["Card", "UPI", "Bank Transfer", "Pay at Property"]
    bookings: list[Booking] = []

    for i in range(50):
        room = rooms[i % len(rooms)]
        guest = guests[i % len(guests)]
        if i < 36:
            # Past bookings across previous 5.5 months
            days_ago = rng.randint(10, 165)
            check_in = today - timedelta(days=days_ago)
            nights = rng.randint(1, 5)
            check_out = check_in + timedelta(days=nights)
            status = "Cancelled" if i % 9 == 0 else "Checked-out"
            pay_status = "Refunded" if status == "Cancelled" else "Paid"
        elif i < 42:
            # Current in-house Checked-in stays
            check_in = today - timedelta(days=rng.randint(1, 2))
            nights = rng.randint(2, 4)
            check_out = check_in + timedelta(days=nights)
            status = "Checked-in"
            pay_status = "Paid"
            room.status = "Occupied"
        else:
            # Upcoming Confirmed / Pending bookings (non-overlapping spacing)
            check_in = today + timedelta(days=rng.randint(3, 35) + (i - 42) * 2)
            nights = rng.randint(2, 4)
            check_out = check_in + timedelta(days=nights)
            status = "Pending" if i % 4 == 0 else "Confirmed"
            pay_status = "Pending" if status == "Pending" else "Paid"

        rate = round(room.base_price * rng.choice([0.95, 1.0, 1.05, 1.15]), 2)
        total = round(rate * nights, 2)
        ref = f"NT-{today.year}-{1001 + i}"
        booking = Booking(
            booking_ref=ref,
            property_id=room.property_id,
            room_id=room.id,
            guest_id=guest.id,
            check_in=check_in,
            check_out=check_out,
            num_guests=min(room.max_occupancy, rng.randint(1, 3)),
            nights=nights,
            price_per_night=rate,
            total_amount=total,
            status=status,
            channel=channels[i % len(channels)],
            special_requests="Airport transfer requested" if i % 6 == 0 else "",
            payment_status=pay_status,
            created_by_id=admin.id if i % 3 == 0 else staff.id,
        )
        db.add(booking)
        db.flush()
        bookings.append(booking)

        db.add(
            Payment(
                booking_id=booking.id,
                amount=total,
                method=payment_methods[i % len(payment_methods)],
                status=pay_status,
                transaction_ref=f"TXN-{100001 + i}",
                notes="Seeded simulated payment record",
            )
        )

    # 6. Dynamic Pricing Rules
    rules = [
        PricingRule(
            name="High Occupancy Surge",
            rule_type="occupancy_high",
            condition_json=json.dumps({"threshold": 80}),
            adjustment_pct=20.0,
            is_active=True,
            description="Increase room price by 20% when property occupancy is at or above 80%.",
        ),
        PricingRule(
            name="Low Occupancy Stimulus",
            rule_type="occupancy_low",
            condition_json=json.dumps({"threshold": 30}),
            adjustment_pct=-10.0,
            is_active=True,
            description="Decrease room price by 10% when property occupancy falls to 30% or below.",
        ),
        PricingRule(
            name="Weekend Demand Uplift",
            rule_type="weekend",
            condition_json=json.dumps({"days": ["Fri", "Sat", "Sun"]}),
            adjustment_pct=15.0,
            is_active=True,
            description="Increase room rate by 15% for Friday, Saturday, and Sunday stays.",
        ),
        PricingRule(
            name="Peak Season Multiplier",
            rule_type="peak_season",
            condition_json=json.dumps({"months": [1, 5, 6, 10, 11, 12]}),
            adjustment_pct=25.0,
            is_active=True,
            description="Increase room price by 25% during peak holiday and travel months.",
        ),
        PricingRule(
            name="Last-Minute Lead Time",
            rule_type="lead_time",
            condition_json=json.dumps({"max_days": 3}),
            adjustment_pct=8.0,
            is_active=True,
            description="Apply +8% yield adjustment for bookings made within 3 days of check-in.",
        ),
    ]
    db.add_all(rules)
    db.flush()

    # 7. Reviews
    review_samples = [
        (5, "Amazing ocean views, spotless rooms, and wonderfully helpful staff throughout our stay!"),
        (5, "Smooth check-in, super comfortable bed, and the rooftop breakfast was excellent."),
        (4, "Great location near business towers. Wi-Fi was fast and meeting pods were very useful."),
        (4, "Lovely heritage courtyard and peaceful vibe. Room service took slightly longer at dinner."),
        (3, "Decent room quality for the price, though lobby check-in had a short delay during peak hour."),
        (5, "Perfect family weekend getaway. Kids loved the pool and concierge arranged great local tours."),
        (2, "Air conditioning was noisy on night one and maintenance response felt slow."),
        (5, "Best boutique hotel experience we have had this year. Highly recommend the suite!"),
        (4, "Clean modern suite with great lighting. Airport shuttle was smooth and punctual."),
        (3, "Average breakfast variety, but clean rooms and polite front-desk team."),
        (5, "Stunning mountain views from the balcony and cozy fireplace setup."),
        (4, "Comfortable extended stay with EV charging and responsive housekeeping team."),
    ]
    for idx, (rating, comment) in enumerate(review_samples):
        sent = "Positive" if rating >= 4 else ("Neutral" if rating == 3 else "Negative")
        db.add(
            Review(
                property_id=properties[idx % len(properties)].id,
                guest_id=guests[idx % len(guests)].id,
                booking_id=bookings[idx].id,
                rating=rating,
                comment=comment,
                sentiment=sent,
                sentiment_source="Rule-based",
            )
        )

    # 8. Service Requests
    sr_samples = [
        ("Housekeeping", "Extra set of cotton towels and pillows requested.", "Medium", "Open", "Housekeeping Team A"),
        ("Room Service", "Vegetarian dinner tray for two guests.", "High", "In Progress", "F&B Team"),
        ("Maintenance", "Thermostat calibration needed in bedroom.", "High", "Open", "Engineering"),
        ("Concierge", "Arrange private airport sedan for 6:00 AM departure.", "Medium", "Resolved", "Maya Nair"),
        ("Billing", "Provide GST corporate invoice PDF for company reimbursement.", "Low", "Open", "Front Desk"),
        ("Housekeeping", "Evening turndown service requested after 8:00 PM.", "Low", "In Progress", "Housekeeping Team B"),
        ("Maintenance", "Shower head water pressure check.", "Urgent", "Open", "Engineering"),
        ("Concierge", "Recommend sunset cruise options for weekend.", "Low", "Resolved", "Digital Concierge"),
    ]
    for idx, (cat, desc, prio, st, assgn) in enumerate(sr_samples):
        room = rooms[idx * 3]
        db.add(
            ServiceRequest(
                property_id=room.property_id,
                room_id=room.id,
                guest_id=guests[idx % len(guests)].id,
                category=cat,
                description=desc,
                priority=prio,
                status=st,
                assigned_to=assgn,
            )
        )

    # 9. Housekeeping Tasks
    hk_samples = [
        ("Turnover Cleaning", "Pending", "High", "Priority arrival at 2 PM"),
        ("Deep Clean", "In Progress", "Medium", "Full upholstery sanitization"),
        ("Inspection", "Pending", "Medium", "Post-clean supervisor sign-off"),
        ("Linen Change", "Completed", "Low", "Fresh premium linen set placed"),
        ("Maintenance", "In Progress", "High", "HVAC filter replacement scheduled"),
        ("Turnover Cleaning", "Pending", "High", "VIP early check-in requested"),
    ]
    for idx, (ttype, st, prio, notes) in enumerate(hk_samples):
        room = rooms[idx * 4 + 1]
        db.add(
            HousekeepingTask(
                property_id=room.property_id,
                room_id=room.id,
                task_type=ttype,
                assigned_to=f"Team {'A' if idx % 2 == 0 else 'B'}",
                status=st,
                priority=prio,
                notes=notes,
                scheduled_for=today,
            )
        )

    # 10. Travel Packages (Simulated Demo Inventory)
    packages = [
        ("Goa Coastal Luxe Escape", "Goa, India", 4, 899, "4 days of beachfront bliss with sunset cruise and spa credit.", ["3 Nights Resort Stay", "Daily Breakfast", "Sunset Cruise", "60-min Spa Voucher", "Airport Transfers"], "Beach & Wellness", 4.8, properties[0].id),
        ("Mumbai Executive Express", "Mumbai, India", 3, 649, "Streamlined business & leisure city stay with rooftop dining.", ["2 Nights Skyline Stay", "Chauffeur Airport Pickup", "Rooftop Dinner", "Lounge Access"], "Business", 4.6, properties[1].id),
        ("Royal Jaipur Heritage Trail", "Jaipur, India", 4, 799, "Curated palaces, forts, and royal courtyard hospitality.", ["3 Nights Haveli Stay", "Guided Fort Tour", "Traditional Dinner", "City Transfers"], "Heritage", 4.9, properties[2].id),
        ("Himalayan Cedar & Peaks", "Manali, India", 5, 749, "Alpine cabin retreat with guided nature treks and bonfire evenings.", ["4 Nights Retreat Stay", "Guided Solang Trek", "Breakfast & Dinner", "Heated Lounge Access"], "Adventure", 4.7, properties[3].id),
        ("Bengaluru Innovation Week", "Bengaluru, India", 3, 529, "Smart workation package with coworking access and coffee trails.", ["2 Nights Smart Suite", "Coworking Pass", "Specialty Coffee Tour", "EV Airport Shuttle"], "Workation", 4.5, properties[4].id),
    ]
    for name, dest, days, price, desc, incl, cat, rating, pid in packages:
        db.add(
            TravelPackage(
                name=name,
                destination=dest,
                duration_days=days,
                price=price,
                description=desc,
                inclusions=json.dumps(incl),
                category=cat,
                rating=rating,
                is_simulated=True,
                property_id=pid,
            )
        )

    # 11. Local Attractions (Simulated Demo Inventory)
    attractions = [
        ("Fort Aguada & Lighthouse", "Goa, India", "Heritage", "17th-century Portuguese sea fort overlooking the Arabian Sea.", 12, 2.0, 4.7, "Late Afternoon"),
        ("Chapora Cliff Sunset Point", "Goa, India", "Nature", "Scenic clifftop vista popular for golden-hour photography.", 0, 1.5, 4.6, "Evening"),
        ("Marine Drive Promenade", "Mumbai, India", "Sightseeing", "Iconic curved bayfront boulevard lined with art-deco buildings.", 0, 1.5, 4.8, "Evening"),
        ("Gateway of India & Boat Tour", "Mumbai, India", "Heritage", "Historic waterfront arch with harbor ferries and coastal views.", 15, 2.5, 4.7, "Morning"),
        ("Amber Fort & Sheesh Mahal", "Jaipur, India", "Heritage", "Grand hilltop palace featuring intricate mirror-work chambers.", 18, 3.0, 4.9, "Morning"),
        ("Hawa Mahal & Old Bazaar", "Jaipur, India", "Culture", "Iconic pink sandstone facade surrounded by artisan markets.", 10, 2.0, 4.7, "Morning"),
        ("Solang Valley Adventure Park", "Manali, India", "Adventure", "Alpine meadow offering cable cars, paragliding, and snow sports.", 30, 4.0, 4.6, "Morning"),
        ("Cubbon Park & Vidhana Soudha", "Bengaluru, India", "Nature", "Lush central park flanked by grand neo-Dravidian architecture.", 0, 2.0, 4.5, "Morning"),
    ]
    for name, loc, cat, desc, fee, hrs, rating, btime in attractions:
        db.add(
            Attraction(
                name=name,
                location=loc,
                category=cat,
                description=desc,
                entry_fee=fee,
                duration_hours=hrs,
                rating=rating,
                best_time=btime,
                is_simulated=True,
            )
        )

    # 12. Notifications & Audit Logs
    db.add_all([
        Notification(user_id=admin.id, title="Dynamic Pricing Ready", message="Rule-based pricing engine generated fresh recommendations across 30 rooms.", category="Revenue"),
        Notification(user_id=admin.id, title="Occupancy Milestone", message="Portfolio occupancy is tracking strongly with peak-season demand active.", category="Analytics"),
        Notification(user_id=staff.id, title="Urgent Service Request", message="Maintenance ticket raised for shower head pressure check.", category="Operations"),
        Notification(user_id=guest_user.id, title="Welcome to Nexgile-TravAI", message="Explore Travel Marketplace or ask AI Concierge to plan your next itinerary.", category="Concierge"),
    ])
    db.add(
        AuditLog(
            user_id=admin.id,
            user_email=admin.email,
            action="DATABASE_SEEDED",
            entity_type="system",
            entity_id="init",
            details="Initialized 5 properties, 30 rooms, 20 guests, 50 bookings, pricing rules, packages, and attractions.",
        )
    )

    db.commit()

    # Generate initial rule-based pricing recommendations
    generate_recommendations(db)
