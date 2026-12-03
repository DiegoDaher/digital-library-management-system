# Digital Library Management System

**Practice II – Development for Smart Devices** · Universidad Tecnológica de Durango · 10°A BIS
Instructor: Eng. Luis Ángel Martínez Vargas · December 2026

A mobile-first library application built with **Flutter** (client), **AdonisJS 6 + TypeScript** (REST API), **MySQL** (persistence) and the public **Open Library API** (book metadata and covers).

---

## Table of contents

1. [General description](#general-description)
2. [Project objectives](#project-objectives)
3. [Team members and contributions](#team-members-and-contributions)
4. [Technologies used](#technologies-used)
5. [Software architecture and project structure](#software-architecture-and-project-structure)
6. [Main functionalities](#main-functionalities)
7. [Installation and configuration](#installation-and-configuration)
8. [Database configuration](#database-configuration)
9. [REST API endpoints](#rest-api-endpoints)
10. [Running the backend and the frontend](#running-the-backend-and-the-frontend)
11. [Testing](#testing)
12. [Screenshots](#screenshots)
13. [Known limitations](#known-limitations)
14. [Conclusions](#conclusions)
15. [References](#references)

---

## General description

A university needs an application where **students** browse books, request loans, and review their borrowing history, while **administrators** register books, import titles from Open Library, manage users, authorize loans, register returns and review general statistics.

The Flutter app never talks to the database or to Open Library directly: every request goes through the AdonisJS REST API, which authenticates the user with an opaque **Bearer access token**, validates input with **VineJS**, applies role checks, runs business rules inside **database transactions** and stores the data in **MySQL**.

## Project objectives

**General objective:** build a functional, well-structured and secure library management system that integrates a Flutter client, an AdonisJS 6 REST API, a MySQL database and an external public API.

**Specific objectives:**

1. Apply a layered architecture (routes → middleware → controller/validation → services → queries/models → database) with clear separation of concerns.
2. Implement token-based authentication and role-based access control (student / admin).
3. Model the domain (users, books, loans) with migrations, foreign keys, indexes and a seeder.
4. Consume the Open Library Search API with timeouts, caching, rate limiting and controlled error handling.
5. Enforce inventory rules (no more approved loans than copies, no duplicate active requests) safely under concurrency.
6. Document installation, configuration, endpoints and evidence so that any team member can reproduce the system.

## Team members and contributions

| Team member | Responsibilities | Main files |
|---|---|---|
| **Diego Daher Díaz Contreras** | Project coordination and repository setup; AdonisJS 6 scaffold; routes, controller, validators and models; CORS and environment configuration; Docker Compose for MySQL; `.gitignore`, `.env.example`; README. | `backend/start/routes.ts`, `backend/app/controllers/`, `backend/app/validators/`, `backend/app/models/`, `backend/config/`, `docker-compose.yml`, `README.md` |
| **Michelle Córdova Torres** | Database design: library migration (role column, `books`, `loans`, foreign keys, indexes) and demo seeder; database documentation. | `backend/database/migrations/1796340600000_create_library_tables.ts`, `backend/database/seeders/demo_seeder.ts` |
| **Manuel Alejandro Hernández Rubio** | Business and integration services: Open Library service (cache, rate limit, timeout), loan service (transactions and row locks), reusable queries; automated unit test and smoke test; screenshots. | `backend/app/services/`, `backend/app/queries/`, `backend/tests/unit/`, `backend/scripts/smoke_test.mjs`, `docs/screenshots/` |
| **Adriana Colín Múñoz** | Flutter frontend: HTTP API client, application entry point and theme, library page (login/register, catalog, Open Library search, loans, requests, users, dashboard); Flutter tests. | `frontend/lib/core/api.dart`, `frontend/lib/main.dart`, `frontend/lib/features/library_page.dart`, `frontend/test/api_test.dart` |

> Contributions are evidenced by each member's commits in the Git history.

## Technologies used

| Layer | Technology |
|---|---|
| Mobile / web client | Flutter 3.50, Dart 3.14, `http` package, Material 3 |
| REST API | AdonisJS 6 (`@adonisjs/core` 6.x), TypeScript, Node.js 22 |
| Authentication | `@adonisjs/auth` access-token guard (opaque Bearer tokens, hashed in DB) |
| Validation | VineJS |
| ORM / query builder | Lucid (Knex) with `mysql2` driver |
| Database | MySQL 8.4 (Docker Compose) |
| External API | Open Library Search API + Covers API |
| Testing | Japa (backend), `flutter_test` (frontend), Node smoke test |
| Tooling | Git, GitHub, Docker Desktop, VS Code |

## Software architecture and project structure

```mermaid
flowchart TD
  A[Flutter app] -->|HTTP/JSON + Bearer token| B[REST API routes /api]
  B --> C[Auth middleware]
  C --> D[Controller + Vine validators + role check]
  D --> E[Services: LoanService, OpenLibraryService]
  E --> F[Queries and Lucid models]
  F --> G[(MySQL)]
  E -->|search.json / covers| H[Open Library API]
```

**Request flow – a student requests a loan**

1. Flutter `Api.call('POST', '/loans', {bookId})` sends JSON with `Authorization: Bearer <token>`.
2. `start/routes.ts` maps the route; `middleware.auth()` verifies the token (401 otherwise).
3. `LibraryController.requestLoan` rejects administrators (403) and validates the body with `loanValidator` (422 on invalid data).
4. `LoanService.request` opens a transaction, locks the book row (`SELECT … FOR UPDATE`), rejects duplicates (409) and inserts a `pending` loan.
5. MySQL commits; the API returns `201 {id, status: "pending"}` and Flutter refreshes the History tab.

**Entity–relationship model**

```mermaid
erDiagram
  USERS ||--o{ LOANS : requests
  BOOKS ||--o{ LOANS : has
  USERS ||--o{ AUTH_ACCESS_TOKENS : owns
  USERS {
    int id PK
    string full_name
    string email UK
    string password
    string role
  }
  BOOKS {
    int id PK
    string title
    string author
    string external_key UK
    string cover_url
    int copies
  }
  LOANS {
    int id PK
    int user_id FK
    int book_id FK
    enum status
    timestamp due_at
    timestamp returned_at
  }
```

**Directory structure**

```
digital-library-management-system/
├── backend/                         # AdonisJS 6 REST API (TypeScript)
│   ├── app/
│   │   ├── controllers/library_controller.ts   # HTTP layer, role checks, responses
│   │   ├── middleware/                         # auth, JSON response, container bindings
│   │   ├── models/{user,book,loan}.ts          # Lucid models
│   │   ├── queries/library_queries.ts          # reusable read queries
│   │   ├── services/
│   │   │   ├── loan_service.ts                 # loan rules inside transactions
│   │   │   └── open_library_service.ts         # external API client (cache, rate limit)
│   │   └── validators/library.ts               # VineJS schemas
│   ├── config/{cors,database,auth,...}.ts
│   ├── database/
│   │   ├── migrations/                         # users, access tokens, library tables
│   │   └── seeders/demo_seeder.ts              # local demo data
│   ├── scripts/smoke_test.mjs                  # end-to-end API scenarios
│   ├── start/{routes,kernel,env}.ts
│   ├── tests/unit/open_library.spec.ts
│   └── .env.example
├── frontend/                        # Flutter client
│   ├── lib/
│   │   ├── core/api.dart                       # HTTP client + token
│   │   ├── features/library_page.dart          # screens and actions
│   │   └── main.dart                           # app entry point and theme
│   ├── test/api_test.dart
│   └── android/ ios/ web/ windows/ ...         # platform runners
├── docs/screenshots/                # evidence of the working application
├── docker-compose.yml               # MySQL 8.4 service
├── .env.example                     # Docker Compose variables (no secrets)
└── README.md
```

## Main functionalities

| Module | Functionality | Actor |
|---|---|---|
| Authentication | Register student account, login, logout (token revoked server-side) | Everyone |
| Users | View own profile; list all users | Student / Admin |
| Books | Browse catalog with covers, view a book, create and edit books | Everyone / Admin |
| Open Library | Search external catalog (`title`, authors, cover); import a work as a local book | Everyone / Admin |
| Loans | Request a loan; duplicate active requests are rejected | Student |
| Authorization | Approve or reject pending requests; approval checks available copies | Admin |
| Returns | Register the return of an approved loan, freeing capacity | Admin |
| History | Review own transactions with status and dates | Student |
| Dashboard | Totals of books, users and loans by status | Admin |

## Installation and configuration

**Prerequisites:** Git, Node.js 20+ (tested with 22.13), Flutter 3.x (tested with 3.50 / Dart 3.14), Docker Desktop, Chrome (for Flutter Web) or an Android emulator.

```bash
git clone https://github.com/DiegoDaher/digital-library-management-system.git
cd digital-library-management-system

# 1. Environment files (choose your own local passwords)
cp .env.example .env                    # Docker Compose variables
cp backend/.env.example backend/.env    # API variables
# Use the SAME DB_PASSWORD in both files.

# 2. Backend dependencies and application key
cd backend
npm install
node ace generate:key                   # writes APP_KEY into backend/.env
cd ..

# 3. Frontend dependencies
cd frontend
flutter pub get
cd ..
```

**Backend environment variables (`backend/.env`)**

| Variable | Example | Purpose |
|---|---|---|
| `PORT`, `HOST` | `3333`, `localhost` | API address |
| `APP_KEY` | generated | Encryption/signing key – never commit it |
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `3307` | MySQL from Docker Compose |
| `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | `library_app`, *your password*, `digital_library` | Dedicated database account |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | `true` (local only) | Lets `mysql2` use `caching_sha2_password` without TLS against the local container. Use TLS and `false` in production. |
| `CORS_ORIGINS` | `http://localhost:8080` | Browser origins allowed to call the API (Flutter Web) |

## Database configuration

The database runs in Docker. `docker-compose.yml` creates the `digital_library` schema (utf8mb4) and a dedicated `library_app` account that only has privileges on that schema. Host port **3307** is used to avoid conflicts with a local MySQL/XAMPP on 3306.

```bash
docker compose up -d                     # start MySQL 8.4
docker compose ps                        # wait until STATUS is "healthy"

cd backend
node ace migration:run                   # users, auth_access_tokens, books, loans, role column
node ace db:seed                         # demo admin, demo student, one sample book
```

Tables:

| Table | Key columns | Notes |
|---|---|---|
| `users` | `id` PK, `email` UNIQUE, `password` (scrypt hash), `role` (`student` default / `admin`) | `role` added by the library migration |
| `auth_access_tokens` | `id` PK, `tokenable_id` FK → users | Only token hashes are stored |
| `books` | `id` PK, `external_key` UNIQUE, `copies` UNSIGNED | Interchangeable copies tracked by quantity |
| `loans` | `id` PK, `user_id` FK → users, `book_id` FK → books, `status` ENUM(`pending`,`approved`,`rejected`,`returned`) | Indexes on (`book_id`,`status`) and (`user_id`,`status`); `due_at` = approval + 14 days |

Demo accounts created by the seeder (local development only): `admin@library.test` / `DemoAdmin123!` and `student@library.test` / `DemoStudent123!`. The seeder refuses to run when `NODE_ENV=production`.

To reset the local database: `node ace migration:fresh --seed`.

## REST API endpoints

Base URL: `http://localhost:3333/api`. All routes except register/login require `Authorization: Bearer <token>`.

| # | Method | Path | Functionality | Role |
|---|---|---|---|---|
| 1 | POST | `/auth/register` | Create a student account (Vine-validated) | Public |
| 2 | POST | `/auth/login` | Verify credentials, return access token | Public |
| 3 | POST | `/auth/logout` | Delete the current token | Authenticated |
| 4 | GET | `/users/me` | Current user profile and role | Authenticated |
| 5 | GET | `/users` | List users | Admin |
| 6 | GET | `/books` | List catalog (ordered by title) | Authenticated |
| 7 | GET | `/books/:id` | Book detail | Authenticated |
| 8 | POST | `/books` | Register a book | Admin |
| 9 | PATCH | `/books/:id` | Edit a book (copies cannot go below active loans) | Admin |
| 10 | GET | `/external-books/search?q=` | Search Open Library (normalized results) | Authenticated |
| 11 | POST | `/books/import` | Import an Open Library work `{key, copies}` | Admin |
| 12 | POST | `/loans` | Request a loan `{bookId}` | Student |
| 13 | GET | `/loans/me` | Own loan history | Authenticated |
| 14 | GET | `/loans` | All loans | Admin |
| 15 | PATCH | `/loans/:id/approve` | Approve (checks available copies) | Admin |
| 16 | PATCH | `/loans/:id/reject` | Reject a pending request | Admin |
| 17 | POST | `/loans/:id/return` | Register a return | Admin |
| 18 | GET | `/dashboard` | Totals of books, users and loans by status | Admin |

Status codes used: `200/201/204` success · `401` missing/invalid token · `403` wrong role · `404` not found · `409` business conflict (duplicate request, no copies, invalid transition, already imported) · `422` validation errors · `503` Open Library unavailable.

Example:

```bash
curl -X POST http://localhost:3333/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@library.test","password":"DemoStudent123!"}'
# {"token":"oat_..."}

curl http://localhost:3333/api/external-books/search?q=the%20hobbit \
  -H "Authorization: Bearer oat_..."
# [{"key":"/works/OL...W","title":"The Hobbit","author":"J.R.R. Tolkien","coverUrl":"https://covers.openlibrary.org/b/id/...-M.jpg"}, ...]
```

## Running the backend and the frontend

**Backend (terminal 1)**

```bash
docker compose up -d
cd backend
node ace serve --hmr          # http://localhost:3333
node ace list:routes          # shows the 18 routes
```

**Frontend (terminal 2)**

```bash
cd frontend
flutter run -d chrome --web-port=8080
# Android emulator:
flutter run --dart-define=API_URL=http://10.0.2.2:3333/api
# If the API runs on another port:
flutter run -d chrome --web-port=8080 --dart-define=API_URL=http://localhost:3334/api
```

The web port must match `CORS_ORIGINS`. Cleartext HTTP is enabled only in the Android **debug** manifest; release builds must use HTTPS.

## Testing

| Command | What it checks | Result (Dec 3, 2026) |
|---|---|---|
| `cd backend && node ace test` | Open Library response mapping with a mocked `fetch` | 1 passed |
| `cd backend && node scripts/smoke_test.mjs` | 19 end-to-end API scenarios against a running API with demo seed | 19 / 19 PASS |
| `cd frontend && flutter test` | API client defaults (base URL, unauthenticated start) | 2 passed |
| `cd frontend && flutter analyze` | Static analysis | 0 errors / 0 warnings (2 infos: `material.dart` deprecation notice in Flutter 3.47+) |

Smoke-test scenarios: admin login · profile · 401 without token · student cannot create books (403) · student cannot list all loans (403) · invalid registration (422) · Open Library search (200 or controlled 503) · admin creates book · student requests loan · duplicate request (409) · second student registration · approval · approval beyond copies (409) · return · approval after return frees capacity · history · dashboard · logout · revoked token (401).

> The smoke test creates sample records. Run `node ace migration:fresh --seed` afterwards for a clean database.

## Screenshots

| Login | Open Library search (admin) |
|---|---|
| ![Login](docs/screenshots/01-login.jpg) | ![Open Library search](docs/screenshots/02-open-library-search.jpg) |
| **Catalog with imported covers (admin)** | **Add book dialog (admin)** |
| ![Admin catalog](docs/screenshots/03-admin-catalog.jpg) | ![Add book](docs/screenshots/04-add-book-dialog.jpg) |
| **Student catalog – request loan** | **Student history** |
| ![Student catalog](docs/screenshots/05-student-catalog.jpg) | ![Student history](docs/screenshots/06-student-history.jpg) |
| **Pending requests (admin)** | **Approved and returned loans** |
| ![Pending requests](docs/screenshots/07-admin-pending-requests.jpg) | ![Approved and returned](docs/screenshots/08-approved-and-returned.jpg) |
| **Users (admin)** | **Dashboard (admin)** |
| ![Users](docs/screenshots/09-users.jpg) | ![Dashboard](docs/screenshots/10-dashboard.jpg) |

## Known limitations

- The access token is kept in memory: closing the app signs the user out (secure persistent storage is a future improvement).
- A single controller handles every module; services are separated, but per-module controllers and policies would scale better.
- Copies are counted by quantity, not tracked individually (no barcodes); manually created and imported books with the same title are not merged (duplicates are detected only by Open Library key).
- The dashboard shows raw totals without charts; there is no pagination (lists are limited to 200 rows) and no user editing.
- Automated tests are introductory; integration tests against a dedicated test database are pending.

## Conclusions

- Separating the system into a Flutter client, a REST API and a database made each part testable on its own: the API was verified with 19 HTTP scenarios before the user interface existed, and the UI only had to consume stable endpoints.
- Putting business rules in services with transactions and row locks (`FOR UPDATE`) is what guarantees that two administrators cannot approve more loans than available copies; placing that logic in the controller or in the app would not be safe.
- Integrating an external API requires defensive design: timeouts, caching, rate limiting, input validation and a controlled `503` keep Open Library failures from breaking the local system.
- Keeping secrets out of Git (`.env.example`, dedicated database account, generated `APP_KEY`) and using Docker Compose made the environment reproducible for every team member.
- The main next steps are secure token storage, per-module controllers and policies, pagination, a graphical dashboard and integration tests.

## References

- AdonisJS. (n.d.). *AdonisJS documentation*. https://docs.adonisjs.com/
- Dart. (n.d.). *Effective Dart: Style*. https://dart.dev/effective-dart/style
- Flutter. (n.d.). *Flutter documentation*. https://docs.flutter.dev/
- Internet Archive. (n.d.). *Open Library Search API*. https://openlibrary.org/dev/docs/api/search
- Oracle. (n.d.). *MySQL 8.4 reference manual*. https://dev.mysql.com/doc/refman/8.4/en/
- Universidad Tecnológica de Durango. (2026). *Practice II · Digital Library Management System*. SMART Device Study Guide. https://smart-device-study-guide.vercel.app/partial-3/practice-ii/
