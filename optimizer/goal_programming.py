from datetime import datetime
from pulp import (
    LpProblem,
    LpVariable,
    LpBinary,
    LpMinimize,
    lpSum,
    LpStatus,
    PULP_CBC_CMD,
    value
)

IMPORTANCE_SCORE = {
    "LOW": 1,
    "MEDIUM": 2,
    "HIGH": 3,
    "CRITICAL": 4
}

GOAL_TOLERANCE = 0.0001

FACILITY_ALIASES = {
    "projector": ["projector"],
    "ac": ["ac", "air conditioning", "air-conditioned", "air conditioned"],
    "whiteboard": ["whiteboard", "white board"],
    "internet": ["internet", "wi-fi", "wifi"],
    "sound system": ["sound system", "audio system", "speakers"],
    "computer": ["computer", "computers", "desktop", "pc"],
    "microphone": ["microphone", "mic"],
    "smart board": ["smart board", "interactive board"]
}


def parse_time(time_value):
    if isinstance(time_value, datetime):
        parsed = time_value
    else:
        parsed = datetime.fromisoformat(str(time_value).replace("Z", "+00:00"))
    if parsed.tzinfo is not None:
        from datetime import timezone
        parsed = parsed.astimezone(timezone.utc).replace(tzinfo=None)
    return parsed


def overlaps(start1, end1, start2, end2):
    return start1 < end2 and start2 < end1


def normalize_text(value):
    return " ".join(str(value).strip().lower().replace("_", " ").split())


def normalize_features(features):
    if features is None:
        return set()

    if isinstance(features, dict):
        return {
            normalize_text(key)
            for key, enabled in features.items()
            if enabled
        }

    if isinstance(features, str):
        return {
            normalize_text(item)
            for item in features.replace(";", ",").split(",")
            if normalize_text(item)
        }

    if isinstance(features, (list, tuple, set)):
        return {
            normalize_text(item)
            for item in features
            if normalize_text(item)
        }

    return {normalize_text(features)}


def resource_text(resource):
    values = [
        resource.get("name", ""),
        resource.get("type", ""),
        resource.get("location", ""),
        resource.get("department", ""),
        resource.get("roomNo", ""),
        resource.get("cpu", ""),
        resource.get("furniture", "")
    ]
    values.extend(normalize_features(resource.get("features", [])))
    boolean_fields = {
        "projector": "projector", "ac": "ac", "whiteboard": "whiteboard",
        "internet": "internet", "sound system": "soundSystem",
        "computer": "computers", "microphone": "microphone",
        "smart board": "smartBoard"
    }
    values.extend(
        facility for facility, field in boolean_fields.items()
        if resource.get(field) is True
    )
    return normalize_text(" ".join(str(item) for item in values if item))


def extract_hard_facilities(request):
    required = set()
    constraints = request.get("hard_constraints", [])

    if isinstance(constraints, str):
        constraints = [constraints]

    if not isinstance(constraints, (list, tuple, set)):
        constraints = []

    for constraint in constraints:
        if isinstance(constraint, dict):
            name = normalize_text(
                constraint.get("facility")
                or constraint.get("feature")
                or constraint.get("name")
                or constraint.get("constraint")
                or ""
            )
            if name:
                required.add(name)
            continue

        text = normalize_text(constraint)
        if not text:
            continue

        # Only recognize explicitly required facilities. Avoid interpreting
        # negated statements such as "projector is not required".
        if any(word in text for word in ("not required", "not need", "without", "no need")):
            continue

        for facility, aliases in FACILITY_ALIASES.items():
            if any(alias in text for alias in aliases):
                required.add(facility)

    return required


def constraint_name(constraint):
    if isinstance(constraint, dict):
        value = (constraint.get("facility") or constraint.get("feature")
                 or constraint.get("name") or constraint.get("value")
                 or constraint.get("constraint") or constraint.get("description") or "")
    else:
        value = constraint
    text = normalize_text(value)
    for facility, aliases in FACILITY_ALIASES.items():
        if text == facility or any(text == alias for alias in aliases):
            return facility
        if any(alias in text for alias in aliases):
            return facility
    return text


def extract_negotiable_facilities(request):
    values = request.get("negotiable_constraints", [])
    if isinstance(values, (str, dict)):
        values = [values]
    if not isinstance(values, (list, tuple, set)):
        return []
    result = []
    for item in values:
        name = constraint_name(item)
        if name and name not in result:
            result.append(name)
    return result


def facility_is_available(facility, resource):
    aliases = FACILITY_ALIASES.get(facility, [facility])
    available = normalize_features(resource.get("features", []))

    boolean_fields = {
        "projector": "projector",
        "ac": "ac",
        "whiteboard": "whiteboard",
        "internet": "internet",
        "sound system": "soundSystem",
        "computer": "computers",
        "microphone": "microphone",
        "smart board": "smartBoard"
    }

    field = boolean_fields.get(facility)
    if field and resource.get(field) is True:
        return True

    for alias in aliases:
        if alias in available:
            return True

    text = resource_text(resource)
    return any(alias in text for alias in aliases)


def preference_match(preference, resource):
    if isinstance(preference, dict):
        preference = (
            preference.get("value")
            or preference.get("name")
            or preference.get("preference")
            or preference.get("description")
            or ""
        )

    phrase = normalize_text(preference)
    if not phrase:
        return False

    text = resource_text(resource)

    # Match a full phrase first, then meaningful words. This is a lightweight
    # ranking signal, not semantic language understanding.
    if phrase in text:
        return True

    words = [
        word for word in phrase.split()
        if len(word) > 2 and word not in {
            "prefer", "preferred", "preferably", "with", "near",
            "good", "available", "want", "like"
        }
    ]

    return bool(words) and any(word in text for word in words)


def calculate_suitability(request, resource, relaxed_constraints=None):
    required_features = normalize_features(request.get("required_features", []))
    boolean_fields = {
        "projector": "projector", "ac": "ac", "whiteboard": "whiteboard",
        "internet": "internet", "sound system": "soundSystem",
        "computer": "computers", "microphone": "microphone",
        "smart board": "smartBoard"
    }
    if required_features:
        matched = sum(1 for feature in required_features
                      if facility_is_available(feature, resource))
        feature_score = matched / len(required_features) * 100
    else:
        feature_score = 100

    capacity = resource.get("capacity")
    attendees = int(request.get("attendees", 0))
    if capacity is None:
        capacity_score = 50
    else:
        capacity = int(capacity)
        if capacity < attendees:
            return None
        capacity_score = 100 if capacity == 0 else max(
            0, 100 - ((capacity - attendees) / capacity) * 100
        )

    preferences = request.get("preferences", [])
    if isinstance(preferences, str):
        preferences = [preferences]
    if not isinstance(preferences, (list, tuple, set)):
        preferences = []
    preference_score = (
        sum(1 for item in preferences if preference_match(item, resource))
        / len(preferences) * 100 if preferences else 100
    )
    penalty = min(30, 10 * len(relaxed_constraints or []))
    base_score = 0.7 * feature_score + 0.3 * capacity_score
    return max(0, 0.8 * base_score + 0.2 * preference_score - penalty)


def generate_candidates(resources, requests):
    candidates = []
    for request in requests:
        if not request.get("preferred_start") or not request.get("preferred_end"):
            continue
        try:
            preferred_start = parse_time(request["preferred_start"])
        except (TypeError, ValueError):
            continue

        candidate_times = request.get("candidate_times") or [{
            "start": request["preferred_start"], "end": request["preferred_end"]
        }]
        if not isinstance(candidate_times, list):
            candidate_times = []

        required_type = request.get("required_type")
        required_type = normalize_text(required_type) if required_type else None
        hard_facilities = extract_hard_facilities(request)
        negotiable_facilities = extract_negotiable_facilities(request)
        try:
            attendees = int(request.get("attendees", 0))
        except (TypeError, ValueError):
            continue
        if attendees <= 0:
            continue

        for resource in resources:
            if not isinstance(resource, dict) or resource.get("id") is None:
                continue
            if required_type and required_type != normalize_text(resource.get("type", "")):
                continue
            capacity = resource.get("capacity")
            try:
                if capacity is not None and int(capacity) < attendees:
                    continue
            except (TypeError, ValueError):
                continue

            if any(not facility_is_available(item, resource) for item in hard_facilities):
                continue
            relaxed = [item for item in negotiable_facilities
                       if not facility_is_available(item, resource)]
            suitability = calculate_suitability(request, resource, relaxed)
            if suitability is None:
                continue

            for option in candidate_times:
                try:
                    start, end = parse_time(option["start"]), parse_time(option["end"])
                except (KeyError, TypeError, ValueError):
                    continue
                if start >= end:
                    continue
                blocked = False
                for interval in resource.get("blocked_intervals", []):
                    try:
                        bs, be = parse_time(interval["start"]), parse_time(interval["end"])
                    except (KeyError, TypeError, ValueError):
                        continue
                    if overlaps(start, end, bs, be):
                        blocked = True
                        break
                if blocked:
                    continue

                importance = str(request.get("importance", "MEDIUM")).upper()
                if importance not in IMPORTANCE_SCORE:
                    importance = "MEDIUM"
                try:
                    urgency = max(1, int(request.get("urgency", 1)))
                except (TypeError, ValueError):
                    urgency = 1
                candidates.append({
                    "request_id": request.get("id"),
                    "resource_id": resource["id"],
                    "resource_name": resource.get("name", str(resource["id"])),
                    "start": option["start"],
                    "end": option["end"],
                    "time_deviation": abs((start - preferred_start).total_seconds()) / 60,
                    "suitability": suitability,
                    "capacity_waste": max(0, int(capacity) - attendees) if capacity is not None else 0,
                    "importance": IMPORTANCE_SCORE[importance],
                    "urgency": urgency,
                    "relaxed_constraints": relaxed
                })
    return candidates


def build_alternatives(candidates, requests, assignments=None):
    alternatives = {}
    assignments = assignments or []
    for request in requests:
        request_id = request.get("id")
        possible = []
        for candidate in candidates:
            if candidate["request_id"] != request_id:
                continue
            conflicts = any(
                selected.get("resource_id") == candidate["resource_id"]
                and selected.get("request_id") != request_id
                and overlaps(parse_time(candidate["start"]), parse_time(candidate["end"]),
                             parse_time(selected["start"]), parse_time(selected["end"]))
                for selected in assignments
            )
            if not conflicts:
                possible.append(candidate)

        possible.sort(key=lambda c: (
            len(c.get("relaxed_constraints", [])), -c["suitability"],
            c["time_deviation"], c["capacity_waste"]
        ))
        output, seen = [], set()
        for candidate in possible:
            key = (candidate["resource_id"], candidate["start"], candidate["end"])
            if key in seen:
                continue
            seen.add(key)
            relaxed = candidate.get("relaxed_constraints", [])
            output.append({
                "resource_id": candidate["resource_id"],
                "resource_name": candidate["resource_name"],
                "start": candidate["start"],
                "end": candidate["end"],
                "suitability": round(candidate["suitability"], 2),
                "relaxed_constraints": relaxed,
                "reason": "All hard constraints satisfied." if not relaxed
                          else "All hard constraints satisfied; relaxed: " + ", ".join(relaxed)
            })
            if len(output) >= 3:
                break
        alternatives[request_id] = output
    return alternatives


def empty_result(status, requests, goal_values=None, **extra):
    result = {
        "status": status,
        "assignments": [],
        "rejected": [request.get("id") for request in requests],
        "alternatives": {},
        "goal_values": goal_values or {}
    }
    result.update(extra)
    return result


