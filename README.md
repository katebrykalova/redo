# Redo

**Live site:** https://redo-5nrc.onrender.com
**Video:** VIDEO_LINK_HERE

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

**What I added:**
- Sorting logs into 7 day lists so the page can show a week.
- Counting individual misses by splitting the text at commas.
- CSS grid for the week, "shelves" with a bottom border, and log "books" with a left border.
- A mobile layout (2 columns) using `media` stylesheet links and `mobile.css` with `@import`, the same way I did it in my midterm.

## Design choices

- **One page:** log, see the week and see progress without clicking around.
- **Cool blue palette and Roboto:** calm and easy to read.
- **Bordered sections (`.highlight`):** reused from my midterm to separate "How it works" and the form.
- **Misses as one text field:** fast to type right after a problem set.

## How I used AI

I used Claude to help plan the idea, debug errors (like running `npx prisma generate` after migrations), and I went through each part so I understand and can explain it.

## Run it locally

1. `npm install`
2. Create a `.env` file with `DATABASE_URL` (Supabase session pooler URL).
3. `npx prisma migrate dev`, then `npx prisma generate`
4. `npm start` and open http://localhost:3000

## Deploy (Render)

- Build: `npm install && npx prisma migrate deploy`
- Start: `npm start`
- Environment variable: `DATABASE_URL`