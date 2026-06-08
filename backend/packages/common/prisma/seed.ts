import { LicenseType, PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const school = await prisma.school.upsert({
    where: { id: "local-school" },
    update: {},
    create: {
      id: "local-school",
      name: "Local Driving School"
    }
  });

  const admin = await prisma.user.upsert({
    where: { firebaseUid: "seed-admin" },
    update: {
      role: Role.SCHOOL_ADMIN,
      schoolId: school.id
    },
    create: {
      firebaseUid: "seed-admin",
      email: "admin@example.com",
      name: "Seed Admin",
      role: Role.SCHOOL_ADMIN,
      schoolId: school.id
    }
  });

  const instructor = await prisma.user.upsert({
    where: { firebaseUid: "seed-instructor" },
    update: {
      role: Role.INSTRUCTOR,
      schoolId: school.id
    },
    create: {
      firebaseUid: "seed-instructor",
      email: "instructor@example.com",
      name: "Seed Instructor",
      role: Role.INSTRUCTOR,
      active: true,
      schoolId: school.id
    }
  });

  const student = await prisma.user.upsert({
    where: { firebaseUid: "seed-student" },
    update: {
      role: Role.STUDENT,
      schoolId: school.id
    },
    create: {
      firebaseUid: "seed-student",
      email: "student@example.com",
      name: "Seed Student",
      role: Role.STUDENT,
      licenseType: LicenseType.B,
      active: true,
      schoolId: school.id
    }
  });

  await prisma.lesson.upsert({
    where: { id: "seed-lesson" },
    update: {},
    create: {
      id: "seed-lesson",
      schoolId: school.id,
      instructorId: instructor.id,
      studentId: student.id,
      licenseType: LicenseType.B,
      startAt: new Date("2026-06-10T09:00:00.000Z"),
      endAt: new Date("2026-06-10T10:00:00.000Z"),
      notes: "Seed lesson"
    }
  });

  const defaultCriteria = [
    "Pedals",
    "Right of way",
    "Parking",
    "Road positioning",
    "Mirrors",
    "Lane change",
    "Roundabouts",
    "Safety distance"
  ];

  for (const [index, name] of defaultCriteria.entries()) {
    const existing = await prisma.evaluationCriterion.findFirst({
      where: {
        schoolId: school.id,
        licenseType: LicenseType.B,
        name
      }
    });

    if (existing) {
      await prisma.evaluationCriterion.update({
        where: { id: existing.id },
        data: {
          displayOrder: index + 1,
          active: true
        }
      });
    } else {
      await prisma.evaluationCriterion.create({
        data: {
          schoolId: school.id,
          licenseType: LicenseType.B,
          name,
          displayOrder: index + 1,
          active: true
        }
      });
    }
  }

  console.log(`Seeded ${school.name} with admin ${admin.email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
