import json
import re
from typing import Optional
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Attraction, Property, Room, TravelPackage


def _build_inventory_context(db: Session) -> str:
    props = db.query(Property).filter(Property.is_active == True).all()
    lines = ["AVAILABLE NEXGILE-TRAVAI PROPERTIES & ROOMS (Live SQLite Database):"]
    for p in props:
        rooms = db.query(Room).filter(Room.property_id == p.id).all()
        avail = [r for r in rooms if r.status == "Available"]
        prices = [r.current_price for r in rooms]
        price_range = f"${min(prices):.0f}–${max(prices):.0f}/night" if prices else "N/A"
        lines.append(
            f"- {p.name} ({p.property_type}) in {p.location} | Rating: {p.rating}/5 | "
            f"Available rooms: {len(avail)}/{len(rooms)} | Rates: {price_range}"
        )
        for r in avail[:4]:
            lines.append(
                f"    • Room {r.room_number} ({r.room_type}), ${r.current_price:.0f}/night, up to {r.max_occupancy} guests"
            )
    attrs = db.query(Attraction).limit(10).all()
    if attrs:
        lines.append("\nLOCAL ATTRACTIONS (Simulated demo inventory):")
        for a in attrs:
            lines.append(f"- {a.name} ({a.location}, {a.category}) — ${a.entry_fee:.0f}, ~{a.duration_hours}h")
    pkgs = db.query(TravelPackage).limit(6).all()
    if pkgs:
        lines.append("\nTRAVEL PACKAGES (Simulated demo inventory):")
        for pkg in pkgs:
            lines.append(f"- {pkg.name} ({pkg.destination}, {pkg.duration_days} days) — ${pkg.price:.0f}")
    return "\n".join(lines)


def _call_gemini(prompt: str, system_instruction: str = "") -> Optional[str]:
    if not settings.GEMINI_API_KEY:
        return None
    try:
        from google import genai
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        full_prompt = f"{system_instruction}\n\n{prompt}" if system_instruction else prompt
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL or "gemini-3.5-flash-lite",
            contents=full_prompt,
        )
        text = getattr(response, "text", None)
        return text.strip() if text else None
    except Exception:
        return None


def concierge_reply(db: Session, user_message: str, history: list[dict]) -> tuple[str, str]:
    context = _build_inventory_context(db)
    system_prompt = (
        "You are Nexgile-TravAI's enterprise AI Travel & Hospitality Concierge. "
        "Provide concise, practical, well-structured answers covering hotel recommendations, "
        "budget planning, itineraries, local attractions, restaurants, and hotel FAQs. "
        "Use ONLY the real property and room availability data provided below when citing our hotels. "
        "Clearly mention when suggesting general or simulated attractions/packages.\n\n"
        f"{context}"
    )
    convo = "\n".join([f"{m['role'].capitalize()}: {m['content']}" for m in history[-6:]])
    prompt = f"{convo}\nUser: {user_message}\nAssistant:" if convo else f"User: {user_message}\nAssistant:"

    gemini_text = _call_gemini(prompt, system_prompt)
    if gemini_text:
        return gemini_text, "Gemini"

    # Clearly labeled rule-based demo fallback backed by live SQLite inventory
    return _rule_based_concierge(db, user_message), "Rule-based Demo"


