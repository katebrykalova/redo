// prisma/sample-data.js
// Fills Redo with ~6 weeks of realistic study sessions for the demo.
// Run with:  node prisma/sample-data.js
// WARNING: deletes all existing courses, problems, and attempts first.

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const WAITS = [1, 3, 7, 21]; // same schedule as app.js
const DAYS = 42;             // how many days of history to create (6 weeks)

// Simple repeatable "random" numbers, so the data is the same every run
let seed = 7;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

// A date that is `daysAgo` days before today, at 7pm
function dayAt(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(19, 0, 0, 0);
  return date;
}

// The two demo courses: each chapter is introduced on a certain day
const COURSES = [
  {
    name: 'Calculus I',
    examDate: '2026-12-08',
    chapters: [
      { name: 'Ch 2', startsDaysAgo: 42, problems: ['1', '2', '3', '4a', '4b', '5'] },
      { name: 'Ch 3', startsDaysAgo: 32, problems: ['1', '2', '3a', '3b', '4', '5a', '5b', '6'] },
      { name: 'Ch 4', startsDaysAgo: 21, problems: ['1', '2', '3a', '3b', '4a', '4b', '5', '6a', '6b'] },
      { name: 'Ch 5', startsDaysAgo: 9,  problems: ['1', '2a', '2b', '3', '4', '5'] },
      { name: 'Ch 6', startsDaysAgo: 2,  problems: ['1', '2', '3a', '3b', '4'] }
    ]
  },
  {
    name: 'Intro to Programming',
    examDate: '2026-12-10',
    chapters: [
      { name: 'Loops', startsDaysAgo: 40, problems: ['1', '2', '3', '4', '5', '6'] },
      { name: 'Functions', startsDaysAgo: 27, problems: ['1', '2', '3', '4', '5', '6', '7'] },
      { name: 'Recursion', startsDaysAgo: 13, problems: ['1', '2', '3', '4'] },
      { name: 'Sorting', startsDaysAgo: 1, problems: ['1', '2', '3', '4'] }
    ]
  }
];

// Chance of getting a problem right: higher at later stages,
// and a little higher every day as the student improves
function chanceOfGot(stage, daysAgo) {
  const improvement = 0.006 * (DAYS - daysAgo);
  return Math.min(0.90, 0.30 + 0.13 * stage + improvement);
}

async function main() {
  // 1. Clear old Redo data (attempts first, because they point to problems)
  await prisma.attempt.deleteMany();
  await prisma.problem.deleteMany();
  await prisma.course.deleteMany();

  for (let c of COURSES) {
    const course = await prisma.course.create({
      data: { name: c.name, examDate: new Date(c.examDate) }
    });

    // problems we are tracking in memory while we simulate the days
    const tracked = [];

    // 2. Go day by day, from 42 days ago up to yesterday
    for (let daysAgo = DAYS; daysAgo >= 1; daysAgo--) {
      const today = dayAt(daysAgo);

      // which problems get worked on today?
      const todaysWork = [];

      // a) new chapter starts today -> every problem in it is attempted for the first time
      for (let chapter of c.chapters) {
        if (chapter.startsDaysAgo === daysAgo) {
          for (let p of chapter.problems) {
            const problem = { label: chapter.name + ' #' + p, stage: 1, nextReview: today, attempts: [] };
            tracked.push(problem);
            todaysWork.push(problem);
          }
        }
      }

      // b) reviews: anything due today (skip a day now and then, like a real student)
      if (random() > 0.15) {
        for (let problem of tracked) {
          if (problem.stage < 5 && problem.nextReview <= today && !todaysWork.includes(problem)) {
            todaysWork.push(problem);
          }
        }
      }

      // 3. Decide each result and move the problem to its next stage
      for (let problem of todaysWork) {
        let result;
        // first try at a brand-new problem is harder (50%)
        const chance = problem.attempts.length === 0 ? 0.5 : chanceOfGot(problem.stage, daysAgo);
        if (random() < chance) {
          result = 'got';
          problem.stage = Math.min(problem.stage + 1, 5);
        } else {
          result = random() < 0.6 ? 'missed' : 'slip';
          problem.stage = 1;
        }
        const wait = problem.stage === 5 ? WAITS[3] : WAITS[problem.stage - 1];
        problem.nextReview = new Date(today.getTime() + wait * 24 * 60 * 60 * 1000);
        problem.attempts.push({ result: result, createdAt: today });
      }
    }

    // 4. Save everything to the database
    for (let problem of tracked) {
      await prisma.problem.create({
        data: {
          label: problem.label,
          stage: problem.stage,
          nextReview: problem.nextReview,
          courseId: course.id,
          attempts: { create: problem.attempts }
        }
      });
    }

    console.log(c.name + ': ' + tracked.length + ' problems added');
  }

  console.log('Done! Sample data is ready.');
}

main()
  .catch(err => { console.error(err); process.exit(1); })
  .finally(() => prisma.$disconnect());