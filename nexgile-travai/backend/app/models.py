from datetime import datetime, date
from sqlalchemy import (
    Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String, Text
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.utcnow()


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default="guest")  # admin, staff, guest
    phone = Column(String(64), default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)

    guest_profile = relationship("Guest", back_populates="user", uselist=False)
    notifications = relationship("Notification", back_populates="user")


class Property(Base):
    __tablename__ = "properties"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    location = Column(String(255), nullable=False, index=True)
    description = Column(Text, default="")
    property_type = Column(String(64), default="Hotel")  # Hotel, Resort, Boutique, Business Hotel
    amenities = Column(Text, default="[]")  # JSON array
    contact_email = Column(String(255), default="")
    contact_phone = Column(String(64), default="")
    rating = Column(Float, default=4.5)
    image_url = Column(String(512), default="")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    rooms = relationship("Room", back_populates="property", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="property")
    reviews = relationship("Review", back_populates="property")
    service_requests = relationship("ServiceRequest", back_populates="property")
    housekeeping_tasks = relationship("HousekeepingTask", back_populates="property")


class Room(Base):
    __tablename__ = "rooms"

    id = Column(Integer, primary_key=True, index=True)
    property_id = Column(Integer, ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    room_number = Column(String(32), nullable=False)
    room_type = Column(String(64), nullable=False)  # Standard, Deluxe, Executive, Suite, Villa
    base_price = Column(Float, nullable=False)
    current_price = Column(Float, nullable=False)
    min_price = Column(Float, nullable=False)
    max_price = Column(Float, nullable=False)
    max_occupancy = Column(Integer, nullable=False, default=2)
    amenities = Column(Text, default="[]")  # JSON array
    status = Column(String(32), nullable=False, default="Available")  # Available, Occupied, Reserved, Cleaning, Maintenance
    description = Column(Text, default="")
    floor = Column(Integer, default=1)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    property = relationship("Property", back_populates="rooms")
    bookings = relationship("Booking", back_populates="room")
    housekeeping_tasks = relationship("HousekeepingTask", back_populates="room")
    pricing_recommendations = relationship("PricingRecommendation", back_populates="room")


class Guest(Base):
    __tablename__ = "guests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    full_name = Column(String(255), nullable=False, index=True)
    email = Column(String(255), nullable=False, index=True)
    phone = Column(String(64), default="")
    loyalty_tier = Column(String(32), default="Silver")  # Bronze, Silver, Gold, Platinum
    loyalty_points = Column(Integer, default=0)
    preferences = Column(Text, default="[]")  # JSON array
    special_requests = Column(Text, default="")
    segment = Column(String(32), default="Leisure")  # Leisure, Business, Family, VIP, Solo
    nationality = Column(String(64), default="")
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="guest_profile")
    bookings = relationship("Booking", back_populates="guest")
    service_requests = relationship("ServiceRequest", back_populates="guest")
    reviews = relationship("Review", back_populates="guest")


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    booking_ref = Column(String(32), unique=True, index=True, nullable=False)
    property_id = Column(Integer, ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="CASCADE"), nullable=False, index=True)
    check_in = Column(Date, nullable=False, index=True)
    check_out = Column(Date, nullable=False, index=True)
    num_guests = Column(Integer, nullable=False, default=1)
    nights = Column(Integer, nullable=False, default=1)
    price_per_night = Column(Float, nullable=False)
    total_amount = Column(Float, nullable=False)
    status = Column(String(32), nullable=False, default="Confirmed")  # Pending, Confirmed, Checked-in, Checked-out, Cancelled
    channel = Column(String(32), default="Direct")  # Direct, Website, Marketplace, Corporate, AI Concierge
    special_requests = Column(Text, default="")
    payment_status = Column(String(32), default="Pending")  # Pending, Paid, Refunded
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    property = relationship("Property", back_populates="bookings")
    room = relationship("Room", back_populates="bookings")
    guest = relationship("Guest", back_populates="bookings")
    payments = relationship("Payment", back_populates="booking", cascade="all, delete-orphan")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    method = Column(String(32), default="Card")  # Card, UPI, Bank Transfer, Pay at Property
    status = Column(String(32), default="Paid")  # Pending, Paid, Refunded
    transaction_ref = Column(String(64), unique=True, nullable=False)
    paid_at = Column(DateTime, default=utcnow)
    notes = Column(Text, default="")

    booking = relationship("Booking", back_populates="payments")


