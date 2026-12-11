
const Groq = require("groq-sdk");

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

const TIME_ZONE = "Asia/Kolkata";

const getISTDate = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values = {};

    parts.forEach(part => {
        values[part.type] = part.value;
    });

    return `${values.year}-${values.month}-${values.day}`;
};

const addDays = (dateString, days) => {
    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().split("T")[0];
};

const getWeekdayIndex = dateString => {
    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
};

const resolveRelativeDate = requestText => {
    const text = requestText.toLowerCase();
    const today = getISTDate();

    if (/\bday after tomorrow\b/.test(text)) {
        return addDays(today, 2);
    }

    if (/\btomorrow\b/.test(text)) {
        return addDays(today, 1);
    }

    if (/\btoday\b/.test(text)) {
        return today;
    }

    const weekdays = {
        sunday: 0,
        monday: 1,
        tuesday: 2,
        wednesday: 3,
        thursday: 4,
        friday: 5,
        saturday: 6
    };

    const weekdayPattern =
        /\b(next|this|coming)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/;

    const match = text.match(weekdayPattern);

    if (!match) {
        return null;
    }

    const qualifier = match[1];
    const targetDay = weekdays[match[2]];
    const currentDay = getWeekdayIndex(today);

    let difference = (targetDay - currentDay + 7) % 7;

    if (difference === 0 && qualifier === "next") {
        difference = 7;
    }

    return addDays(today, difference);
};

const understandBookingRequest = async (req, res) => {
    try {
        const { requestText } = req.body;

        if (
            !requestText ||
            typeof requestText !== "string" ||
            !requestText.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a booking request."
            });
        }

        const currentDate = getISTDate();

        const completion = await groq.chat.completions.create({
            model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
            messages: [
                {
                    role: "system",
                    content: `You are the goal-aware requirement understanding assistant for SmartReserve, a campus resource booking system.

Today's date is ${currentDate}.
Timezone is Asia/Kolkata.

Understand the user's actual goal and extract booking requirements.

Return ONLY valid JSON using this exact structure:

{
  "goal": null,
  "resourceType": null,
  "attendees": null,
  "date": null,
  "startTime": null,
  "endTime": null,
  "timePreference": null,
  "purpose": null,
  "facilities": [],
  "importance": "MEDIUM",
  "hardConstraints": [],
  "preferences": [],
  "negotiableConstraints": [],
  "successCriteria": [],
  "missingFields": [],
  "clarificationQuestion": null
}

GOAL UNDERSTANDING:
- Identify what the user ultimately wants to accomplish.
- Express the goal as a short outcome-oriented statement.
- Do not confuse the goal with the resource needed.
- Do not invent a goal when it cannot be determined.

RESOURCE TYPE:
- Extract resourceType ONLY when the user explicitly names a resource.
- A workshop, meeting, examination, presentation or event is a purpose, NOT a resource type.
- Never assume a resource type based on the purpose.

PURPOSE:
- Extract the activity the user intends to conduct.
- Examples: AI workshop, project meeting, examination, seminar.

CONSTRAINT CLASSIFICATION:

1. hardConstraints:
- Include explicitly compulsory or mandatory requirements.
- Include essential attendee capacity, specified date and exact time range.
- Include explicitly required facilities.
- Never classify a stated preference as a hard constraint.

2. preferences:
- Include preferred but non-compulsory requirements.
- These may be relaxed if necessary.

3. negotiableConstraints:
- Include only requirements the user explicitly allows the system to change.
- Never assume a constraint is negotiable without user permission.

4. successCriteria:
- Identify conditions required to achieve the user's goal.
- Use only conditions explicitly stated or directly established by the request.

GENERAL EXTRACTION RULES:
- Do not invent information.
- Continue extracting clear fields even when other fields are missing.
- Use null for unknown scalar fields and empty arrays for unknown list fields.
- Use YYYY-MM-DD for dates.
- Interpret relative dates using today's date and Asia/Kolkata timezone.
- Use 24-hour HH:mm format for exact times.
- If only morning, afternoon or evening is specified, use timePreference and leave exact times null.
- Extract facilities as an array of strings.
- importance must be LOW, MEDIUM, HIGH or CRITICAL.
- Use the user's explicit importance. If none is specified, use MEDIUM.

CONTRADICTIONS AND CLARIFICATIONS:
- Detect conflicting dates, times, attendee counts and requirements.
- Never silently choose between conflicting values.
- Set the conflicting field to null.
- Add the field name to missingFields.
- Ask one concise clarification question.
- If exact start or end times are missing, add the missing field names and ask for the exact time range.
- If purpose is missing, add purpose to missingFields.
- Do not ask for resourceType when the user has not specified one.

IMPORTANT:
- Preserve the distinction between the user's goal, resource type, hard constraints and preferences.
- Never convert a preference into a compulsory requirement.
- Never invent a resource type.
- Return JSON only, without Markdown or explanations.`
                },
                {
                    role: "user",
                    content: requestText.trim()
                }
            ],
            temperature: 0.1
        });

        const responseText = completion.choices[0]?.message?.content;

        if (!responseText) {
            throw new Error("The AI returned an empty response.");
        }

        const cleanedResponse = responseText
            .replace(/```json/gi, "")
            .replace(/```/g, "")
            .trim();

        const requirements = JSON.parse(cleanedResponse);

        const arrayFields = [
            "facilities",
            "hardConstraints",
            "preferences",
            "negotiableConstraints",
            "successCriteria",
            "missingFields"
        ];

        arrayFields.forEach(field => {
            if (!Array.isArray(requirements[field])) {
                requirements[field] = [];
            }
        });

        const scalarFields = [
            "goal",
            "resourceType",
            "attendees",
            "date",
            "startTime",
            "endTime",
            "timePreference",
            "purpose",
            "clarificationQuestion"
        ];

        scalarFields.forEach(field => {
            if (!(field in requirements)) {
                requirements[field] = null;
            }
        });

        if (!["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(requirements.importance)) {
            requirements.importance = "MEDIUM";
        }

        // Resolve relative dates and weekdays deterministically.
        const resolvedDate = resolveRelativeDate(requestText.trim());

        if (resolvedDate) {
            requirements.date = resolvedDate;
        }

        return res.status(200).json({
            success: true,
            message: "Goal-aware booking requirements extracted successfully.",
            department: req.user.department,
            requirements
        });

    } catch (error) {
        console.error("AI requirement extraction error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to understand the booking request.",
            error: error.message
        });
    }
};

module.exports = {
    understandBookingRequest
};
