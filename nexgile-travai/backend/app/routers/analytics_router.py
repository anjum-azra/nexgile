import csv
from datetime import date, datetime, timedelta
import io
import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..auth import get_current_user, log_audit, require_roles
from ..database import get_db
from ..models import (
    Booking,
    Guest,
    PricingRecommendation,
    PricingRule,
    Property,
    Review,
    Room,
    ServiceRequest,
    User,
)
from ..schemas import PricingDecision, PricingRuleUpdate
from ..services.pricing_service import (
    compute_moving_average_forecast,
    generate_recommendations,
)

router = APIRouter(prefix="/api", tags=["Dashboard, Analytics & Pricing"])


@router.get("/dashboard")
def get_dashboard(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    properties = db.query(Property).all()
    rooms = db.query(Room).all()
    bookings = db.query(Booking).all()
    pending_sr = db.query(ServiceRequest).filter(ServiceRequest.status.in_(["Open", "In Progress"])).count()

    total_properties = len(properties)
    total_rooms = len(rooms)
    available_rooms = sum(1 for r in rooms if r.status == "Available")
    occupied_rooms = sum(1 for r in rooms if r.status == "Occupied")
    reserved_rooms = sum(1 for r in rooms if r.status == "Reserved")
    cleaning_rooms = sum(1 for r in rooms if r.status == "Cleaning")
    maintenance_rooms = sum(1 for r in rooms if r.status == "Maintenance")

    active_bookings = [b for b in bookings if b.status != "Cancelled"]
    total_bookings = len(bookings)
    total_revenue = round(sum(b.total_amount for b in active_bookings), 2)
    total_nights_sold = sum(b.nights for b in active_bookings)

    occupancy_rate = round(((occupied_rooms + reserved_rooms) / total_rooms) * 100.0, 1) if total_rooms else 0.0
    adr = round(total_revenue / total_nights_sold, 2) if total_nights_sold else 0.0
    revpar = round(adr * (occupancy_rate / 100.0), 2)

    # Monthly revenue & booking trends (last 6 months)
    today = date.today()
    month_buckets: dict[str, dict] = {}
    for i in range(5, -1, -1):
        d = (today.replace(day=1) - timedelta(days=i * 30)).replace(day=1)
        key = d.strftime("%Y-%m")
        month_buckets[key] = {"month": d.strftime("%b %Y"), "revenue": 0.0, "bookings": 0, "nights": 0}
    for b in bookings:
        key = b.check_in.strftime("%Y-%m")
        if key in month_buckets:
            month_buckets[key]["bookings"] += 1
            if b.status != "Cancelled":
                month_buckets[key]["revenue"] = round(month_buckets[key]["revenue"] + b.total_amount, 2)
                month_buckets[key]["nights"] += b.nights
    monthly_series = list(month_buckets.values())

    # Room status donut
    room_status_distribution = [
        {"name": "Available", "value": available_rooms},
        {"name": "Occupied", "value": occupied_rooms},
        {"name": "Reserved", "value": reserved_rooms},
        {"name": "Cleaning", "value": cleaning_rooms},
        {"name": "Maintenance", "value": maintenance_rooms},
    ]

    # Booking status distribution
    status_counts: dict[str, int] = {}
    for b in bookings:
        status_counts[b.status] = status_counts.get(b.status, 0) + 1
    booking_status_distribution = [{"name": k, "value": v} for k, v in status_counts.items()]

    # Property performance comparison
    prop_perf = []
    for p in properties:
        p_rooms = [r for r in rooms if r.property_id == p.id]
        p_bookings = [b for b in active_bookings if b.property_id == p.id]
        p_rev = round(sum(b.total_amount for b in p_bookings), 2)
        p_occ = (
            round((sum(1 for r in p_rooms if r.status in ("Occupied", "Reserved")) / len(p_rooms)) * 100.0, 1)
            if p_rooms else 0.0
        )
        prop_perf.append({
            "id": p.id,
            "name": p.name.replace("Nexgile ", ""),
            "location": p.location,
            "revenue": p_rev,
            "bookings": len(p_bookings),
            "occupancy_rate": p_occ,
            "rating": p.rating,
        })

    # Recent bookings
    recent = sorted(bookings, key=lambda x: x.created_at, reverse=True)[:8]
    recent_bookings = [
        {
            "id": b.id,
            "booking_ref": b.booking_ref,
            "guest_name": b.guest.full_name if b.guest else "",
            "property_name": b.property.name if b.property else "",
            "room_number": b.room.room_number if b.room else "",
            "check_in": b.check_in.isoformat(),
            "check_out": b.check_out.isoformat(),
            "total_amount": b.total_amount,
            "status": b.status,
            "payment_status": b.payment_status,
        }
        for b in recent
    ]

    return {
        "kpis": {
            "total_properties": total_properties,
            "total_rooms": total_rooms,
            "available_rooms": available_rooms,
            "occupied_rooms": occupied_rooms,
            "reserved_rooms": reserved_rooms,
            "total_bookings": total_bookings,
            "total_revenue": total_revenue,
            "occupancy_rate": occupancy_rate,
            "adr": adr,
            "revpar": revpar,
            "pending_service_requests": pending_sr,
        },
        "monthly_trends": monthly_series,
        "room_status_distribution": room_status_distribution,
        "booking_status_distribution": booking_status_distribution,
        "property_performance": prop_perf,
        "recent_bookings": recent_bookings,
    }


@router.get("/analytics")
def get_analytics(
    property_id: Optional[int] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    bq = db.query(Booking)
    rq = db.query(Room)
    rev_q = db.query(Review)
    if property_id:
        bq = bq.filter(Booking.property_id == property_id)
        rq = rq.filter(Room.property_id == property_id)
        rev_q = rev_q.filter(Review.property_id == property_id)
    if start_date:
        bq = bq.filter(Booking.check_in >= start_date)
    if end_date:
        bq = bq.filter(Booking.check_in <= end_date)

    bookings = bq.all()
    rooms = rq.all()
    reviews = rev_q.all()
    active = [b for b in bookings if b.status != "Cancelled"]
    cancelled = [b for b in bookings if b.status == "Cancelled"]

    total_revenue = round(sum(b.total_amount for b in active), 2)
    total_nights = sum(b.nights for b in active)
    cancellation_rate = round((len(cancelled) / len(bookings)) * 100.0, 1) if bookings else 0.0
    occ_rate = (
        round((sum(1 for r in rooms if r.status in ("Occupied", "Reserved")) / len(rooms)) * 100.0, 1)
        if rooms else 0.0
    )
    adr = round(total_revenue / total_nights, 2) if total_nights else 0.0
    revpar = round(adr * (occ_rate / 100.0), 2)

    # Revenue by property
    by_prop: dict[str, float] = {}
    for b in active:
        name = b.property.name.replace("Nexgile ", "") if b.property else "Unknown"
        by_prop[name] = round(by_prop.get(name, 0.0) + b.total_amount, 2)

    # Revenue by room type
    by_type: dict[str, float] = {}
    for b in active:
        rt = b.room.room_type if b.room else "Standard"
        by_type[rt] = round(by_type.get(rt, 0.0) + b.total_amount, 2)

    # Booking channel distribution
    by_channel: dict[str, int] = {}
    for b in bookings:
        ch = b.channel or "Direct"
        by_channel[ch] = by_channel.get(ch, 0) + 1

    # Customer segmentation
    guests = db.query(Guest).all()
    by_segment: dict[str, int] = {}
    for g in guests:
        seg = g.segment or "Leisure"
        by_segment[seg] = by_segment.get(seg, 0) + 1

    # Sentiment breakdown
    sent_counts = {"Positive": 0, "Neutral": 0, "Negative": 0}
    for r in reviews:
        sent_counts[r.sentiment] = sent_counts.get(r.sentiment, 0) + 1
    avg_rating = round(sum(r.rating for r in reviews) / len(reviews), 2) if reviews else 0.0

    # Monthly trend
    monthly_map: dict[str, dict] = {}
    for b in bookings:
        k = b.check_in.strftime("%Y-%m")
        if k not in monthly_map:
            monthly_map[k] = {"month": b.check_in.strftime("%b %Y"), "revenue": 0.0, "bookings": 0, "cancelled": 0}
        monthly_map[k]["bookings"] += 1
        if b.status == "Cancelled":
            monthly_map[k]["cancelled"] += 1
        else:
            monthly_map[k]["revenue"] = round(monthly_map[k]["revenue"] + b.total_amount, 2)
    monthly_trends = [monthly_map[k] for k in sorted(monthly_map.keys())]

    return {
        "summary": {
            "total_bookings": len(bookings),
            "active_bookings": len(active),
            "total_revenue": total_revenue,
            "cancellation_rate": cancellation_rate,
            "occupancy_rate": occ_rate,
            "adr": adr,
            "revpar": revpar,
            "avg_rating": avg_rating,
            "review_count": len(reviews),
        },
        "revenue_by_property": [{"name": k, "revenue": v} for k, v in by_prop.items()],
        "revenue_by_room_type": [{"name": k, "revenue": v} for k, v in by_type.items()],
        "channel_distribution": [{"name": k, "value": v} for k, v in by_channel.items()],
        "customer_segmentation": [{"name": k, "value": v} for k, v in by_segment.items()],
        "sentiment_breakdown": [{"name": k, "value": v} for k, v in sent_counts.items()],
        "monthly_trends": monthly_trends,
    }


@router.get("/reports/bookings.csv")
def export_bookings_csv(
    property_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    q = db.query(Booking)
    if property_id:
        q = q.filter(Booking.property_id == property_id)
    rows = q.order_by(Booking.check_in.desc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Booking Ref", "Property", "Room", "Room Type", "Guest", "Email",
        "Check-In", "Check-Out", "Nights", "Guests", "Rate/Night",
        "Total Amount", "Status", "Channel", "Payment Status",
    ])
    for b in rows:
        writer.writerow([
            b.booking_ref,
            b.property.name if b.property else "",
            b.room.room_number if b.room else "",
            b.room.room_type if b.room else "",
            b.guest.full_name if b.guest else "",
            b.guest.email if b.guest else "",
            b.check_in.isoformat(),
            b.check_out.isoformat(),
            b.nights,
            b.num_guests,
            b.price_per_night,
            b.total_amount,
            b.status,
            b.channel,
            b.payment_status,
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=nexgile_travai_bookings.csv"},
    )


@router.get("/reports/revenue.csv")
def export_revenue_csv(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    props = db.query(Property).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Property", "Location", "Total Rooms", "Active Bookings", "Room Nights", "Revenue", "ADR", "Occupancy %", "RevPAR"])
    for p in props:
        rooms = db.query(Room).filter(Room.property_id == p.id).all()
        bookings = db.query(Booking).filter(Booking.property_id == p.id, Booking.status != "Cancelled").all()
        rev = round(sum(b.total_amount for b in bookings), 2)
        nights = sum(b.nights for b in bookings)
        adr = round(rev / nights, 2) if nights else 0.0
        occ = round((sum(1 for r in rooms if r.status in ("Occupied", "Reserved")) / len(rooms)) * 100.0, 1) if rooms else 0.0
        revpar = round(adr * (occ / 100.0), 2)
        writer.writerow([p.name, p.location, len(rooms), len(bookings), nights, rev, adr, occ, revpar])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=nexgile_travai_revenue.csv"},
    )


# ---- Dynamic Pricing (Rule-Based) ----
@router.get("/pricing/rules")
def list_pricing_rules(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    rules = db.query(PricingRule).order_by(PricingRule.id.asc()).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "rule_type": r.rule_type,
            "condition_json": json.loads(r.condition_json or "{}"),
            "adjustment_pct": r.adjustment_pct,
            "is_active": r.is_active,
            "description": r.description,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None,
        }
        for r in rules
    ]


@router.put("/pricing/rules/{rule_id}")
def update_pricing_rule(
    rule_id: int,
    payload: PricingRuleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    rule = db.query(PricingRule).filter(PricingRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Pricing rule not found")
    if payload.adjustment_pct is not None:
        rule.adjustment_pct = payload.adjustment_pct
    if payload.is_active is not None:
        rule.is_active = payload.is_active
    if payload.description is not None:
        rule.description = payload.description
    if payload.condition_json is not None:
        rule.condition_json = json.dumps(payload.condition_json)
    log_audit(db, current_user, "PRICING_RULE_UPDATED", "pricing_rule", str(rule.id), f"{rule.name}: {rule.adjustment_pct}%")
    db.commit()
    return {"id": rule.id, "message": "Rule updated"}


@router.post("/pricing/generate")
def run_pricing_engine(
    target_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    recs = generate_recommendations(db, target_date=target_date)
    log_audit(db, current_user, "PRICING_ENGINE_RUN", "pricing", "batch", f"Generated {len(recs)} recommendations")
    db.commit()
    return {"generated": len(recs), "engine": "Rule-based dynamic pricing engine"}


@router.get("/pricing/recommendations")
def list_pricing_recommendations(
    property_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    q = db.query(PricingRecommendation)
    if property_id:
        q = q.filter(PricingRecommendation.property_id == property_id)
    if status_filter:
        q = q.filter(PricingRecommendation.status == status_filter)
    rows = q.order_by(PricingRecommendation.created_at.desc(), PricingRecommendation.id.asc()).all()
    return [
        {
            "id": r.id,
            "room_id": r.room_id,
            "property_id": r.property_id,
            "property_name": r.property.name if r.property else "",
            "room_number": r.room.room_number if r.room else "",
            "room_type": r.room.room_type if r.room else "",
            "base_price": r.room.base_price if r.room else 0.0,
            "min_price": r.room.min_price if r.room else 0.0,
            "max_price": r.room.max_price if r.room else 0.0,
            "current_price": r.current_price,
            "recommended_price": r.recommended_price,
            "change_pct": r.change_pct,
            "reason": r.reason,
            "occupancy_rate": r.occupancy_rate,
            "estimated_impact": r.estimated_impact,
            "status": r.status,
            "override_price": r.override_price,
            "decided_at": r.decided_at.isoformat() if r.decided_at else None,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/pricing/recommendations/{rec_id}/decide")
def decide_pricing_recommendation(
    rec_id: int,
    payload: PricingDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    rec = db.query(PricingRecommendation).filter(PricingRecommendation.id == rec_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    room = rec.room
    action = payload.action.lower()
    if action == "approve":
        rec.status = "Approved"
        if room:
            room.current_price = rec.recommended_price
        detail = f"Approved ${rec.recommended_price:.2f}"
    elif action == "reject":
        rec.status = "Rejected"
        detail = "Rejected recommendation"
    elif action == "override":
        if payload.override_price is None:
            raise HTTPException(status_code=400, detail="override_price is required for override action")
        if room and (payload.override_price < room.min_price or payload.override_price > room.max_price):
            raise HTTPException(
                status_code=400,
                detail=f"Override price must stay within ${room.min_price:.0f}–${room.max_price:.0f}",
            )
        rec.status = "Overridden"
        rec.override_price = round(payload.override_price, 2)
        if room:
            room.current_price = rec.override_price
        detail = f"Overridden to ${rec.override_price:.2f}"
    else:
        raise HTTPException(status_code=400, detail="action must be approve, reject, or override")

    rec.decided_by_id = current_user.id
    rec.decided_at = datetime.utcnow()
    log_audit(db, current_user, "PRICING_DECISION", "pricing_recommendation", str(rec.id), detail)
    db.commit()
    return {"id": rec.id, "status": rec.status, "new_room_price": room.current_price if room else None}


@router.get("/pricing/forecast")
def get_demand_forecast(
    property_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "staff")),
):
    return compute_moving_average_forecast(db, property_id=property_id)
