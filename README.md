# Trackfolio — Career Management Platform

**Your career journey, all in one place.**

Trackfolio is a full-stack career management application built to help students and job seekers organise job applications, monitor interview progress, manage resume versions, and keep track of important career deadlines.

## Live application

- **Frontend:** https://trackfolio-career-os-21f0.vercel.app/
- **Backend health check:** https://careeros-backend-shantipriya.onrender.com/api/health

> The backend is hosted on Render's free service tier and may take a short time to wake up after inactivity.

## Key features

- **Account management:** User registration, client- and server-side validation, login, and logout.
- **Email verification:** Time-limited, single-use email OTPs with attempt limits.
- **Password recovery:** Email OTP-based password reset with expiry and attempt limits.
- **Personalised dashboard:** Account-specific overview of career activity.
- **Application tracking:** Create, update, delete, search, and filter job applications.
- **Interview management:** Track interview rounds, schedules, formats, status, and meeting links.
- **Calendar and reminders:** Organise application deadlines and interview reminders.
- **Resume management:** Upload, organise, download, and delete resume versions using cloud object storage.
- **Analytics:** View application and interview progress.
- **Protected APIs:** JWT authentication and user-specific access controls.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL (Neon) |
| ORM and migrations | Prisma ORM |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Email delivery | Brevo transactional email API; SMTP fallback for supported environments |
| Resume storage | S3-compatible object storage (Neon Object Storage) |
| Hosting | Vercel (frontend), Render (backend) |
| Version control | Git and GitHub |

## Architecture

The React frontend is deployed on Vercel and communicates with the Express REST API over HTTPS. The backend uses Prisma to access PostgreSQL, sends verification and password-reset emails through Brevo, and stores resume files in S3-compatible object storage.

```text
                    User / Browser
                           |
                    HTTPS requests
                           |
                 React + Vite frontend
                       (Vercel)
                           |
                     REST API / JWT
                           |
                 Node.js + Express API
                       (Render)
                    /      |       \
                   /       |        \
            PostgreSQL  Email API  Object Storage
              (Neon)    (Brevo)    (Neon S3)
```

## Repository structure

```text
Trackfolio/
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       └── main.jsx
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   ├── emailService.js
│   ├── prisma7.config.ts
│   ├── server.js
│   └── package.json
├── .gitignore
└── README.md
```

## Run locally

### Prerequisites

- Node.js and npm
- A PostgreSQL database
- Git
- Email provider credentials (Brevo API or SMTP) for OTP workflows
- S3-compatible storage credentials for resume upload and download features

### 1. Clone the repository

```bash
git clone https://github.com/shantipriya-2005/Trackfolio.git
cd Trackfolio
```

### 2. Configure and start the backend

```bash
cd server
npm install
```

Create `.env` inside the `server` directory. Add the values for your own services; never commit this file.

```env
DATABASE_URL="your_postgresql_connection_string"
JWT_SECRET="your_long_random_secret"
PORT=5000

# Email delivery — Brevo (recommended for deployed environments)
BREVO_API_KEY="your_brevo_api_key"
BREVO_SENDER_EMAIL="verified_sender@example.com"
BREVO_SENDER_NAME="Trackfolio"

# Alternatively, configure SMTP when the hosting provider permits it
SMTP_HOST="your_smtp_host"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="your_smtp_username"
SMTP_PASS="your_smtp_password"

# S3-compatible resume storage
AWS_REGION="your_storage_region"
AWS_ENDPOINT_URL_S3="your_s3_endpoint"
AWS_ACCESS_KEY_ID="your_access_key"
AWS_SECRET_ACCESS_KEY="your_secret_key"
```

Apply the committed database migrations and generate the Prisma Client:

```bash
npx prisma migrate deploy
npx prisma generate
```

Start the backend:

```bash
npm start
```

The local backend uses port `5000` by default (or the port specified by `PORT`).

### 3. Configure and start the frontend

Open a second terminal:

```bash
cd client
npm install
```

Create `.env.local` inside `client`:

```env
VITE_API_URL=http://localhost:5000
```

Start the Vite development server:

```bash
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

### 4. Build the frontend

From the `client` directory:

```bash
npm run build
```

## Security notes

- Passwords are stored as bcrypt hashes, not plaintext.
- JWT authentication protects private API routes.
- User-owned records are accessed through authenticated user identity.
- Email verification and password-reset OTPs are time-limited, have attempt limits, and are invalidated after successful use.
- Environment files, generated Prisma Client files, dependencies, build output, and uploaded local files are excluded from version control.
- Resume operations use cloud object storage and authenticated ownership checks.

## Scalability considerations

For higher traffic, the application can be extended with multiple stateless backend instances behind a cloud load balancer, horizontal auto-scaling, PostgreSQL connection pooling and read replicas, Redis caching and rate limiting, background workers for email delivery, CDN delivery of frontend assets, and centralised monitoring. These changes should be validated with load testing before setting a production capacity target.

## Author

**Shantipriya Shastry**  
B.Tech — Computer Science and Engineering (AI & ML)  
KIIT University, Bhubaneswar

GitHub: [@shantipriya-2005](https://github.com/shantipriya-2005)

---

*Trackfolio is an independent full-stack development project.*
