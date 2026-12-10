# TaskFlow — CodeAlpha Project Management Tool (Task 3)

Professional full-stack project management app (Trello-style Kanban) by **Muhammad Hussain Ali** (Student ID: CA/DF1/433418) for the CodeAlpha Full Stack Development Internship.

## Features
- Separate page for everything (11 pages, below)
- Proper authentication: register, login, forgot password (reset link by email), reset password
- Passwords hashed with **bcrypt**, login returns a **JWT**; protected pages and APIs require it
- Projects, Kanban board (To Do / In Progress / Done), tasks with priority, assignment, search + status filter, task comments
- Dashboard with live stats (projects, tasks by status)
- Database handles everything when `MONGO_URI` is set: users, projects, tasks, comments, reset tokens (Mongoose, auto-seed if empty)
- Professional UI: shared design system (`public/css/style.css`) + Tailwind, sticky glass navbar, cards, toasts, loading/validation states, show/hide password, responsive

## Pages
| Page | Purpose | Access |
|---|---|---|
| `index.html` | Dashboard + stats + recent tasks | Protected |
| `projects.html` | All projects + create project | Protected |
| `project.html?id=` | One project + its board | Protected |
| `board.html` | Kanban board with project filter | Protected |
| `tasks.html` | All tasks, search + status filter | Protected |
| `create-task.html` | Create a task | Protected |
| `about.html` | About / help | Public |
| `login.html` | Login (Forgot Password + Sign Up buttons) | Standalone, no top bar |
| `register.html` | Register (Login button if you already have an account) | Standalone, no top bar |
| `forgot-password.html` | Request reset link to registered email | Standalone, no top bar |
| `reset-password.html?token=` | Set new password from email link | Standalone, no top bar |

## Auth guards
- Logged-out users opening a protected page are redirected to `login.html?next=<page>` and returned there after login.
- Logged-in users visiting login/register are redirected to the dashboard.
- Navbar shows **Login + Sign Up** only when logged out, and **Hi, \<name\> + Logout** only when logged in. Logout clears the token and returns to login.
- Auth pages have **no header, footer, or navbar** — only the centered auth card.
- Backend: creating projects/tasks, moving task status, and commenting return **401** without a valid JWT.

## Tech stack
HTML, Tailwind CSS, JavaScript (frontend) · Express.js (backend) · MongoDB + Mongoose (database) · JWT + bcrypt (auth) · Nodemailer (reset emails)

## Run it
```bat
cd CodeAlpha_Project_Management_Tool
npm install
npm run dev
```
Open http://localhost:5002 — demo login: `demo@codealpha.test` / `demo123`

Without a database it still runs in clearly-logged in-memory demo mode (2 seed projects, 8 seed tasks), so the demo/video always works.

## Connect MongoDB Atlas (database setup)
1. Go to cloud.mongodb.com and create/login to a free cluster.
2. **Database Access**: create a database user (username + password; save the password, never share it).
3. **Network Access**: Add IP Address → Allow Access From Anywhere (`0.0.0.0/0`) → Confirm.
4. **Database → Connect → Drivers**: copy the connection string.
5. In this project folder, copy `.env.example` to `.env` and set:
   ```
   MONGO_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/codealpha_project_management?retryWrites=true&w=majority
   ```
   Replace `<username>`/`<password>` with your database user. The database name is **`codealpha_project_management`**.
6. Restart (`npm run dev`). Terminal should log `MongoDB connected - database: codealpha_project_management`, and the database/collections (`users`, `projects`, `tasks`) appear in Atlas/Compass automatically.

`.env` is in `.gitignore` — never commit it or share your password.

## Forgot-password email
Real reset emails need SMTP values in `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`). For Gmail, use an **App Password**, not your normal password. Without SMTP, demo mode shows the reset link on the forgot-password page and in the server terminal so the full flow can be tested. Reset tokens are stored only as a SHA-256 hash, expire after 1 hour, and work once.

## API
- `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/forgot-password` · `POST /api/auth/reset-password`
- `GET /api/projects` · `POST /api/projects` (auth) · `GET /api/projects/:id`
- `GET /api/tasks?projectId=&status=&search=` · `POST /api/tasks` (auth) · `GET /api/tasks/:id`
- `PUT /api/tasks/:id/status` (auth) · `POST /api/tasks/:id/comments` (auth)
- `GET /api/stats` · `GET /api/health`

## Architecture
Browser → Frontend pages (`public/`) → Express API (`server.js`) → MongoDB (Mongoose models in `models/`). The frontend never talks to MongoDB directly.
