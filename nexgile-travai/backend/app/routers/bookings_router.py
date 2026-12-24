from datetime import date, datetime
import json
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..auth import get_current_user, log_audit, require_roles
from ..database import get_db
from ..models import Booking, Guest, Notification, Payment, Property, Review, Room, ServiceRequest, User
from ..schemas import (
    BookingCreate,
    BookingOut,
    BookingUpdate,
    GuestCreate,
    GuestOut,
    GuestUpdate,
    ReviewCreate,
    ServiceRequestCreate,
    ServiceRequestUpdate,
)
from ..services.ai_service import analyze_review_sentiment

router = APIRouter(prefix="/api", tags=["Bookings, Guests & Service"])


def _has_date_overlap(
    db: Session,
    room_id: int,
    check_in: date,
    check_out: date,
    exclude_booking_id: Optional[int] = None,
) -> bool:
    q = db.query(Booking).filter(
        Booking.room_id == room_id,
        Booking.status.in_(["Pending", "Confirmed", "Checked-in"]),
        Booking.check_in < check_out,
        Booking.check_out > check_in,
    )
    if exclude_booking_id is not None:
        q = q.filter(Booking.id != exclude_booking_id)
    return q.first() is not None


def _serialize_booking(b: Booking) -> BookingOut:
    return BookingOut(
        id=b.id,
        booking_ref=b.booking_ref,
        property_id=b.property_id,
        property_name=b.property.name if b.property else "",
        property_location=b.property.location if b.property else "",
        room_id=b.room_id,
        room_number=b.room.room_number if b.room else "",
        room_type=b.room.room_type if b.room else "",
        guest_id=b.guest_id,
        guest_name=b.guest.full_name if b.guest else "",
        guest_email=b.guest.email if b.guest else "",
        guest_phone=b.guest.phone if b.guest else "",
        check_in=b.check_in,
        check_out=b.check_out,
        num_guests=b.num_guests,
        nights=b.nights,
        price_per_night=b.price_per_night,
        total_amount=b.total_amount,
        status=b.status,
        channel=b.channel,
        special_requests=b.special_requests or "",
        payment_status=b.payment_status,
        created_at=b.created_at,
    )


def _serialize_guest(g: Guest, db: Session) -> GuestOut:
    bookings = db.query(Booking).filter(Booking.guest_id == g.id).all()
    try:
        prefs = json.loads(g.preferences or "[]")
    except Exception:
        prefs = []
    return GuestOut(
        id=g.id,
        user_id=g.user_id,
        full_name=g.full_name,
        email=g.email,
        phone=g.phone or "",
        loyalty_tier=g.loyalty_tier or "Silver",
        loyalty_points=g.loyalty_points or 0,
        preferences=prefs,
        special_requests=g.special_requests or "",
        segment=g.segment or "Leisure",
        nationality=g.nationality or "",
        booking_count=len(bookings),
        total_spent=round(sum(b.total_amount for b in bookings if b.status != "Cancelled"), 2),
        created_at=g.created_at,
    )


def _get_or_create_guest_for_user(db: Session, user: User) -> Guest:
    guest = db.query(Guest).filter(Guest.user_id == user.id).first()
    if not guest:
        guest = db.query(Guest).filter(Guest.email == user.email).first()
        if guest:
            guest.user_id = user.id
            db.flush()
        else:
            guest = Guest(
                user_id=user.id,
                full_name=user.full_name,
                email=user.email,
                phone=user.phone or "",
                loyalty_tier="Bronze",
                loyalty_points=100,
                segment="Leisure",
            )
            db.add(guest)
            db.flush()
    return guest