class PricingRule(Base):
    __tablename__ = "pricing_rules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    rule_type = Column(String(64), unique=True, nullable=False)  # occupancy_high, occupancy_low, weekend, peak_season, lead_time
    condition_json = Column(Text, default="{}")
    adjustment_pct = Column(Float, nullable=False)
    is_active = Column(Boolean, default=True)
    description = Column(Text, default="")
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class PricingRecommendation(Base):
    __tablename__ = "pricing_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    property_id = Column(Integer, ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    current_price = Column(Float, nullable=False)
    recommended_price = Column(Float, nullable=False)
    change_pct = Column(Float, nullable=False)
    reason = Column(Text, nullable=False)
    occupancy_rate = Column(Float, default=0.0)
    estimated_impact = Column(Float, default=0.0)
    status = Column(String(32), default="Pending")  # Pending, Approved, Rejected, Overridden
    override_price = Column(Float, nullable=True)
    decided_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    decided_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    room = relationship("Room", back_populates="pricing_recommendations")
    property = relationship("Property")


class ServiceRequest(Base):
    __tablename__ = "service_requests"

    id = Column(Integer, primary_key=True, index=True)
    property_id = Column(Integer, ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="SET NULL"), nullable=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="SET NULL"), nullable=True)
    category = Column(String(64), nullable=False)  # Housekeeping, Room Service, Maintenance, Concierge, Billing
    description = Column(Text, nullable=False)
    priority = Column(String(32), default="Medium")  # Low, Medium, High, Urgent
    status = Column(String(32), default="Open")  # Open, In Progress, Resolved
    assigned_to = Column(String(128), default="Unassigned")
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    property = relationship("Property", back_populates="service_requests")
    room = relationship("Room")
    guest = relationship("Guest", back_populates="service_requests")


class HousekeepingTask(Base):
    __tablename__ = "housekeeping_tasks"

    id = Column(Integer, primary_key=True, index=True)
    property_id = Column(Integer, ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    task_type = Column(String(64), nullable=False)  # Turnover Cleaning, Deep Clean, Inspection, Maintenance, Linen Change
    assigned_to = Column(String(128), default="Housekeeping Team A")
    status = Column(String(32), default="Pending")  # Pending, In Progress, Completed
    priority = Column(String(32), default="Medium")
    notes = Column(Text, default="")
    scheduled_for = Column(Date, default=date.today)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    property = relationship("Property", back_populates="housekeeping_tasks")
    room = relationship("Room", back_populates="housekeeping_tasks")


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    property_id = Column(Integer, ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="CASCADE"), nullable=False, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="SET NULL"), nullable=True)
    rating = Column(Integer, nullable=False)
    comment = Column(Text, default="")
    sentiment = Column(String(32), default="Positive")  # Positive, Neutral, Negative
    sentiment_source = Column(String(32), default="Rule-based")  # Gemini, Rule-based
    created_at = Column(DateTime, default=utcnow)

    property = relationship("Property", back_populates="reviews")
    guest = relationship("Guest", back_populates="reviews")


class TravelPackage(Base):
    __tablename__ = "travel_packages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    destination = Column(String(255), nullable=False)
    duration_days = Column(Integer, nullable=False)
    price = Column(Float, nullable=False)
    description = Column(Text, default="")
    inclusions = Column(Text, default="[]")  # JSON array
    category = Column(String(64), default="Leisure")
    rating = Column(Float, default=4.6)
    is_simulated = Column(Boolean, default=True)
    property_id = Column(Integer, ForeignKey("properties.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=utcnow)


class Attraction(Base):
    __tablename__ = "attractions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    location = Column(String(255), nullable=False, index=True)
    category = Column(String(64), default="Sightseeing")
    description = Column(Text, default="")
    entry_fee = Column(Float, default=0.0)
    duration_hours = Column(Float, default=2.0)
    rating = Column(Float, default=4.5)
    best_time = Column(String(64), default="Morning")
    is_simulated = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)


class Itinerary(Base):
    __tablename__ = "itineraries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id", ondelete="SET NULL"), nullable=True)
    destination = Column(String(255), nullable=False)
    num_days = Column(Integer, nullable=False)
    budget = Column(Float, nullable=False)
    num_travelers = Column(Integer, nullable=False)
    interests = Column(String(512), default="")
    plan_json = Column(Text, nullable=False)
    estimated_total = Column(Float, default=0.0)
    source = Column(String(64), default="Rule-based Demo")
    created_at = Column(DateTime, default=utcnow)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    session_id = Column(String(64), index=True, default="default")
    role = Column(String(16), nullable=False)  # user, assistant
    content = Column(Text, nullable=False)
    source = Column(String(64), default="Rule-based Demo")
    created_at = Column(DateTime, default=utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(64), default="System")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="notifications")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_email = Column(String(255), default="system")
    action = Column(String(128), nullable=False)
    entity_type = Column(String(64), default="")
    entity_id = Column(String(64), default="")
    details = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)
