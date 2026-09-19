const fs = require("fs");
const { parse } = require("csv-parse/sync");
const prisma = require("./src/lib/prisma");

const filePath = "./resources.csv";

const validTypes = new Set([
    "SEMINAR_HALL",
    "LAB",
    "AUDITORIUM",
    "SPORTS_FACILITY",
    "EQUIPMENT",
    "MEETING_ROOM",
    "CLASSROOM",
    "LIBRARY",
    "COMPUTER_CENTRE",
    "RESEARCH_LAB",
    "WORKSHOP",
    "CONFERENCE_ROOM"
]);

function cleanValue(value) {
    if (!value) return null;

    const cleaned = value.trim();

    if (
        cleaned === "" ||
        cleaned.toLowerCase() === "not specified"
    ) {
        return null;
    }

    return cleaned;
}

function getCapacity(value) {
    const cleaned = cleanValue(value);

    if (!cleaned) return null;

    // Accept only simple numeric values
    if (/^\d+$/.test(cleaned)) {
        return parseInt(cleaned, 10);
    }

    return null;
}

function getFeatures(value) {
    const cleaned = cleanValue(value);

    if (!cleaned) return [];

    return cleaned
        .split(";")
        .map(item => item.trim())
        .filter(item => item.length > 0);
}

async function main() {

    // ---------------------------------------------
    // Check CSV file
    // ---------------------------------------------

    if (!fs.existsSync(filePath)) {
        throw new Error(
            "resources.csv not found. Put it inside E:\\SmartReserve\\backend"
        );
    }

    // ---------------------------------------------
    // Read CSV
    // ---------------------------------------------

    const csvData = fs.readFileSync(filePath, "utf8");

    const rows = parse(csvData, {
        columns: true,
        skip_empty_lines: true,
        bom: true,
        relax_column_count: true
    });

    console.log(`Found ${rows.length} rows in CSV.`);

    let inserted = 0;
    let skipped = 0;
    let invalid = 0;

    // ---------------------------------------------
    // Import resources from CSV
    // ---------------------------------------------

    for (const row of rows) {

        const name = cleanValue(row.Resource_Name);
        const type = cleanValue(row.Resource_Type);
        const department = cleanValue(row.Department);

        // Validate resource
        if (!name || !type) {
            invalid++;

            console.log(
                "Skipped invalid row:",
                row.Resource_ID
            );

            continue;
        }

        // Validate ResourceType
        if (!validTypes.has(type)) {
            invalid++;

            console.log(
                `Skipped ${name}: invalid Resource_Type "${type}"`
            );

            continue;
        }

        // Check whether resource already exists
        // using name + department so duplicate names
        // in different departments remain separate.
        const existing = await prisma.resource.findFirst({
            where: {
                name: name,
                department: department
            }
        });

        if (existing) {
            skipped++;

            console.log(
                `Already exists: ${name}`
            );

            continue;
        }

        // Create resource
        const resource = await prisma.resource.create({
            data: {
                name: name,
                type: type,
                department: department,
                capacity: getCapacity(row.Capacity),
                location: cleanValue(row.Location),
                features: getFeatures(row.Facilities)
            }
        });

        inserted++;

        console.log(
            `Inserted: ${resource.name}`
        );
    }

    // ---------------------------------------------
    // Assign Room Numbers + Locations
    // ---------------------------------------------

    const allResources = await prisma.resource.findMany({
        orderBy: [
            {
                department: "asc"
            },
            {
                name: "asc"
            }
        ]
    });

    const roomCounters = {};

    for (const resource of allResources) {

        const department =
            resource.department || "Campus";

        if (!roomCounters[department]) {
            roomCounters[department] = 1;
        }

        const roomNo =
            department === "Campus"
                ? `Campus-${roomCounters[department]}`
                : String(roomCounters[department]);

        const location =
            department === "Campus"
                ? "Campus"
                : `${department} Department`;

        await prisma.resource.update({
            where: {
                id: resource.id
            },
            data: {
                roomNo: roomNo,
                location: location
            }
        });

        roomCounters[department]++;

        console.log(
            `Room assigned: ${resource.name} → Room ${roomNo}`
        );
    }

    console.log(
        "Room numbers and locations assigned."
    );

    // ---------------------------------------------
    // Fill NULL capacities
    //
    // These are prototype/demo values for resources
    // where the CSV did not contain a numeric capacity.
    // ---------------------------------------------

    const defaultCapacities = {
        LAB: [32, 65, 65, 120],
        SEMINAR_HALL: 120,
        AUDITORIUM: 1500,
        SPORTS_FACILITY: 100,
        EQUIPMENT: 1,
        MEETING_ROOM: 20,
        CLASSROOM: 60,
        LIBRARY: 50,
        COMPUTER_CENTRE: 30,
        RESEARCH_LAB: 32,
        WORKSHOP: 120,
        CONFERENCE_ROOM: 20
    };

    const resourcesWithNullCapacity =
        await prisma.resource.findMany({
            where: {
                capacity: null
            },
            orderBy: {
                name: "asc"
            }
        });

    const typeCounters = {};

    for (const resource of resourcesWithNullCapacity) {

        const type = resource.type;

        let capacity;

        if (type === "LAB") {

            if (!typeCounters[type]) {
                typeCounters[type] = 0;
            }

            const labCapacities =
                defaultCapacities.LAB;

            capacity =
                labCapacities[
                    typeCounters[type] %
                    labCapacities.length
                ];

            typeCounters[type]++;

        } else {

            capacity =
                defaultCapacities[type] || 30;
        }

        await prisma.resource.update({
            where: {
                id: resource.id
            },
            data: {
                capacity: capacity
            }
        });

        console.log(
            `Capacity assigned: ${resource.name} → ${capacity}`
        );
    }

    console.log(
        `Filled ${resourcesWithNullCapacity.length} previously NULL capacities.`
    );

    // ---------------------------------------------
    // Final summary
    // ---------------------------------------------

    console.log("\n----------------------------");
    console.log("IMPORT COMPLETED");
    console.log("----------------------------");
    console.log(`CSV rows:  ${rows.length}`);
    console.log(`Inserted:  ${inserted}`);
    console.log(`Skipped:   ${skipped}`);
    console.log(`Invalid:   ${invalid}`);
    console.log("----------------------------");

}

// ---------------------------------------------
// Run
// ---------------------------------------------

main()
    .catch((error) => {
        console.error("\nImport failed:");
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });