from datetime import date, datetime, timedelta
import json
from typing import Optional
from sqlalchemy.orm import Session
from ..models import Booking, PricingRecommendation, PricingRule, Room


def is_peak_season(target_date: date) -> bool:
    # Peak travel months: Dec, Jan, May, Jun, Oct, Nov
    return target_date.month in {1, 5, 6, 10, 11, 12}


def is_weekend_stay(target_date: date) -> bool:
    # Friday (4), Saturday (5), Sunday (6)
    return target_date.weekday() in {4, 5, 6}


def calculate_property_occupancy(db: Session, property_id: int, target_date: Optional[date] = None) -> float:
    ref = target_date or date.today()
    rooms = db.query(Room).filter(Room.property_id == property_id).all()
    if not rooms:
        return 0.0
    total = len(rooms)
    # Count rooms occupied/reserved by active bookings overlapping target date OR live room status
    active_booking_room_ids = {
        b.room_id
        for b in db.query(Booking)
        .filter(
            Booking.property_id == property_id,
            Booking.status.in_(["Confirmed", "Checked-in"]),
            Booking.check_in <= ref,
            Booking.check_out > ref,
        )
        .all()
    }
    status_occupied_ids = {r.id for r in rooms if r.status in ("Occupied", "Reserved")}
    occupied_count = len(active_booking_room_ids | status_occupied_ids)
    return round((occupied_count / total) * 100.0, 1)


def compute_recommendation_for_room(
    db: Session,
    room: Room,
    rules_map: dict[str, PricingRule],
    target_date: Optional[date] = None,
    lead_time_days: int = 3,
) -> dict:
    ref = target_date or date.today()
    occ_rate = calculate_property_occupancy(db, room.property_id, ref)
    multiplier = 1.0
    reasons: list[str] = []

    occ_high = rules_map.get("occupancy_high")
    if occ_high and occ_high.is_active:
        cond = json.loads(occ_high.condition_json or "{}")
        threshold = cond.get("threshold", 80)
        if occ_rate >= threshold:
            pct = occ_high.adjustment_pct
            multiplier += pct / 100.0
            reasons.append(f"High property occupancy ({occ_rate:.1f}% >= {threshold}%): +{pct:.0f}%")

    occ_low = rules_map.get("occupancy_low")
    if occ_low and occ_low.is_active:
        cond = json.loads(occ_low.condition_json or "{}")
        threshold = cond.get("threshold", 30)
        if occ_rate <= threshold:
            pct = occ_low.adjustment_pct
            multiplier += pct / 100.0
            reasons.append(f"Low property occupancy ({occ_rate:.1f}% <= {threshold}%): {pct:.0f}%")

    weekend = rules_map.get("weekend")
    if weekend and weekend.is_active and is_weekend_stay(ref):
        pct = weekend.adjustment_pct
        multiplier += pct / 100.0
        reasons.append(f"Weekend demand ({ref.strftime('%A')}): +{pct:.0f}%")

    peak = rules_map.get("peak_season")
    if peak and peak.is_active and is_peak_season(ref):
        pct = peak.adjustment_pct
        multiplier += pct / 100.0
        reasons.append(f"Peak season demand ({ref.strftime('%B')}): +{pct:.0f}%")

    lead = rules_map.get("lead_time")
    if lead and lead.is_active:
        cond = json.loads(lead.condition_json or "{}")
        days_thresh = cond.get("max_days", 3)
        if lead_time_days <= days_thresh:
            pct = lead.adjustment_pct
            multiplier += pct / 100.0
            reasons.append(f"Short booking lead time ({lead_time_days}d): +{pct:.0f}%")

    raw_price = room.base_price * multiplier
    clamped = max(room.min_price, min(room.max_price, round(raw_price, 2)))
    if clamped != round(raw_price, 2):
        reasons.append(
            f"Clamped within configured limits (${room.min_price:.0f}–${room.max_price:.0f})"
        )

    if not reasons:
        reasons.append(f"Balanced demand (occupancy {occ_rate:.1f}%); maintain near base rate.")

    change_pct = round(((clamped - room.current_price) / room.current_price) * 100.0, 2) if room.current_price else 0.0
    # Estimated monthly revenue impact assuming ~18 booked room-nights/month scaled by occupancy
    est_nights = max(8, round(30 * max(0.35, occ_rate / 100.0)))
    estimated_impact = round((clamped - room.current_price) * est_nights, 2)

    return {
        "room_id": room.id,
        "property_id": room.property_id,
        "current_price": round(room.current_price, 2),
        "recommended_price": clamped,
        "change_pct": change_pct,
        "reason": "; ".join(reasons),
        "occupancy_rate": occ_rate,
        "estimated_impact": estimated_impact,
    }


