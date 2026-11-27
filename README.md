# University Management System

One portal for admins, teachers, students and parents to manage classes, attendance, marks,
timetables and fee records.

**Stack:** React (Vite) + Node.js + Express + MongoDB (Mongoose), JWT authentication, PDFKit for PDFs.

## Live demo

**https://university-management-system-seven-livid.vercel.app**

The backend runs on a free plan and goes to sleep when idle, so the first load can take 30-60 seconds.
Demo logins are listed [below](#demo-logins-after-npm-run-seeddemo).

## Screenshots

### Admin

**Dashboard**
![Admin dashboard](screenshots/admin-dashboard.png)

**Timetable** (a different plan every day)
![Timetable](screenshots/timetable.png)

**Fees** (vouchers turn paid by themselves when a student or parent pays online)
![Fees](screenshots/fees.png)

### Teacher

**Attendance**
![Attendance](screenshots/attendance.png)

### Student and parent

**Report card (PDF)**
![Report card](screenshots/report-card.png)

**Parent dashboard** (two children in different classes)
![Parent dashboard](screenshots/parent-dashboard.png)

**Online fee payment** (demo card payment)
![Online payment](screenshots/pay-fees.png)

## Features

| Role | What they can do |
|---|---|
| **Admin** | Manage users, classes, teachers, students (add / edit / delete), subjects and weekly timetables. Mark attendance and view monthly reports. Create exams, enter marks, download report cards. Generate fee vouchers per class. Vouchers turn "paid" by themselves when a student or parent pays online (with who paid and the reference); admins cannot mark them paid or unpaid by hand, and paid vouchers are locked. Download voucher PDFs. Dashboard with school-wide numbers. |
| **Teacher** | See own lessons and the students of their own classes. Mark attendance, view the monthly attendance report (CSV download). Create exams, enter marks, download report cards. |
| **Student** | Own timetable, attendance, results with downloadable PDF report cards, fee vouchers (PDF), and can **pay vouchers online** (demo card payment). |
| **Parent** | Read-only view of each linked child's timetable, attendance, results, report cards and fees. |

Highlights: role-based access on every API route, timetable clash detection (same class or same teacher),
grades and class rank, overdue fee detection, PDF report cards and fee vouchers.

## Setup

Requirements: Node.js 18+ and a MongoDB database (local or MongoDB Atlas).

### 1. Backend

```
cd server
npm install
copy .env.example .env      (macOS/Linux: cp .env.example .env)
```

Edit `server/.env`:

| Variable | Meaning |
|---|---|
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string, e.g. `mongodb://127.0.0.1:27017/ums` or your Atlas URI ending in `/ums` |
| `JWT_SECRET` | Any long random string |
| `CLIENT_URL` | Frontend address, `http://localhost:5173` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account |
| `CURRENCY` | Shown on fee vouchers (default `USD`) |

Then:

```
npm run seed:admin      # creates the admin account
npm run seed:demo       # optional: demo classes, students, attendance, marks and fees
node scripts/seedDemo.js --reset-timetable   # re-run and replace the demo classes' timetables with the demo plan
npm run dev             # http://localhost:5000
```

### 2. Frontend

```
cd client
npm install
npm run dev             # http://localhost:5173
```

Optional `client/.env`: `VITE_API_URL` (default `http://localhost:5000/api`) and `VITE_CURRENCY`.

## Demo logins (after `npm run seed:demo`)

The demo data has three classes, each with its own two teachers, four students, a timetable that is different every day,
attendance, a Midterm exam with marks, and fee vouchers.

| Role | Email | Password |
|---|---|---|
| Admin | admin@school.com | Admin@123 |
| Teachers, Grade 5 - A | teacher@school.com (Maths, Science, Computer Science), lina@school.com (English, History) | Teacher@123 |
| Teachers, Grade 6 - B | rima@school.com, sami@school.com | Teacher@123 |
| Teachers, Grade 7 - A | dana@school.com, walid@school.com | Teacher@123 |
| Parent (two children, in Grade 5 and Grade 6) | parent@school.com | Parent@123 |
| Students, Grade 5 - A | omar@, layla@, yusuf@, maya@school.com | Student@123 |
| Students, Grade 6 - B | noor@, adam@, hana@, ziad@school.com | Student@123 |
| Students, Grade 7 - A | rami@, tala@, jad@, dina@school.com | Student@123 |

The admin password comes from `ADMIN_PASSWORD` in `server/.env`. Change all passwords before any real use.

## Project structure

```
server/
  src/
    models/       User, Class, Teacher, Student, Subject, TimetableEntry,
                  Attendance, Exam, Result, FeeRecord
    routes/       auth, users, classes, teachers, students, subjects, timetable,
                  attendance, exams, results, fees, dashboard
    middleware/   auth.js  (JWT check + role guard)
    utils/        grading, report card data, PDF generators, helpers
  scripts/        seedAdmin.js, seedDemo.js
client/
  src/
    pages/        one page per screen (admin pages in pages/admin)
    components/   Layout (role-based sidebar), ProtectedRoute, TimetableGrid
    context/      AuthContext (login state, token)
```

## API overview

All routes except `POST /api/auth/login` need `Authorization: Bearer <token>`.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `GET /api/auth/me` |
| Admin data | `/api/users`, `/api/classes`, `/api/teachers`, `/api/students`, `/api/subjects` (CRUD) |
| Timetable | `GET /api/timetable?class=`, `GET /api/timetable/my`, `POST/PUT/DELETE /api/timetable` |
| Attendance | `GET /api/attendance`, `POST /api/attendance/mark`, `GET /api/attendance/report`, `GET /api/attendance/my` |
| Results | `/api/exams`, `GET/POST /api/results/sheet`, `GET /api/results/summary`, `GET /api/results/my`, `GET /api/results/report-card/pdf` |
| Fees | `GET /api/fees`, `POST /api/fees/generate`, `PUT/DELETE /api/fees/:id`, `GET /api/fees/my`, `POST /api/fees/:id/pay`, `GET /api/fees/:id/voucher/pdf` |
| Dashboard | `GET /api/dashboard` (data depends on role) |

## Rules and assumptions

- **Grades:** A+ 90 and above, A 80, B 70, C 60, D 50, F below 50. Rank uses the average percentage across subjects entered.
- **Attendance %:** present and late both count as attended. Percentages under 75% are highlighted.
- **Timetable:** Monday to Saturday. A slot is rejected if it overlaps another slot for the same class or the same teacher.
- **Online payment is a demo:** no real money moves and the card number is never stored (only the last 4 digits and a reference). Test card `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is declined. To take real payments, replace the checks in `POST /api/fees/:id/pay` with a payment gateway such as Stripe.
- **Fees:** one voucher per student, per fee title, per month. Regenerating skips vouchers that already exist.
- **Teachers** only see the classes they teach (a timetable slot) or are class teacher of. They can enter marks only for the
  subjects they teach in that class. A teacher with no timetable slot or class assignment sees no classes until the admin adds one.
- Deleting a student, teacher or class also removes the records that depend on it.
- Admins add teachers and students on their own pages; the Users page is for admins and parents. Everyone can change their own password.

## Troubleshooting

- **"Could not reach the server" on the login page:** the backend is not running. Start it with `npm run dev` in `server` and check for errors.
- **`querySrv ETIMEOUT` with MongoDB Atlas:** a DNS problem on your network. `server/src/db.js` already forces public DNS; if it still fails, switch your system DNS to 8.8.8.8 / 1.1.1.1 or try another network.
- **Atlas SSL error / connection refused:** allow your IP under Atlas "Network Access".
- **`Cannot find module`:** run `npm install` in `server` (and `client`) again.

---

Developed by **Iman Obeid** as Project 6: University Management System (React, Node.js + Express, MongoDB).