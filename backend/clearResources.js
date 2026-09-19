const prisma = require("./src/lib/prisma");

async function main() {
    const result = await prisma.resource.deleteMany();

    console.log(`Deleted ${result.count} resources.`);
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });