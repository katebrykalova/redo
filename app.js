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

// Redo: the days of the week, and the passes 
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PASSES = ['Pass 1', 'Pass 2', 'Pass 3'];

/* Home page: go straight to Redo */
app.get('/', function (req, res) {
  res.redirect('/redo');
});

/* ==================================================================
   REDO
   ================================================================== */

/* Redo page: the form and the week */
app.get('/redo', async function (req, res, next) {
  try {
    // get every log, newest first
    const logs = await prisma.log.findMany({
      orderBy: { createdAt: 'desc' }
    });

    // put each log into its day's list
    const monday = [];
    const tuesday = [];
    const wednesday = [];
    const thursday = [];
    const friday = [];
    const saturday = [];
    const sunday = [];
    for (let log of logs) {
      if (log.day === 'Monday') { monday.push(log); }
      if (log.day === 'Tuesday') { tuesday.push(log); }
      if (log.day === 'Wednesday') { wednesday.push(log); }
      if (log.day === 'Thursday') { thursday.push(log); }
      if (log.day === 'Friday') { friday.push(log); }
      if (log.day === 'Saturday') { saturday.push(log); }
      if (log.day === 'Sunday') { sunday.push(log); }
    }


    // count how many misses there were in each pass (same loop as counting each color)
    const counts = [];
    for (let pass of PASSES) {
      let count = 0;
      for (let log of logs) {
        if (log.pass === pass) {
          count = count + log.misses.split(',').length; // "3a, 4a, 5c" -> 3 misses
        }
      }
      counts.push({ pass: pass, count: count });
    }

    res.render('redo', {
      title: 'Redo',
      days: DAYS,
      passes: PASSES,
      monday: monday,
      tuesday: tuesday,
      wednesday: wednesday,
      thursday: thursday,
      friday: friday,
      saturday: saturday,
      sunday: sunday,
      countsJSON: JSON.stringify(counts) // turned into text so the <script> can use it
    });
  } catch (err) {
    next(err);
  }
});

/* Redo form submit: save a log to the database */
app.post('/redo', async function (req, res, next) {
  try {
    const section = req.body.section;
    const misses = req.body.misses;
    const day = req.body.day;
    const pass = req.body.pass;

    // Check 1: did they type a section?
    if (section === '') {
      return res.redirect('/redo');
    }

    // Check 2: did they type their misses?
    if (misses === '') {
      return res.redirect('/redo');
    }

    // Check 3: did they pick one of our days?
    if (DAYS.includes(day) === false) {
      return res.redirect('/redo');
    }

    // Check 4: did they pick one of our passes?
    if (PASSES.includes(pass) === false) {
      return res.redirect('/redo');
    }

    await prisma.log.create({
      data: { section: section, misses: misses, day: day, pass: pass }
    });

    res.redirect('/redo');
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