# ---- Availability Search ----
@router.get("/availability")
def check_availability(
    check_in: date = Query(...),
    check_out: date = Query(...),
    property_id: Optional[int] = Query(default=None),
    num_guests: int = Query(default=1, ge=1),
    room_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    if check_out <= check_in:
        raise HTTPException(status_code=400, detail="Check-out date must be after check-in date")
    nights = (check_out - check_in).days
    q = db.query(Room).filter(Room.max_occupancy >= num_guests, Room.status != "Maintenance")
    if property_id:
        q = q.filter(Room.property_id == property_id)
    if room_type:
        q = q.filter(Room.room_type == room_type)
    rooms = q.all()
    available = []
    for r in rooms:
        if not _has_date_overlap(db, r.id, check_in, check_out):
            try:
                amenities = json.loads(r.amenities or "[]")
            except Exception:
                amenities = []
            available.append({
                "id": r.id,
                "property_id": r.property_id,
                "property_name": r.property.name if r.property else "",
                "property_location": r.property.location if r.property else "",
                "room_number": r.room_number,
                "room_type": r.room_type,
                "current_price": r.current_price,
                "base_price": r.base_price,
                "max_occupancy": r.max_occupancy,
                "amenities": amenities,
                "status": r.status,
                "description": r.description,
                "nights": nights,
                "estimated_total": round(r.current_price * nights, 2),
            })
    return {
        "check_in": check_in.isoformat(),
        "check_out": check_out.isoformat(),
        "nights": nights,
        "count": len(available),
        "rooms": available,
    }


# ---- Bookings ----
@router.get("/bookings", response_model=list[BookingOut])
def list_bookings(
    property_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Booking)
    if current_user.role == "guest":
        guest = _get_or_create_guest_for_user(db, current_user)
        q = q.filter(Booking.guest_id == guest.id)
    if property_id:
        q = q.filter(Booking.property_id == property_id)
    if status_filter:
        q = q.filter(Booking.status == status_filter)
    rows = q.order_by(Booking.created_at.desc()).all()
    if search:
        s = search.lower()
        rows = [
            b for b in rows
            if s in b.booking_ref.lower()
            or (b.guest and s in b.guest.full_name.lower())
            or (b.property and s in b.property.name.lower())
            or (b.room and s in b.room.room_number.lower())
        ]
    return [_serialize_booking(b) for b in rows]


@router.get("/bookings/{booking_id}", response_model=BookingOut)
def get_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if current_user.role == "guest":
        guest = _get_or_create_guest_for_user(db, current_user)
        if booking.guest_id != guest.id:
            raise HTTPException(status_code=403, detail="Access denied")
    return _serialize_booking(booking)


@router.post("/bookings", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.check_out <= payload.check_in:
        raise HTTPException(status_code=400, detail="Check-out date must be after check-in date")
    if payload.check_in < date.today():
        raise HTTPException(status_code=400, detail="Check-in date cannot be in the past")

    room = db.query(Room).filter(Room.id == payload.room_id, Room.property_id == payload.property_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found at selected property")
    if room.status == "Maintenance":
        raise HTTPException(status_code=400, detail="Room is currently under maintenance")
    if payload.num_guests > room.max_occupancy:
        raise HTTPException(
            status_code=400,
            detail=f"Guest count ({payload.num_guests}) exceeds room capacity ({room.max_occupancy})",
        )
    if _has_date_overlap(db, room.id, payload.check_in, payload.check_out):
        raise HTTPException(
            status_code=409,
            detail=f"Room #{room.room_number} is already booked for overlapping dates ({payload.check_in} to {payload.check_out})",
        )

    # Resolve guest
    if current_user.role == "guest":
        guest = _get_or_create_guest_for_user(db, current_user)
    elif payload.guest_id:
        guest = db.query(Guest).filter(Guest.id == payload.guest_id).first()
        if not guest:
            raise HTTPException(status_code=404, detail="Guest not found")
    elif payload.guest_email and payload.guest_name:
        guest = db.query(Guest).filter(Guest.email == str(payload.guest_email).lower()).first()
        if not guest:
            guest = Guest(
                full_name=payload.guest_name.strip(),
                email=str(payload.guest_email).lower(),
                phone=payload.guest_phone or "",
                loyalty_tier="Bronze",
                loyalty_points=50,
            )
            db.add(guest)
            db.flush()
    else:
        raise HTTPException(status_code=400, detail="Please provide guest_id or guest name and email")

    nights = (payload.check_out - payload.check_in).days
    price_per_night = round(room.current_price, 2)
    total_amount = round(price_per_night * nights, 2)
    ref = f"NT-{date.today().year}-{uuid.uuid4().hex[:6].upper()}"
    pay_status = "Paid" if payload.pay_now else "Pending"

    booking = Booking(
        booking_ref=ref,
        property_id=room.property_id,
        room_id=room.id,
        guest_id=guest.id,
        check_in=payload.check_in,
        check_out=payload.check_out,
        num_guests=payload.num_guests,
        nights=nights,
        price_per_night=price_per_night,
        total_amount=total_amount,
        status="Confirmed",
        channel=payload.channel or "Direct",
        special_requests=payload.special_requests or "",
        payment_status=pay_status,
        created_by_id=current_user.id,
    )
    db.add(booking)
    db.flush()

    db.add(
        Payment(
            booking_id=booking.id,
            amount=total_amount,
            method=payload.payment_method or "Card",
            status=pay_status,
            transaction_ref=f"TXN-{uuid.uuid4().hex[:8].upper()}",
            notes="Simulated payment captured at booking confirmation (no real gateway).",
        )
    )

    guest.loyalty_points = (guest.loyalty_points or 0) + int(total_amount // 10)
    if payload.check_in == date.today():
        room.status = "Reserved"

    db.add(
        Notification(
            user_id=current_user.id,
            title=f"Booking Confirmed: {ref}",
            message=f"{room.property.name} Room #{room.room_number} reserved ({nights} night(s), ${total_amount:.2f}).",
            category="Booking",
        )
    )
    log_audit(db, current_user, "BOOKING_CREATED", "booking", str(booking.id), f"{ref} ${total_amount:.2f}")
    db.commit()
    db.refresh(booking)
    return _serialize_booking(booking)


@router.put("/bookings/{booking_id}", response_model=BookingOut)
def update_booking(
    booking_id: int,
    payload: BookingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    new_in = payload.check_in or booking.check_in
    new_out = payload.check_out or booking.check_out
    if new_out <= new_in:
        raise HTTPException(status_code=400, detail="Check-out must be after check-in")

    if (payload.check_in or payload.check_out) and _has_date_overlap(
        db, booking.room_id, new_in, new_out, exclude_booking_id=booking.id
    ):
        raise HTTPException(status_code=409, detail="Updated dates overlap with another booking for this room")

    room = booking.room
    if payload.num_guests is not None and room and payload.num_guests > room.max_occupancy:
        raise HTTPException(status_code=400, detail=f"Exceeds room capacity ({room.max_occupancy})")

    booking.check_in = new_in
    booking.check_out = new_out
    booking.nights = (new_out - new_in).days
    booking.total_amount = round(booking.price_per_night * booking.nights, 2)
    if payload.num_guests is not None:
        booking.num_guests = payload.num_guests
    if payload.special_requests is not None:
        booking.special_requests = payload.special_requests
    if payload.status is not None:
        booking.status = payload.status
    if payload.payment_status is not None:
        booking.payment_status = payload.payment_status

    log_audit(db, current_user, "BOOKING_UPDATED", "booking", str(booking.id), booking.booking_ref)
    db.commit()
    db.refresh(booking)
    return _serialize_booking(booking)


@router.post("/bookings/{booking_id}/check-in", response_model=BookingOut)
def check_in_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.status not in ("Confirmed", "Pending"):
        raise HTTPException(status_code=400, detail=f"Cannot check in from status '{booking.status}'")
    booking.status = "Checked-in"
    if booking.room:
        booking.room.status = "Occupied"
    log_audit(db, current_user, "BOOKING_CHECK_IN", "booking", str(booking.id), booking.booking_ref)
    db.commit()
    db.refresh(booking)
    return _serialize_booking(booking)


@router.post("/bookings/{booking_id}/check-out", response_model=BookingOut)
def check_out_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.status != "Checked-in":
        raise HTTPException(status_code=400, detail="Only checked-in bookings can be checked out")
    booking.status = "Checked-out"
    booking.payment_status = "Paid"
    if booking.room:
        booking.room.status = "Cleaning"
    log_audit(db, current_user, "BOOKING_CHECK_OUT", "booking", str(booking.id), booking.booking_ref)
    db.commit()
    db.refresh(booking)
    return _serialize_booking(booking)


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if current_user.role == "guest":
        guest = _get_or_create_guest_for_user(db, current_user)
        if booking.guest_id != guest.id:
            raise HTTPException(status_code=403, detail="You can only cancel your own bookings")
    if booking.status in ("Checked-out", "Cancelled"):
        raise HTTPException(status_code=400, detail=f"Booking is already '{booking.status}'")
    booking.status = "Cancelled"
    if booking.payment_status == "Paid":
        booking.payment_status = "Refunded"
    for p in booking.payments:
        if p.status == "Paid":
            p.status = "Refunded"
    if booking.room and booking.room.status in ("Reserved", "Occupied"):
        booking.room.status = "Available"
    log_audit(db, current_user, "BOOKING_CANCELLED", "booking", str(booking.id), booking.booking_ref)
    db.commit()
    db.refresh(booking)
    return _serialize_booking(booking)


@router.get("/bookings/{booking_id}/invoice")
def get_booking_invoice(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if current_user.role == "guest":
        guest = _get_or_create_guest_for_user(db, current_user)
        if booking.guest_id != guest.id:
            raise HTTPException(status_code=403, detail="Access denied")
    subtotal = booking.total_amount
    taxes = round(subtotal * 0.12, 2)
    return {
        "invoice_number": f"INV-{booking.booking_ref}",
        "booking_ref": booking.booking_ref,
        "issued_at": datetime.utcnow().isoformat(),
        "property": booking.property.name if booking.property else "",
        "location": booking.property.location if booking.property else "",
        "guest_name": booking.guest.full_name if booking.guest else "",
        "guest_email": booking.guest.email if booking.guest else "",
        "room": f"#{booking.room.room_number} ({booking.room.room_type})" if booking.room else "",
        "check_in": booking.check_in.isoformat(),
        "check_out": booking.check_out.isoformat(),
        "nights": booking.nights,
        "rate_per_night": booking.price_per_night,
        "subtotal": subtotal,
        "tax_rate_pct": 12.0,
        "taxes": taxes,
        "grand_total": round(subtotal + taxes, 2),
        "payment_status": booking.payment_status,
        "payment_note": "Simulated billing summary — no real payment gateway connected.",
    }


# ---- Guests ----
@router.get("/guests", response_model=list[GuestOut])
def list_guests(
    search: Optional[str] = Query(default=None),
    segment: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    q = db.query(Guest)
    if segment:
        q = q.filter(Guest.segment == segment)
    if search:
        like = f"%{search}%"
        q = q.filter((Guest.full_name.ilike(like)) | (Guest.email.ilike(like)) | (Guest.phone.ilike(like)))
    return [_serialize_guest(g, db) for g in q.order_by(Guest.created_at.desc()).all()]


@router.get("/guests/{guest_id}")
def get_guest_detail(
    guest_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if not guest:
        raise HTTPException(status_code=404, detail="Guest not found")
    bookings = db.query(Booking).filter(Booking.guest_id == guest.id).order_by(Booking.created_at.desc()).all()
    srs = db.query(ServiceRequest).filter(ServiceRequest.guest_id == guest.id).order_by(ServiceRequest.created_at.desc()).all()
    reviews = db.query(Review).filter(Review.guest_id == guest.id).order_by(Review.created_at.desc()).all()
    return {
        "guest": _serialize_guest(guest, db),
        "bookings": [_serialize_booking(b) for b in bookings],
        "service_requests": [
            {"id": s.id, "category": s.category, "description": s.description, "status": s.status, "priority": s.priority, "created_at": s.created_at.isoformat()}
            for s in srs
        ],
        "reviews": [
            {"id": r.id, "rating": r.rating, "comment": r.comment, "sentiment": r.sentiment, "created_at": r.created_at.isoformat()}
            for r in reviews
        ],
    }


@router.post("/guests", response_model=GuestOut, status_code=status.HTTP_201_CREATED)
def create_guest(
    payload: GuestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    existing = db.query(Guest).filter(Guest.email == str(payload.email).lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Guest with this email already exists")
    g = Guest(
        full_name=payload.full_name.strip(),
        email=str(payload.email).lower(),
        phone=payload.phone,
        loyalty_tier=payload.loyalty_tier,
        loyalty_points=payload.loyalty_points,
        preferences=json.dumps(payload.preferences),
        special_requests=payload.special_requests,
        segment=payload.segment,
        nationality=payload.nationality,
    )
    db.add(g)
    db.flush()
    log_audit(db, current_user, "GUEST_CREATED", "guest", str(g.id), g.full_name)
    db.commit()
    db.refresh(g)
    return _serialize_guest(g, db)


@router.put("/guests/{guest_id}", response_model=GuestOut)
def update_guest(
    guest_id: int,
    payload: GuestUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    g = db.query(Guest).filter(Guest.id == guest_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Guest not found")
    data = payload.model_dump(exclude_unset=True)
    if "preferences" in data and data["preferences"] is not None:
        data["preferences"] = json.dumps(data["preferences"])
    for k, v in data.items():
        setattr(g, k, v)
    db.commit()
    db.refresh(g)
    return _serialize_guest(g, db)


# ---- Service Requests ----
@router.get("/service-requests")
def list_service_requests(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    property_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(ServiceRequest)
    if current_user.role == "guest":
        guest = _get_or_create_guest_for_user(db, current_user)
        q = q.filter(ServiceRequest.guest_id == guest.id)
    if status_filter:
        q = q.filter(ServiceRequest.status == status_filter)
    if property_id:
        q = q.filter(ServiceRequest.property_id == property_id)
    rows = q.order_by(ServiceRequest.created_at.desc()).all()
    return [
        {
            "id": s.id,
            "property_id": s.property_id,
            "property_name": s.property.name if s.property else "",
            "room_id": s.room_id,
            "room_number": s.room.room_number if s.room else "",
            "guest_id": s.guest_id,
            "guest_name": s.guest.full_name if s.guest else "Walk-in / General",
            "category": s.category,
            "description": s.description,
            "priority": s.priority,
            "status": s.status,
            "assigned_to": s.assigned_to,
            "created_at": s.created_at.isoformat(),
        }
        for s in rows
    ]


@router.post("/service-requests", status_code=status.HTTP_201_CREATED)
def create_service_request(
    payload: ServiceRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    guest_id = payload.guest_id
    if current_user.role == "guest":
        guest = _get_or_create_guest_for_user(db, current_user)
        guest_id = guest.id
    sr = ServiceRequest(
        property_id=payload.property_id,
        room_id=payload.room_id,
        guest_id=guest_id,
        booking_id=payload.booking_id,
        category=payload.category,
        description=payload.description,
        priority=payload.priority,
        status="Open",
        assigned_to=payload.assigned_to,
    )
    db.add(sr)
    db.flush()
    log_audit(db, current_user, "SERVICE_REQUEST_CREATED", "service_request", str(sr.id), sr.category)
    db.commit()
    db.refresh(sr)
    return {"id": sr.id, "status": sr.status, "message": "Service request created"}


@router.patch("/service-requests/{sr_id}")
def update_service_request(
    sr_id: int,
    payload: ServiceRequestUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "staff")),
):
    sr = db.query(ServiceRequest).filter(ServiceRequest.id == sr_id).first()
    if not sr:
        raise HTTPException(status_code=404, detail="Service request not found")
    if payload.status is not None:
        if payload.status not in ("Open", "In Progress", "Resolved"):
            raise HTTPException(status_code=400, detail="Invalid status")
        sr.status = payload.status
    if payload.priority is not None:
        sr.priority = payload.priority
    if payload.assigned_to is not None:
        sr.assigned_to = payload.assigned_to
    log_audit(db, current_user, "SERVICE_REQUEST_UPDATED", "service_request", str(sr.id), f"Status={sr.status}")
    db.commit()
    return {"id": sr.id, "status": sr.status}


# ---- Reviews ----
@router.get("/reviews")
def list_reviews(
    property_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Review)
    if property_id:
        q = q.filter(Review.property_id == property_id)
    rows = q.order_by(Review.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "property_id": r.property_id,
            "property_name": r.property.name if r.property else "",
            "guest_id": r.guest_id,
            "guest_name": r.guest.full_name if r.guest else "Guest",
            "rating": r.rating,
            "comment": r.comment,
            "sentiment": r.sentiment,
            "sentiment_source": r.sentiment_source,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/reviews", status_code=status.HTTP_201_CREATED)
def create_review(
    payload: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    guest_id = payload.guest_id
    if not guest_id:
        guest = _get_or_create_guest_for_user(db, current_user)
        guest_id = guest.id
    sentiment, source = analyze_review_sentiment(payload.comment, payload.rating)
    rev = Review(
        property_id=payload.property_id,
        guest_id=guest_id,
        booking_id=payload.booking_id,
        rating=payload.rating,
        comment=payload.comment,
        sentiment=sentiment,
        sentiment_source=source,
    )
    db.add(rev)
    db.commit()
    db.refresh(rev)
    return {"id": rev.id, "sentiment": sentiment, "sentiment_source": source}