def optimize(resources, requests):
    if not isinstance(resources, list) or not isinstance(requests, list):
        return {
            "status": "INVALID_INPUT",
            "error": "Resources and requests must be lists.",
            "assignments": [],
            "rejected": [],
            "alternatives": {},
            "goal_values": {}
        }

    if not resources or not requests:
        return empty_result("NO_FEASIBLE_ASSIGNMENTS", requests)

    candidates = generate_candidates(resources, requests)

    if not candidates:
        return empty_result("NO_FEASIBLE_ASSIGNMENTS", requests)

    model = LpProblem(
        "SmartReserve_Goal_Programming",
        LpMinimize
    )

    x = {
        index: LpVariable(f"x_{index}", cat=LpBinary)
        for index in range(len(candidates))
    }

    # Goal deviation variables for the original five goals.
    d1_minus = LpVariable("d1_minus", lowBound=0)
    d1_plus = LpVariable("d1_plus", lowBound=0)
    d2_minus = LpVariable("d2_minus", lowBound=0)
    d2_plus = LpVariable("d2_plus", lowBound=0)
    d3_minus = LpVariable("d3_minus", lowBound=0)
    d3_plus = LpVariable("d3_plus", lowBound=0)
    d4_minus = LpVariable("d4_minus", lowBound=0)
    d4_plus = LpVariable("d4_plus", lowBound=0)
    d5_minus = LpVariable("d5_minus", lowBound=0)
    d5_plus = LpVariable("d5_plus", lowBound=0)

    # Each request can receive at most one assignment.
    for request in requests:
        request_candidates = [
            index for index, candidate in enumerate(candidates)
            if candidate["request_id"] == request.get("id")
        ]
        if request_candidates:
            model += lpSum(x[index] for index in request_candidates) <= 1

    # A resource cannot be assigned to overlapping requests.
    for i in range(len(candidates)):
        for j in range(i + 1, len(candidates)):
            first = candidates[i]
            second = candidates[j]

            if (
                first["resource_id"] == second["resource_id"]
                and first["request_id"] != second["request_id"]
                and overlaps(
                    parse_time(first["start"]),
                    parse_time(first["end"]),
                    parse_time(second["start"]),
                    parse_time(second["end"])
                )
            ):
                model += x[i] + x[j] <= 1

    # GOAL 1: Maximize accepted booking requests.
    accepted = lpSum(x.values())
    model += accepted + d1_minus - d1_plus == len(requests)

    # GOAL 2: Maximize importance and urgency satisfaction.
    priority_achievement = lpSum(
        (candidate["importance"] + candidate["urgency"]) * x[index]
        for index, candidate in enumerate(candidates)
    )
    target_priority = 0
    for request in requests:
        try:
            urgency_value = max(1, int(request.get("urgency", 1)))
        except (TypeError, ValueError):
            urgency_value = 1
        target_priority += IMPORTANCE_SCORE.get(
            str(request.get("importance", "MEDIUM")).upper(), 2
        ) + urgency_value
    model += (
        priority_achievement + d2_minus - d2_plus
        == target_priority
    )

    # GOAL 3: Minimize deviation from the preferred time.
    time_deviation = lpSum(
        candidate["time_deviation"] * x[index]
        for index, candidate in enumerate(candidates)
    )
    model += time_deviation + d3_minus - d3_plus == 0

    # GOAL 4: Maximize resource suitability.
    suitability = lpSum(
        candidate["suitability"] * x[index]
        for index, candidate in enumerate(candidates)
    )
    model += suitability + d4_minus - d4_plus == 100 * len(requests)

    # GOAL 5: Minimize capacity wastage.
    capacity_waste = lpSum(
        candidate["capacity_waste"] * x[index]
        for index, candidate in enumerate(candidates)
    )
    model += capacity_waste + d5_minus - d5_plus == 0

    # Preemptive priorities: preserve the original five-goal order.
    goals = [
        ("g1", d1_minus),
        ("g2", d2_minus),
        ("g3", d3_plus),
        ("g4", d4_minus),
        ("g5", d5_plus)
    ]

    optimal_values = {}
    solver = PULP_CBC_CMD(msg=False)

    for name, deviation in goals:
        model.setObjective(deviation)
        model.solve(solver)

        solver_status = LpStatus[model.status]
        if solver_status != "Optimal":
            return empty_result(
                "OPTIMIZATION_FAILED",
                requests,
                optimal_values,
                failed_goal=name,
                solver_status=solver_status
            )

        best_value = value(deviation)
        if best_value is None:
            best_value = 0

        optimal_values[name] = best_value
        tolerance = GOAL_TOLERANCE * max(1, abs(best_value))
        model += deviation <= best_value + tolerance

    assignments = []
    assigned_request_ids = set()

    for index, candidate in enumerate(candidates):
        variable_value = value(x[index])
        if variable_value is not None and variable_value > 0.5:
            assignments.append({
                "request_id": candidate["request_id"],
                "resource_id": candidate["resource_id"],
                "resource_name": candidate["resource_name"],
                "start": candidate["start"],
                "end": candidate["end"],
                "suitability": round(candidate["suitability"], 2),
                "relaxed_constraints": candidate.get("relaxed_constraints", [])
            })
            assigned_request_ids.add(candidate["request_id"])

    rejected = [
        request["id"]
        for request in requests
        if request.get("id") not in assigned_request_ids
    ]

    alternatives = build_alternatives(candidates, requests, assignments)

    return {
        "status": "OPTIMAL",
        "assignments": assignments,
        "rejected": rejected,
        "alternatives": alternatives,
        "goal_values": optimal_values
    }