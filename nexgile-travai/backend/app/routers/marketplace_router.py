import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..config import settings
from ..database import get_db
from ..models import Attraction, ChatMessage, Guest, Itinerary, Property, Room, TravelPackage, User
from ..schemas import ChatRequest, ItineraryRequest
from ..services.ai_service import concierge_reply, generate_itinerary

router = APIRouter(prefix="/api", tags=["Marketplace & AI Concierge"])

SIMULATED_TRANSPORT = [
    {"id": 1, "mode": "Private Airport Sedan", "provider": "Nexgile Chauffeur (Simulated)", "price": 45, "duration": "35–50 mins", "capacity": 3, "availability": "24/7"},
    {"id": 2, "mode": "Executive SUV Transfer", "provider": "SkyRoute Transfers (Simulated)", "price": 75, "duration": "35–50 mins", "capacity": 6, "availability": "24/7"},
    {"id": 3, "mode": "City Day-Pass Chauffeur", "provider": "MetroLuxe Mobility (Simulated)", "price": 110, "duration": "8 Hours", "capacity": 4, "availability": "07:00 – 22:00"},
    {"id": 4, "mode": "Regional Express Rail Pass", "provider": "RailConnect Demo (Simulated)", "price": 32, "duration": "Intercity", "capacity": 1, "availability": "Hourly"},
    {"id": 5, "mode": "EV Scooter / Bike Rental", "provider": "GreenGlide (Simulated)", "price": 18, "duration": "24 Hours", "capacity": 2, "availability": "On Demand"},
]


# ---- Travel Marketplace ----
@router.get("/marketplace/hotels")
def search_marketplace_hotels(
    location: Optional[str] = Query(default=None),
    min_rating: Optional[float] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    amenity: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Property).filter(Property.is_active == True)
    if location:
        like = f"%{location}%"
        q = q.filter((Property.location.ilike(like)) | (Property.name.ilike(like)))
    if min_rating is not None:
        q = q.filter(Property.rating >= min_rating)
    props = q.all()

    results = []
    for p in props:
        try:
            amenities = json.loads(p.amenities or "[]")
        except Exception:
            amenities = []
        if amenity and not any(amenity.lower() in a.lower() for a in amenities):
            continue
        rooms = db.query(Room).filter(Room.property_id == p.id).all()
        avail_rooms = [r for r in rooms if r.status == "Available"]
        starting_price = min((r.current_price for r in rooms), default=0.0)
        if max_price is not None and starting_price > max_price:
            continue
        results.append({
            "id": p.id,
            "name": p.name,
            "location": p.location,
            "property_type": p.property_type,
            "description": p.description,
            "amenities": amenities,
            "rating": p.rating,
            "image_url": p.image_url,
            "starting_price": starting_price,
            "total_rooms": len(rooms),
            "available_rooms": len(avail_rooms),
            "rooms": [
                {
                    "id": r.id,
                    "room_number": r.room_number,
                    "room_type": r.room_type,
                    "current_price": r.current_price,
                    "max_occupancy": r.max_occupancy,
                    "status": r.status,
                    "amenities": json.loads(r.amenities or "[]"),
                }
                for r in rooms
            ],
        })
    return {"hotels": results}


