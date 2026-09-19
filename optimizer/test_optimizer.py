import requests


data = {

    "resources": [

        {
            "id": "R1",
            "name": "Seminar Hall A",
            "type": "SEMINAR_HALL",
            "capacity": 200,
            "features": [
                "Projector",
                "AC",
                "WiFi"
            ],
            "blocked_intervals": []
        },

        {
            "id": "R2",
            "name": "Seminar Hall B",
            "type": "SEMINAR_HALL",
            "capacity": 120,
            "features": [
                "Projector",
                "WiFi"
            ],
            "blocked_intervals": []
        }
    ],

    "requests": [

        {
            "id": "REQ1",
            "attendees": 100,
            "required_type": "SEMINAR_HALL",
            "required_features": [
                "Projector",
                "WiFi"
            ],
            "importance": "HIGH",
            "urgency": 3,

            "preferred_start":
                "2026-09-18T10:00:00",

            "preferred_end":
                "2026-09-18T12:00:00",

            "candidate_times": [

                {
                    "start":
                        "2026-09-18T10:00:00",

                    "end":
                        "2026-09-18T12:00:00"
                },

                {
                    "start":
                        "2026-09-18T11:00:00",

                    "end":
                        "2026-09-18T13:00:00"
                }
            ]
        },

        {
            "id": "REQ2",
            "attendees": 180,
            "required_type": "SEMINAR_HALL",
            "required_features": [
                "Projector",
                "AC"
            ],
            "importance": "CRITICAL",
            "urgency": 5,

            "preferred_start":
                "2026-09-18T10:00:00",

            "preferred_end":
                "2026-09-18T12:00:00",

            "candidate_times": [

                {
                    "start":
                        "2026-09-18T10:00:00",

                    "end":
                        "2026-09-18T12:00:00"
                }
            ]
        }
    ]
}


response = requests.post(
    "http://127.0.0.1:8000/optimize",
    json=data
)

print(response.json())