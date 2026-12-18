"""Shared plans are visible only to two members of an open thread."""
from datetime import datetime, timezone

from cohab.services.matches import _load_candidate, _load_pool, _settled_pairs_for
from cohab.services.matching.eligibility import EligibilityFilter
from cohab.services.safety import blocked_pairs_for

TOPICS = ("budget", "guests", "quiet", "chores", "move", "public", "friend", "payment")
TERMS = {
    "costs": ["Split bills equally", "Split bills by usage"],
    "guests": ["Ask before inviting guests", "Give a day’s notice"],
    "chores": ["Alternate weekly", "Use a shared rota"],
    "quiet": ["Quiet after 10 pm", "Quiet after midnight"],
}


def shared_terms(plan):
    return [choices[plan["a"][key]] for key, choices in TERMS.items()
            if key in plan.get("a", {}) and plan["a"][key] == plan.get("b", {}).get(key)]


def plan_view(row, user, other):
    data = row.plan or {}
    side = "a" if row.user_id_a == user.id else "b"
    peer = "b" if side == "a" else "a"
    mine, theirs = data.get(side, {}), data.get(peer, {})
    slots = sorted(set(mine.get("slots", [])) | set(theirs.get("slots", [])))
    def interests(member):
        values = (member.preference_profile.questionnaire or {}).get("interests", []) if member.preference_profile else []
        return {x for x in values if isinstance(x, str)} if isinstance(values, list) else set()

    tags = interests(user) & interests(other) & set("sports music gaming cooking reading film travel art tech volunteering photo outdoors".split())
    return {
        "interests": sorted(tags),
        "fit": round(row.combined_score * 100),
        "habits": [k for k, v in sorted(row.breakdown.items(), key=lambda item: -min(item[1]["sim_a"], item[1]["sim_b"])) if min(v["sim_a"],v["sim_b"])>=0.8][:3],
        "eligible": user.seeker_type == other.seeker_type == "needs_place",
        "mine": mine, "theirs": theirs, "terms": TERMS,
        "agreed": shared_terms(data),
        "slots": [t for t in slots if datetime.fromisoformat(t) > datetime.now(timezone.utc)],
    }


def shared_rooms(db, user, other):
    # Apply each member's existing constraints, including both block lists.
    pool = [c for c in _load_pool(db, user.id) if c.seeker_type == "has_place" and c.listing_locality]
    for member in (user, other):
        subject = _load_candidate(db, member.id)
        if not subject:
            return []
        pool, _ = EligibilityFilter(blocked_pairs_for(db, member.id),
                                    _settled_pairs_for(db, member.id)).filter(subject, pool)
    return [{"area": c.listing_locality, "rent": c.budget_min, "room": c.listing_room_type,
             "date": c.listing_available_from} for c in sorted(pool, key=lambda c: c.budget_min)]