@router.get("/marketplace/packages")
def list_packages(
    destination: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(TravelPackage)
    if destination:
        q = q.filter(TravelPackage.destination.ilike(f"%{destination}%"))
    rows = q.all()
    return {
        "simulated_notice": "Seeded demonstration external inventory — no live airline, OTA, or GDS API connected.",
        "packages": [
            {
                "id": p.id,
                "name": p.name,
                "destination": p.destination,
                "duration_days": p.duration_days,
                "price": p.price,
                "description": p.description,
                "inclusions": json.loads(p.inclusions or "[]"),
                "category": p.category,
                "rating": p.rating,
                "is_simulated": p.is_simulated,
                "property_id": p.property_id,
            }
            for p in rows
        ],
    }


@router.get("/marketplace/attractions")
def list_attractions(
    location: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Attraction)
    if location:
        q = q.filter(Attraction.location.ilike(f"%{location}%"))
    rows = q.all()
    return {
        "simulated_notice": "Seeded demonstration local attraction data.",
        "attractions": [
            {
                "id": a.id,
                "name": a.name,
                "location": a.location,
                "category": a.category,
                "description": a.description,
                "entry_fee": a.entry_fee,
                "duration_hours": a.duration_hours,
                "rating": a.rating,
                "best_time": a.best_time,
                "is_simulated": a.is_simulated,
            }
            for a in rows
        ],
    }


@router.get("/marketplace/transportation")
def list_transportation():
    return {
        "simulated_notice": "Simulated demonstration transportation inventory.",
        "options": SIMULATED_TRANSPORT,
    }


# ---- AI Concierge ----
@router.get("/concierge/status")
def concierge_status():
    return {
        "gemini_configured": bool(settings.GEMINI_API_KEY),
        "model": settings.GEMINI_MODEL if settings.GEMINI_API_KEY else "rule-based-demo-fallback",
        "mode": "Gemini Live" if settings.GEMINI_API_KEY else "Rule-based Demo Fallback",
    }


@router.get("/concierge/history")
def get_chat_history(
    session_id: str = Query(default="default"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id, ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "source": m.source,
            "created_at": m.created_at.isoformat(),
        }
        for m in msgs
    ]


@router.post("/concierge/chat")
def chat_with_concierge(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    history_rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id, ChatMessage.session_id == payload.session_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in history_rows]

    user_msg = ChatMessage(
        user_id=current_user.id,
        session_id=payload.session_id,
        role="user",
        content=payload.message.strip(),
        source="user",
    )
    db.add(user_msg)
    db.flush()

    reply_text, source = concierge_reply(db, payload.message.strip(), history)
    assistant_msg = ChatMessage(
        user_id=current_user.id,
        session_id=payload.session_id,
        role="assistant",
        content=reply_text,
        source=source,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return {
        "reply": reply_text,
        "source": source,
        "created_at": assistant_msg.created_at.isoformat(),
    }


@router.delete("/concierge/history")
def clear_chat_history(
    session_id: str = Query(default="default"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(ChatMessage).filter(
        ChatMessage.user_id == current_user.id,
        ChatMessage.session_id == session_id,
    ).delete()
    db.commit()
    return {"message": "Conversation cleared"}


# ---- Itineraries ----
@router.get("/itineraries")
def list_itineraries(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(Itinerary)
    if current_user.role == "guest":
        q = q.filter(Itinerary.user_id == current_user.id)
    rows = q.order_by(Itinerary.created_at.desc()).all()
    return [
        {
            "id": it.id,
            "destination": it.destination,
            "num_days": it.num_days,
            "budget": it.budget,
            "num_travelers": it.num_travelers,
            "interests": it.interests,
            "estimated_total": it.estimated_total,
            "source": it.source,
            "plan": json.loads(it.plan_json or "{}"),
            "created_at": it.created_at.isoformat(),
        }
        for it in rows
    ]


@router.post("/itineraries/generate")
def create_itinerary(
    payload: ItineraryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    plan, source = generate_itinerary(
        db=db,
        destination=payload.destination.strip(),
        num_days=payload.num_days,
        budget=payload.budget,
        num_travelers=payload.num_travelers,
        interests=payload.interests.strip(),
    )
    breakdown = plan.get("expense_breakdown", {})
    est_total = round(sum(float(v) for v in breakdown.values()), 2) if breakdown else payload.budget
    guest = db.query(Guest).filter(Guest.user_id == current_user.id).first()

    it = Itinerary(
        user_id=current_user.id,
        guest_id=guest.id if guest else None,
        destination=payload.destination.strip(),
        num_days=payload.num_days,
        budget=payload.budget,
        num_travelers=payload.num_travelers,
        interests=payload.interests.strip(),
        plan_json=json.dumps(plan),
        estimated_total=est_total,
        source=source,
    )
    db.add(it)
    db.commit()
    db.refresh(it)

    return {
        "id": it.id,
        "destination": it.destination,
        "num_days": it.num_days,
        "budget": it.budget,
        "num_travelers": it.num_travelers,
        "interests": it.interests,
        "estimated_total": it.estimated_total,
        "source": it.source,
        "plan": plan,
        "created_at": it.created_at.isoformat(),
    }


@router.delete("/itineraries/{itinerary_id}")
def delete_itinerary(
    itinerary_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    it = db.query(Itinerary).filter(Itinerary.id == itinerary_id).first()
    if not it:
        raise HTTPException(status_code=404, detail="Itinerary not found")
    if current_user.role == "guest" and it.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    db.delete(it)
    db.commit()
    return {"message": "Itinerary deleted"}