def _rule_based_concierge(db: Session, msg: str) -> str:
    lower = msg.lower()
    props = db.query(Property).filter(Property.is_active == True).all()

    # Check if user asks about a specific city/location
    matched_props = [p for p in props if any(tok in lower for tok in p.location.lower().split(",") if tok.strip()) or any(tok in lower for tok in p.name.lower().split() if len(tok) > 3)]
    if not matched_props:
        matched_props = props

    # Extract budget if mentioned
    budget_match = re.search(r"\$?\s*(\d{2,5})", msg)
    budget_hint = int(budget_match.group(1)) if budget_match else None

    if any(k in lower for k in ["hotel", "room", "stay", "book", "available", "recommend", "price", "budget", "suite", "resort"]):
        lines = [
            "**[Rule-based Demo Mode — Gemini API key not configured]**",
            "",
            "Based on live Nexgile-TravAI SQLite inventory, here are our best matching options:",
            "",
        ]
        found_any = False
        for p in matched_props[:4]:
            avail_rooms = db.query(Room).filter(Room.property_id == p.id, Room.status == "Available").order_by(Room.current_price.asc()).all()
            if budget_hint and budget_hint < 1500:
                filtered = [r for r in avail_rooms if r.current_price <= budget_hint]
                if filtered:
                    avail_rooms = filtered
            if avail_rooms:
                found_any = True
                top = avail_rooms[0]
                lines.append(
                    f"• **{p.name}** ({p.location}) — ★ {p.rating} | {len(avail_rooms)} room(s) available now. "
                    f"Best rate: **Room {top.room_number} ({top.room_type}) at ${top.current_price:.0f}/night** (up to {top.max_occupancy} guests)."
                )
        if not found_any:
            lines.append("• All listed rooms are currently occupied or filtered outside that price range. Try adjusting your dates or budget in **Travel Marketplace**.")
        lines.extend([
            "",
            "Tip: Head to **Reservations** or **Travel Marketplace** to check exact date availability and confirm your booking instantly.",
        ])
        return "\n".join(lines)

    if any(k in lower for k in ["attraction", "visit", "see", "sightseeing", "restaurant", "food", "eat", "dine"]):
        attrs = db.query(Attraction).all()
        loc_attrs = [a for a in attrs if a.location.lower() in lower] or attrs[:5]
        lines = [
            "**[Rule-based Demo Mode — Gemini API key not configured]**",
            "",
            "Here are recommended attractions *(simulated demo inventory)*:",
            "",
        ]
        for a in loc_attrs[:5]:
            fee = "Free" if a.entry_fee == 0 else f"${a.entry_fee:.0f}"
            lines.append(f"• **{a.name}** ({a.location}, {a.category}) — {a.description} | Entry: {fee} | Best time: {a.best_time}")
        lines.extend([
            "",
            "**Dining suggestions:** Try farm-to-table coastal bistros near your property lobby, rooftop lounges for sunset tapas, or ask front desk concierge for dietary-specific spots (vegan, halal, gluten-free).",
        ])
        return "\n".join(lines)

    if any(k in lower for k in ["check-in", "check-out", "cancel", "policy", "faq", "wifi", "breakfast", "parking", "late"]):
        return (
            "**[Rule-based Demo Mode — Gemini API key not configured]**\n\n"
            "Here are our standard Nexgile-TravAI hospitality policies:\n"
            "• **Check-in / Check-out:** Standard check-in is **3:00 PM**; check-out is **11:00 AM**. Early/late options depend on room readiness.\n"
            "• **Cancellation:** Bookings may be cancelled directly from the **Reservations** page prior to check-in.\n"
            "• **Amenities:** Complimentary high-speed Wi-Fi, 24/7 digital concierge, and housekeeping on request.\n"
            "• **Service Requests:** Need extra pillows, room service, or maintenance? Submit a request in **Guest Management** and our staff will mark it Open → In Progress → Resolved."
        )

    if any(k in lower for k in ["itinerary", "plan", "trip", "day", "schedule"]):
        return (
            "**[Rule-based Demo Mode — Gemini API key not configured]**\n\n"
            "I can build a complete day-wise itinerary with estimated expenses, dining, and transport!\n"
            "Use the **Itinerary Generator** tab right here to enter your **destination, number of days, budget, travelers, and interests**, "
            "and I will generate and save a personalized day-by-day plan to your account."
        )

    prop_names = ", ".join(p.name for p in props[:3])
    return (
        "**[Rule-based Demo Mode — Gemini API key not configured]**\n\n"
        f"Welcome to Nexgile-TravAI Concierge! I can help you explore live availability across our portfolio ({prop_names}, and more), "
        "suggest local attractions & dining, explain hotel policies, or craft a budget-aware itinerary.\n\n"
        "Try asking:\n"
        "• *\"Show me available rooms under $250/night\"*\n"
        "• *\"What attractions should I visit in Goa?\"*\n"
        "• *\"What are your check-in and cancellation policies?\"*"
    )


