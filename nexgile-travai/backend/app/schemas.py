from datetime import date, datetime
from typing import Any, Optional
from pydantic import BaseModel, EmailStr, Field


# --- Auth & Users ---
class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="guest")
    phone: str = ""


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    phone: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None


# --- Properties ---
class PropertyBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    location: str = Field(..., min_length=2, max_length=255)
    description: str = ""
    property_type: str = "Hotel"
    amenities: list[str] = []
    contact_email: str = ""
    contact_phone: str = ""
    rating: float = Field(default=4.5, ge=0.0, le=5.0)
    image_url: str = ""


class PropertyCreate(PropertyBase):
    pass


class PropertyUpdate(BaseModel):
    name: Optional[str] = None
    location: Optional[str] = None
    description: Optional[str] = None
    property_type: Optional[str] = None
    amenities: Optional[list[str]] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    rating: Optional[float] = Field(default=None, ge=0.0, le=5.0)
    image_url: Optional[str] = None
    is_active: Optional[bool] = None


class PropertyOut(PropertyBase):
    id: int
    is_active: bool
    total_rooms: int = 0
    available_rooms: int = 0
    occupancy_rate: float = 0.0
    avg_price: float = 0.0
    created_at: datetime

    class Config:
        from_attributes = True


# --- Rooms ---
class RoomBase(BaseModel):
    property_id: int
    room_number: str = Field(..., min_length=1, max_length=32)
    room_type: str = Field(..., min_length=2, max_length=64)
    base_price: float = Field(..., gt=0)
    current_price: Optional[float] = Field(default=None, gt=0)
    min_price: Optional[float] = Field(default=None, gt=0)
    max_price: Optional[float] = Field(default=None, gt=0)
    max_occupancy: int = Field(default=2, ge=1, le=20)
    amenities: list[str] = []
    status: str = "Available"
    description: str = ""
    floor: int = Field(default=1, ge=0, le=200)


class RoomCreate(RoomBase):
    pass


class RoomUpdate(BaseModel):
    room_number: Optional[str] = None
    room_type: Optional[str] = None
    base_price: Optional[float] = Field(default=None, gt=0)
    current_price: Optional[float] = Field(default=None, gt=0)
    min_price: Optional[float] = Field(default=None, gt=0)
    max_price: Optional[float] = Field(default=None, gt=0)
    max_occupancy: Optional[int] = Field(default=None, ge=1, le=20)
    amenities: Optional[list[str]] = None
    status: Optional[str] = None
    description: Optional[str] = None
    floor: Optional[int] = None


class RoomStatusUpdate(BaseModel):
    status: str


class RoomOut(BaseModel):
    id: int
    property_id: int
    property_name: str = ""
    property_location: str = ""
    room_number: str
    room_type: str
    base_price: float
    current_price: float
    min_price: float
    max_price: float
    max_occupancy: int
    amenities: list[str] = []
    status: str
    description: str
    floor: int
    created_at: datetime

    class Config:
        from_attributes = True


# --- Guests ---
class GuestCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: str = ""
    loyalty_tier: str = "Silver"
    loyalty_points: int = 0
    preferences: list[str] = []
    special_requests: str = ""
    segment: str = "Leisure"
    nationality: str = ""


class GuestUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    loyalty_tier: Optional[str] = None
    loyalty_points: Optional[int] = None
    preferences: Optional[list[str]] = None
    special_requests: Optional[str] = None
    segment: Optional[str] = None
    nationality: Optional[str] = None


class GuestOut(BaseModel):
    id: int
    user_id: Optional[int] = None
    full_name: str
    email: str
    phone: str
    loyalty_tier: str
    loyalty_points: int
    preferences: list[str] = []
    special_requests: str
    segment: str
    nationality: str
    booking_count: int = 0
    total_spent: float = 0.0
    created_at: datetime

    class Config:
        from_attributes = True


# --- Bookings ---
class BookingCreate(BaseModel):
    property_id: int
    room_id: int
    guest_id: Optional[int] = None
    guest_name: Optional[str] = None
    guest_email: Optional[EmailStr] = None
    guest_phone: Optional[str] = ""
    check_in: date
    check_out: date
    num_guests: int = Field(default=1, ge=1, le=20)
    channel: str = "Direct"
    special_requests: str = ""
    payment_method: str = "Card"
    pay_now: bool = True


class BookingUpdate(BaseModel):
    check_in: Optional[date] = None
    check_out: Optional[date] = None
    num_guests: Optional[int] = Field(default=None, ge=1, le=20)
    special_requests: Optional[str] = None
    status: Optional[str] = None
    payment_status: Optional[str] = None


class BookingOut(BaseModel):
    id: int
    booking_ref: str
    property_id: int
    property_name: str = ""
    property_location: str = ""
    room_id: int
    room_number: str = ""
    room_type: str = ""
    guest_id: int
    guest_name: str = ""
    guest_email: str = ""
    guest_phone: str = ""
    check_in: date
    check_out: date
    num_guests: int
    nights: int
    price_per_night: float
    total_amount: float
    status: str
    channel: str
    special_requests: str
    payment_status: str
    created_at: datetime

    class Config:
        from_attributes = True


# --- Dynamic Pricing ---
class PricingRuleUpdate(BaseModel):
    adjustment_pct: Optional[float] = None
    is_active: Optional[bool] = None
    description: Optional[str] = None
    condition_json: Optional[dict[str, Any]] = None


class PricingRuleOut(BaseModel):
    id: int
    name: str
    rule_type: str
    condition_json: dict[str, Any] = {}
    adjustment_pct: float
    is_active: bool
    description: str
    updated_at: datetime


class PricingDecision(BaseModel):
    action: str  # approve, reject, override
    override_price: Optional[float] = Field(default=None, gt=0)


class PricingRecommendationOut(BaseModel):
    id: int
    room_id: int
    property_id: int
    property_name: str = ""
    room_number: str = ""
    room_type: str = ""
    base_price: float = 0.0
    min_price: float = 0.0
    max_price: float = 0.0
    current_price: float
    recommended_price: float
    change_pct: float
    reason: str
    occupancy_rate: float
    estimated_impact: float
    status: str
    override_price: Optional[float] = None
    decided_at: Optional[datetime] = None
    created_at: datetime


# --- Service Requests & Housekeeping ---
class ServiceRequestCreate(BaseModel):
    property_id: int
    room_id: Optional[int] = None
    guest_id: Optional[int] = None
    booking_id: Optional[int] = None
    category: str
    description: str = Field(..., min_length=3)
    priority: str = "Medium"
    assigned_to: str = "Unassigned"


class ServiceRequestUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_to: Optional[str] = None


class HousekeepingCreate(BaseModel):
    property_id: int
    room_id: int
    task_type: str
    assigned_to: str = "Housekeeping Team A"
    priority: str = "Medium"
    notes: str = ""
    scheduled_for: Optional[date] = None


class HousekeepingUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    priority: Optional[str] = None
    notes: Optional[str] = None


# --- Reviews ---
class ReviewCreate(BaseModel):
    property_id: int
    guest_id: Optional[int] = None
    booking_id: Optional[int] = None
    rating: int = Field(..., ge=1, le=5)
    comment: str = ""


# --- AI Concierge ---
class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: str = "default"


class ItineraryRequest(BaseModel):
    destination: str = Field(..., min_length=2, max_length=200)
    num_days: int = Field(..., ge=1, le=14)
    budget: float = Field(..., gt=0)
    num_travelers: int = Field(..., ge=1, le=20)
    interests: str = "culture, dining, sightseeing"
