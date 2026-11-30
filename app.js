var createError = require('http-errors');
var express = require('express');
var path = require('path');
var logger = require('morgan');
var hbs = require('hbs');
const port = process.env.PORT || 3000;



require('dotenv').config(); // loads DATABASE_URL from the .env file
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

// Database setup: connect Prisma to the database in DATABASE_URL
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

var app = express();

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'hbs');
hbs.registerPartials(path.join(__dirname, 'views', 'partials'));

app.use(logger('dev'));
app.use(express.urlencoded({ extended: false })); // lets us read form data with req.body
app.use(express.static(path.join(__dirname, 'public')));

/* Home page: go straight to Today */
app.get('/', function (req, res) {
  res.redirect('/today');
});

/* ==================================================================
   REDO
   ================================================================== */

/* Courses page: form to add a course + list of courses */
app.get('/courses', async function (req, res, next) {
  try {
    const courses = await prisma.course.findMany({
      orderBy: { id: 'asc' }
    });
    res.render('courses', { title: 'Courses', courses: courses });
  } catch (err) {
    next(err);
  }
});

/* Course form submit: save a course to the database */
app.post('/courses', async function (req, res, next) {
  try {
    const name = req.body.name;
    const examDate = req.body.examDate; // "2026-12-08" from the date input, or "" if left empty

    // Check: did they type a course name?
    if (name === '') {
      return res.redirect('/courses');
    }

    await prisma.course.create({
      data: {
        name: name,
        examDate: examDate ? new Date(examDate) : null // empty date -> no exam date
      }
    });

    res.redirect('/courses');
  } catch (err) {
    next(err);
  }
});

/* ---------- Scheduling ---------- */

// How many days to wait before reviewing again, for stage 1, 2, 3, 4
// (stage 5 = mastered)
const WAITS = [1, 3, 7, 21];

// "3a, 4a, 5c" -> ["3a", "4a", "5c"]
function splitList(text) {
  if (!text) return [];
  return text.split(',').map(item => item.trim()).filter(item => item !== '');
}

// today + some number of days
function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

// Save one attempt and move the problem to its next stage
async function recordAttempt(courseId, label, result) {
  // find the problem, or create it the first time we see it
  let problem = await prisma.problem.findFirst({
    where: { courseId: courseId, label: label }
  });
  if (problem === null) {
    problem = await prisma.problem.create({
      data: { courseId: courseId, label: label }
    });
  }

  // got it -> move up one stage (max 5). missed or slip -> back to stage 1
  let stage;
  if (result === 'got') {
    stage = Math.min(problem.stage + 1, 5);
  } else {
    stage = 1;
  }

  // stage 5 (mastered) uses the longest wait
  const wait = stage === 5 ? WAITS[3] : WAITS[stage - 1];

  await prisma.problem.update({
    where: { id: problem.id },
    data: { stage: stage, nextReview: daysFromNow(wait) }
  });

  await prisma.attempt.create({
    data: { problemId: problem.id, result: result }
  });
}

/* Log a session page: the form */
app.get('/log', async function (req, res, next) {
  try {
    const courses = await prisma.course.findMany({ orderBy: { id: 'asc' } });
    res.render('log', { title: 'Log a session', courses: courses });
  } catch (err) {
    next(err);
  }
});