def generate_itinerary(
    db: Session,
    destination: str,
    num_days: int,
    budget: float,
    num_travelers: int,
    interests: str,
) -> tuple[dict, str]:
    # Pull matching live property for grounding
    props = db.query(Property).filter(Property.is_active == True).all()
    dest_lower = destination.lower()
    matched = [p for p in props if any(t in p.location.lower() or p.location.lower() in dest_lower for t in dest_lower.split() if len(t) > 2)]
    hotel_rec = matched[0] if matched else (props[0] if props else None)
    hotel_rate = 180.0
    hotel_label = "Boutique Partner Hotel"
    if hotel_rec:
        avail_room = db.query(Room).filter(Room.property_id == hotel_rec.id).order_by(Room.current_price.asc()).first()
        if avail_room:
            hotel_rate = avail_room.current_price
            hotel_label = f"{hotel_rec.name} — {avail_room.room_type} (Room {avail_room.room_number})"

    prompt = (
        f"Create a {num_days}-day travel itinerary for {destination} for {num_travelers} traveler(s) "
        f"with a total budget of ${budget:.0f} and interests: {interests}. "
        f"Suggested hotel option from our live database: {hotel_label} at ${hotel_rate:.0f}/night. "
        "Return ONLY valid JSON with keys: "
        "summary (string), hotel_recommendation (string), "
        "days (array of {day:int, title:string, morning:string, afternoon:string, evening:string, food:string, transport:string, estimated_cost:number}), "
        "expense_breakdown ({accommodation:number, food:number, activities:number, transport:number}), "
        "tips (array of strings)."
    )

    gemini_text = _call_gemini(prompt)
    if gemini_text:
        try:
            cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", gemini_text.strip(), flags=re.IGNORECASE)
            parsed = json.loads(cleaned)
            if "days" in parsed:
                return parsed, "Gemini"
        except Exception:
            pass

    # Deterministic, well-structured fallback
    attrs = db.query(Attraction).filter(Attraction.location.ilike(f"%{destination.split(',')[0].strip()}%")).all()
    if not attrs:
        attrs = db.query(Attraction).limit(6).all()

    accommodation_est = round(min(budget * 0.45, hotel_rate * num_days), 2)
    remaining = max(0.0, budget - accommodation_est)
    food_est = round(remaining * 0.4, 2)
    activities_est = round(remaining * 0.35, 2)
    transport_est = round(remaining * 0.25, 2)
    per_day_var = round((food_est + activities_est + transport_est) / num_days, 2)

    interest_list = [i.strip() for i in interests.split(",") if i.strip()] or ["sightseeing", "dining"]
    days = []
    for d in range(1, num_days + 1):
        a1 = attrs[(d - 1) % len(attrs)] if attrs else None
        a2 = attrs[d % len(attrs)] if attrs else None
        theme = interest_list[(d - 1) % len(interest_list)].title()
        if d == 1:
            title = f"Arrival & {destination} Highlights"
            morning = f"Arrive in {destination}, check in to {hotel_label}, and refresh."
        elif d == num_days:
            title = f"{theme} & Departure"
            morning = f"Relaxed morning walk and local souvenir market exploration."
        else:
            title = f"{theme} & Local Discovery"
            morning = f"Explore {a1.name} — {a1.description}" if a1 else f"Guided {theme.lower()} tour in central {destination}."

        afternoon = (
            f"Visit {a2.name} ({a2.category}, ~{a2.duration_hours}h)."
            if a2 and d != num_days
            else f"Leisure afternoon cafe hopping and spa/pool downtime."
        )
        evening = (
            f"Sunset promenade and cultural district stroll tailored for {num_travelers} traveler(s)."
            if d != num_days
            else "Wrap-up dinner and airport/station transfer."
        )
        days.append({
            "day": d,
            "title": title,
            "morning": morning,
            "afternoon": afternoon,
            "evening": evening,
            "food": f"Local breakfast buffet; regional lunch bistro; curated {theme.lower()}-quarter dinner.",
            "transport": "App-based cab/rideshare for inter-district hops; walking inside heritage zones.",
            "estimated_cost": round(per_day_var + (accommodation_est / num_days), 2),
        })

    plan = {
        "summary": (
            f"Rule-based {num_days}-day itinerary for {destination} ({num_travelers} traveler(s), "
            f"target budget ${budget:,.0f}). Focus: {interests}. "
            "(Generated using statistical/rule-based demo fallback; configure GEMINI_API_KEY in backend/.env for live Gemini output.)"
        ),
        "hotel_recommendation": f"{hotel_label} (~${hotel_rate:.0f}/night, live DB rate)",
        "days": days,
        "expense_breakdown": {
            "accommodation": accommodation_est,
            "food": food_est,
            "activities": activities_est,
            "transport": transport_est,
        },
        "tips": [
            "Book weekend stays early as dynamic pricing raises rates +15% on Fri–Sun.",
            "Pre-book top attractions online to skip peak-hour queues.",
            "Keep 10% buffer for unexpected transport or specialty dining.",
        ],
    }
    return plan, "Rule-based Demo"


def analyze_review_sentiment(comment: str, rating: int) -> tuple[str, str]:
    if settings.GEMINI_API_KEY and comment.strip():
        text = _call_gemini(
            f"Classify this hotel guest review sentiment as exactly one word: Positive, Neutral, or Negative.\nReview: {comment}"
        )
        if text:
            for label in ("Positive", "Neutral", "Negative"):
                if label.lower() in text.lower():
                    return label, "Gemini"

    # Rule-based fallback
    lower = comment.lower()
    pos_words = ["great", "amazing", "excellent", "clean", "friendly", "love", "perfect", "superb", "comfortable", "wonderful", "best", "helpful", "stunning", "smooth"]
    neg_words = ["bad", "dirty", "slow", "rude", "noisy", "poor", "terrible", "worst", "broken", "expensive", "disappoint", "delay", "issue", "smell", "cold"]
    pos = sum(1 for w in pos_words if w in lower)
    neg = sum(1 for w in neg_words if w in lower)
    if neg > pos or rating <= 2:
        return "Negative", "Rule-based"
    if pos > neg or rating >= 4:
        return "Positive", "Rule-based"
    return "Neutral", "Rule-based"
