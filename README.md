# Redo

Live site: https://redo-5nrc.onrender.com

Video: https://drive.google.com/file/d/1fXw2NwHbVzR-cQFUzcsISjHUbWSeZHom/view?usp=sharing

Redo is a study tracker for STEM courses that builds active recall and spaced repetition into how you do practice problems.

## The idea

Research on learning is consistent: testing yourself (active recall) and spacing your review over time (spaced repetition) work better than rereading notes. Dunlosky et al. (2013) rated practice testing and distributed practice as the two most effective study techniques.

Redo turns that into three passes:

1. **Pass 1:** Do a set of problems. Log the ones you missed.
2. **Pass 2:** Redo those the next day, no notes. Log what you still miss.
3. **Pass 3:** Redo them a week later.

Each log goes on the day you plan to redo it, so the week shows what's due. The chart counts misses per pass. If the bars drop, it's sticking.

## How it works

- **Form:** section (e.g. "Ch 4"), misses (e.g. "3a, 4a, 5c"), redo day, and the pass you just finished.
- **Week:** 7 day columns. Each log shows on its redo day.
- **Chart:** total misses for Pass 1, Pass 2 and Pass 3.

## Built from the professor's example

I started from the FF-Express-Supabase example and kept its structure on purpose.

| Professor's example | Redo |
|---|---|
| `COLORS` list | `DAYS` and `PASSES` lists |
| `Person` model | `Log` model (section, misses, day, pass) |
| `POST /`: checks name and color, then `prisma.person.create` | `POST /redo`: checks all 4 fields, then `prisma.log.create` |
| `GET /dashboard`: `findMany` + counting loop | `GET /redo`: `findMany`, sorts logs into 7 days, same counting loop |
| `count = count + 1` | `count = count + log.misses.split(',').length` (counts each miss, not each log) |
| Chart.js bar chart with `countsJSON` | Same chart, misses per pass |

## Code explanation

app.js
Instead of the COLORS list, I made two lists, DAYS and PASSES. They fill my dropdowns, check the form and count misses for the chart. I also made 7 empty lists, one for each day, and a loop puts each log in the list for its day, so it shows up under the right day. I used the example's counting loop to count misses in each pass, but instead of adding 1, I used split(',').length, so "3a, 4a, 5c" counts as 3 misses. The form route saves a new log to the database, same as example's form route.

schema.prisma
I added a Log table based on the example's Person table. It saves the section, the misses, the day to redo it, and the pass.

layout.hbs
I added a second stylesheet for phones. 

header.hbs and footer.hbs
I changed the links and text to fit my project.

redo.hbs
This is my one page, it shows how it works, the week with each day's logs, the form, and the chart. The chart is the example's Chart.js code with my labels and color.

style.css
I added to the original style and added my colors and font, a 7 column grid for the week, "shelves", and the logs styled like books.

mobile.css
On phones, the week changes to 2 columns and the chart fits the screen.



## Design choices

- **One page:** log, see the week and see progress without clicking around.
- **Cool blue palette and Roboto:** calm and easy to read.
- **Bordered sections (`.highlight`):** reused from my midterm to separate "How it works" and the form.
- **Misses as one text field:** fast to type right after a problem set.

## How I used AI

I used Claude to help plan the idea, figure out the loops (sorting logs into days and counting misses with split), set up the Log table in the database, style the week as shelves and books, and fix errors (like running npx prisma generate after migrations).

## Run it locally

1. `npm install`
2. Create a `.env` file with `DATABASE_URL` (Supabase session pooler URL).
3. `npx prisma migrate dev`, then `npx prisma generate`
4. `npm start` and open http://localhost:3000

## Deploy (Render)

- Build: `npm install && npx prisma migrate deploy`
- Start: `npm start`
- Environment variable: `DATABASE_URL`