def generate_recommendations(db: Session, target_date: Optional[date] = None) -> list[PricingRecommendation]:
    rules = db.query(PricingRule).all()
    rules_map = {r.rule_type: r for r in rules}
    rooms = db.query(Room).all()
    created: list[PricingRecommendation] = []

    # Remove stale Pending recommendations before regenerating
    db.query(PricingRecommendation).filter(PricingRecommendation.status == "Pending").delete()

    for room in rooms:
        calc = compute_recommendation_for_room(db, room, rules_map, target_date=target_date)
        rec = PricingRecommendation(
            room_id=calc["room_id"],
            property_id=calc["property_id"],
            current_price=calc["current_price"],
            recommended_price=calc["recommended_price"],
            change_pct=calc["change_pct"],
            reason=calc["reason"],
            occupancy_rate=calc["occupancy_rate"],
            estimated_impact=calc["estimated_impact"],
            status="Pending",
        )
        db.add(rec)
        created.append(rec)

    db.commit()
    for r in created:
        db.refresh(r)
    return created


def compute_moving_average_forecast(db: Session, property_id: Optional[int] = None) -> dict:
    """Simple statistical moving-average demand forecast (3-month MA) from historical SQLite bookings."""
    today = date.today()
    months: list[dict] = []
    for i in range(5, -1, -1):
        month_start = (today.replace(day=1) - timedelta(days=i * 28)).replace(day=1)
        if month_start.month == 12:
            next_month = date(month_start.year + 1, 1, 1)
        else:
            next_month = date(month_start.year, month_start.month + 1, 1)
        q = db.query(Booking).filter(
            Booking.check_in >= month_start,
            Booking.check_in < next_month,
            Booking.status != "Cancelled",
        )
        if property_id:
            q = q.filter(Booking.property_id == property_id)
        rows = q.all()
        months.append({
            "month": month_start.strftime("%b %Y"),
            "bookings": len(rows),
            "revenue": round(sum(b.total_amount for b in rows), 2),
            "room_nights": sum(b.nights for b in rows),
            "type": "actual",
        })

    # De-duplicate months by label while preserving order
    seen = set()
    unique_months = []
    for m in months:
        if m["month"] not in seen:
            seen.add(m["month"])
            unique_months.append(m)

    # 3-period moving average forecast for next 3 months
    history_bookings = [m["bookings"] for m in unique_months]
    history_revenue = [m["revenue"] for m in unique_months]
    history_nights = [m["room_nights"] for m in unique_months]

    forecast_months = []
    last_date = today.replace(day=1)
    for step in range(1, 4):
        m = last_date.month + step
        y = last_date.year + (m - 1) // 12
        m = ((m - 1) % 12) + 1
        label = date(y, m, 1).strftime("%b %Y")
        window_b = history_bookings[-3:] if history_bookings else [0]
        window_r = history_revenue[-3:] if history_revenue else [0.0]
        window_n = history_nights[-3:] if history_nights else [0]
        # Slight seasonal factor for statistical clarity
        season_factor = 1.08 if m in {1, 5, 6, 10, 11, 12} else 0.96
        pred_b = max(1, round((sum(window_b) / len(window_b)) * season_factor))
        pred_r = round((sum(window_r) / len(window_r)) * season_factor, 2)
        pred_n = max(1, round((sum(window_n) / len(window_n)) * season_factor))
        forecast_months.append({
            "month": label,
            "bookings": pred_b,
            "revenue": pred_r,
            "room_nights": pred_n,
            "type": "forecast",
        })
        history_bookings.append(pred_b)
        history_revenue.append(pred_r)
        history_nights.append(pred_n)

    return {
        "method": "3-Month Moving Average with Simple Seasonal Adjustment (Statistical — not a trained ML model)",
        "historical": unique_months,
        "forecast": forecast_months,
        "series": unique_months + forecast_months,
    }
