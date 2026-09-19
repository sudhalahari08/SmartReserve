from datetime import datetime
from pulp import (
    LpProblem,
    LpVariable,
    LpBinary,
    LpMinimize,
    lpSum,
    LpStatus,
    value
)


IMPORTANCE_SCORE = {
    "LOW": 1,
    "MEDIUM": 2,
    "HIGH": 3,
    "CRITICAL": 4
}


def parse_time(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def overlaps(start1, end1, start2, end2):
    return start1 < end2 and start2 < end1


def calculate_suitability(request, resource):
    required = set(
        feature.lower()
        for feature in request.get("required_features", [])
    )

    available = set(
        feature.lower()
        for feature in resource.get("features", [])
    )

    if len(required) == 0:
        feature_score = 100
    else:
        matched = len(required.intersection(available))
        feature_score = (matched / len(required)) * 100

    capacity = resource.get("capacity")

    if capacity is None:
        capacity_score = 50
    elif capacity < request["attendees"]:
        return None
    else:
        # Closer capacity gets a higher score.
        unused = capacity - request["attendees"]

        if unused == 0:
            capacity_score = 100
        else:
            capacity_score = max(
                0,
                100 - (unused / capacity) * 100
            )

    return 0.7 * feature_score + 0.3 * capacity_score


def generate_candidates(resources, requests):
    candidates = []

    for request in requests:

        preferred_start = parse_time(request["preferred_start"])

        candidate_times = request.get(
            "candidate_times",
            [
                {
                    "start": request["preferred_start"],
                    "end": request["preferred_end"]
                }
            ]
        )

        for resource in resources:

            # Resource type compatibility
            if request["required_type"] != resource["type"]:
                continue

            # Capacity compatibility
            capacity = resource.get("capacity")

            if (
                capacity is not None
                and capacity < request["attendees"]
            ):
                continue

            # Feature/resource suitability
            suitability = calculate_suitability(
                request,
                resource
            )

            if suitability is None:
                continue

            # Existing bookings / blocked periods
            blocked = resource.get(
                "blocked_intervals",
                []
            )

            for time_option in candidate_times:

                start = parse_time(time_option["start"])
                end = parse_time(time_option["end"])

                blocked_conflict = False

                for block in blocked:

                    block_start = parse_time(block["start"])
                    block_end = parse_time(block["end"])

                    if overlaps(
                        start,
                        end,
                        block_start,
                        block_end
                    ):
                        blocked_conflict = True
                        break

                if blocked_conflict:
                    continue

                time_deviation = abs(
                    (start - preferred_start).total_seconds()
                ) / 60

                waste = 0

                if capacity is not None:
                    waste = max(
                        0,
                        capacity - request["attendees"]
                    )

                candidates.append({
                    "request_id": request["id"],
                    "resource_id": resource["id"],
                    "resource_name": resource["name"],
                    "start": time_option["start"],
                    "end": time_option["end"],
                    "time_deviation": time_deviation,
                    "suitability": suitability,
                    "capacity_waste": waste,
                    "importance": IMPORTANCE_SCORE[
                        request["importance"]
                    ],
                    "urgency": request.get("urgency", 1)
                })

    return candidates


def optimize(resources, requests):

    candidates = generate_candidates(
        resources,
        requests
    )

    if not candidates:
        return {
            "status": "NO_FEASIBLE_ASSIGNMENTS",
            "assignments": [],
            "rejected": [
                request["id"]
                for request in requests
            ],
            "alternatives": {}
        }

    # --------------------------------------------------
    # Create optimization model
    # --------------------------------------------------

    model = LpProblem(
        "SmartReserve_Goal_Programming",
        LpMinimize
    )

    x = {}

    for index, candidate in enumerate(candidates):

        x[index] = LpVariable(
            f"x_{index}",
            cat=LpBinary
        )

    # --------------------------------------------------
    # Goal deviation variables
    # --------------------------------------------------

    d1_minus = LpVariable(
        "d1_minus",
        lowBound=0
    )

    d1_plus = LpVariable(
        "d1_plus",
        lowBound=0
    )

    d2_minus = LpVariable(
        "d2_minus",
        lowBound=0
    )

    d2_plus = LpVariable(
        "d2_plus",
        lowBound=0
    )

    d3_minus = LpVariable(
        "d3_minus",
        lowBound=0
    )

    d3_plus = LpVariable(
        "d3_plus",
        lowBound=0
    )

    d4_minus = LpVariable(
        "d4_minus",
        lowBound=0
    )

    d4_plus = LpVariable(
        "d4_plus",
        lowBound=0
    )

    d5_minus = LpVariable(
        "d5_minus",
        lowBound=0
    )

    d5_plus = LpVariable(
        "d5_plus",
        lowBound=0
    )

    # --------------------------------------------------
    # Constraint: each request can be assigned once
    # --------------------------------------------------

    for request in requests:

        request_candidates = [
            index
            for index, candidate in enumerate(candidates)
            if candidate["request_id"] == request["id"]
        ]

        if request_candidates:

            model += (
                lpSum(
                    x[index]
                    for index in request_candidates
                ) <= 1
            )

    # --------------------------------------------------
    # Constraint: same resource cannot overlap
    # --------------------------------------------------

    for i in range(len(candidates)):

        for j in range(i + 1, len(candidates)):

            c1 = candidates[i]
            c2 = candidates[j]

            if (
                c1["resource_id"] == c2["resource_id"]
                and c1["request_id"] != c2["request_id"]
            ):

                start1 = parse_time(c1["start"])
                end1 = parse_time(c1["end"])

                start2 = parse_time(c2["start"])
                end2 = parse_time(c2["end"])

                if overlaps(
                    start1,
                    end1,
                    start2,
                    end2
                ):
                    model += (
                        x[i] + x[j] <= 1
                    )

    # --------------------------------------------------
    # GOAL 1
    # Maximize number of accepted requests
    # --------------------------------------------------

    accepted = lpSum(x.values())

    target_requests = len(requests)

    model += (
        accepted
        + d1_minus
        - d1_plus
        == target_requests
    )

    # --------------------------------------------------
    # GOAL 2
    # Maximize importance + urgency satisfaction
    # --------------------------------------------------

    priority_achievement = lpSum(
        (
            candidate["importance"]
            + candidate["urgency"]
        ) * x[index]
        for index, candidate in enumerate(candidates)
    )

    target_priority = sum(
        IMPORTANCE_SCORE[
            request["importance"]
        ] + request.get("urgency", 1)
        for request in requests
    )

    model += (
        priority_achievement
        + d2_minus
        - d2_plus
        == target_priority
    )

    # --------------------------------------------------
    # GOAL 3
    # Minimize time deviation
    # --------------------------------------------------

    time_deviation = lpSum(
        candidate["time_deviation"] * x[index]
        for index, candidate in enumerate(candidates)
    )

    model += (
        time_deviation
        + d3_minus
        - d3_plus
        == 0
    )

    # --------------------------------------------------
    # GOAL 4
    # Maximize suitability
    # --------------------------------------------------

    suitability = lpSum(
        candidate["suitability"] * x[index]
        for index, candidate in enumerate(candidates)
    )

    target_suitability = 100 * len(requests)

    model += (
        suitability
        + d4_minus
        - d4_plus
        == target_suitability
    )

    # --------------------------------------------------
    # GOAL 5
    # Minimize capacity wastage
    # --------------------------------------------------

    capacity_waste = lpSum(
        candidate["capacity_waste"] * x[index]
        for index, candidate in enumerate(candidates)
    )

    model += (
        capacity_waste
        + d5_minus
        - d5_plus
        == 0
    )

    # --------------------------------------------------
    # PREEMPTIVE GOAL PROGRAMMING
    # --------------------------------------------------

    goals = [
        ("g1", d1_minus),
        ("g2", d2_minus),
        ("g3", d3_plus),
        ("g4", d4_minus),
        ("g5", d5_plus)
    ]

    optimal_values = {}

    for name, deviation in goals:

    # Set the current goal as the objective
        model.setObjective(deviation)

        model.solve()

        if LpStatus[model.status] != "Optimal":
            return {
            "status": "OPTIMIZATION_FAILED",
            "assignments": [],
            "rejected": [],
            "alternatives": {}
            }

        best_value = value(deviation)

        optimal_values[name] = best_value

    # Preserve the best value before moving to the next goal
        model += deviation == best_value

    # --------------------------------------------------
    # Extract final assignments
    # --------------------------------------------------

    assignments = []

    assigned_request_ids = set()

    for index, candidate in enumerate(candidates):

        if value(x[index]) > 0.5:

            assignments.append({
                "request_id": candidate["request_id"],
                "resource_id": candidate["resource_id"],
                "resource_name": candidate["resource_name"],
                "start": candidate["start"],
                "end": candidate["end"]
            })

            assigned_request_ids.add(
                candidate["request_id"]
            )

    rejected = [
        request["id"]
        for request in requests
        if request["id"]
        not in assigned_request_ids
    ]

    # --------------------------------------------------
    # Find alternative resources for rejected requests
    # --------------------------------------------------

    alternatives = {}

    for request_id in rejected:

        possible = [
            candidate
            for candidate in candidates
            if candidate["request_id"] == request_id
        ]

        possible.sort(
            key=lambda candidate: (
                -candidate["suitability"],
                candidate["time_deviation"],
                candidate["capacity_waste"]
            )
        )

        alternatives[request_id] = [
            {
                "resource_id": candidate["resource_id"],
                "resource_name": candidate["resource_name"],
                "start": candidate["start"],
                "end": candidate["end"],
                "suitability": round(
                    candidate["suitability"],
                    2
                )
            }
            for candidate in possible[:3]
        ]

    return {
        "status": "OPTIMAL",
        "assignments": assignments,
        "rejected": rejected,
        "alternatives": alternatives,
        "goal_values": optimal_values
    }