/* Log a session submit: save every problem's result */
app.post('/log', async function (req, res, next) {
  try {
    const courseId = Number(req.body.courseId);
    const chapter = req.body.chapter.trim();

    // Check: did they pick a course?
    if (!courseId) {
      return res.redirect('/log');
    }

    // e.g. chapter "Ch 4" + problem "3a" -> label "Ch 4 #3a"
    const makeLabel = item => (chapter ? chapter + ' #' + item : item);

    for (let item of splitList(req.body.got)) {
      await recordAttempt(courseId, makeLabel(item), 'got');
    }
    for (let item of splitList(req.body.missed)) {
      await recordAttempt(courseId, makeLabel(item), 'missed');
    }
    for (let item of splitList(req.body.slip)) {
      await recordAttempt(courseId, makeLabel(item), 'slip');
    }

    res.redirect('/log');
  } catch (err) {
    next(err);
  }
});
/* Today page: every problem due for review today */
app.get('/today', async function (req, res, next) {
  try {
    // end of today, so anything due today or earlier shows up
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const problems = await prisma.problem.findMany({
      where: {
        stage: { lt: 5 },                  // not mastered yet
        nextReview: { lte: endOfToday }    // due today or overdue
      },
      orderBy: { nextReview: 'asc' },
      include: { course: true }            // so we can show the course name
    });

    res.render('today', { title: 'Today', problems: problems });
  } catch (err) {
    next(err);
  }
});

/* Review button on the Today page: record the result, then go back */
app.post('/problems/:id/review', async function (req, res, next) {
  try {
    const result = req.body.result;

    // Check: only accept our three results
    if (['got', 'missed', 'slip'].includes(result) === false) {
      return res.redirect('/today');
    }

    const problem = await prisma.problem.findUnique({
      where: { id: Number(req.params.id) }
    });
    if (problem === null) {
      return res.redirect('/today');
    }

    await recordAttempt(problem.courseId, problem.label, result);
    res.redirect('/today');
  } catch (err) {
    next(err);
  }
});
/* Course dashboard: countdown, mastery grid, and misses chart */
app.get('/courses/:id', async function (req, res, next) {
  try {
    // get the course, its problems, and every attempt on each problem
    const course = await prisma.course.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        problems: {
          orderBy: { id: 'asc' },
          include: { attempts: true }
        }
      }
    });
    if (course === null) {
      return res.redirect('/courses');
    }

    // 1. COUNTDOWN + % MASTERED
    const total = course.problems.length;
    let mastered = 0;
    for (let problem of course.problems) {
      if (problem.stage === 5) {
        mastered = mastered + 1;
      }
    }
    const percent = total > 0 ? Math.round((mastered / total) * 100) : 0;

    let daysLeft = null;
    if (course.examDate) {
      const msPerDay = 1000 * 60 * 60 * 24;
      daysLeft = Math.ceil((course.examDate - new Date()) / msPerDay);
    }

        // 2. MISSES PER WEEK (missed + slip), for the bar chart
    // collect every attempt in this course
    const allAttempts = [];
    for (let problem of course.problems) {
      for (let attempt of problem.attempts) {
        allAttempts.push(attempt);
      }
    }

    const weeks = [];   // ["Week 1", "Week 2", ...]
    const misses = [];  // [13, 12, ...]
    if (allAttempts.length > 0) {
      // the first day anything was logged = start of week 1
      let first = allAttempts[0].createdAt;
      for (let attempt of allAttempts) {
        if (attempt.createdAt < first) {
          first = attempt.createdAt;
        }
      }

      const msPerWeek = 1000 * 60 * 60 * 24 * 7;
      for (let attempt of allAttempts) {
        const week = Math.floor((attempt.createdAt - first) / msPerWeek); // 0, 1, 2...
        while (misses.length <= week) {
          weeks.push('Week ' + (misses.length + 1));
          misses.push(0);
        }
        if (attempt.result !== 'got') {
          misses[week] = misses[week] + 1;
        }
      }
    }

    res.render('course-dashboard', {
      title: course.name,
      course: course,
      problems: course.problems,
      total: total,
      mastered: mastered,
      percent: percent,
      daysLeft: daysLeft,
            weeksJSON: JSON.stringify(weeks),   // turned into text so the <script> can use it
      missesJSON: JSON.stringify(misses)
    });
  } catch (err) {
    next(err);
  }
});
// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// error handler
app.use(function (err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500);
  res.render('error');
});

app.listen(port, function () {
  console.log('Server running on http://localhost:' + port);
});
