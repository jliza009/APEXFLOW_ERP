# ApexFlow 2.0

ApexFlow is a full-stack, multi-company ERP platform for managing customers, suppliers, inventory, purchasing, goods receipt, invoicing, reporting, and team permissions.

The application is organized as an npm workspace with a React client, an Express API, shared TypeScript types, Prisma ORM, and MySQL.

## Features

- Multi-company and multi-role authentication
- CEO, administrator, and warehouse operative role permissions
- Company and employee management
- Client and supplier directories
- Pricing catalog with VAT categories and currencies
- Inbound orders and linked purchase orders
- Goods Received Notes (GRNs)
- Real-time stock levels and inventory adjustments
- Invoice creation, status management, PDF generation, and email delivery
- Operational reports and audit logs
- Entity-level chatter and notification support
- Dockerized MySQL and phpMyAdmin services

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| State and data | React Query, Axios, React Hook Form |
| Backend | Node.js, Express 4, TypeScript |
| Database | MySQL 8, Prisma ORM |
| Security | JWT, bcrypt, Helmet, CORS, rate limiting |
| Documents and email | jsPDF, Puppeteer, Resend |
| Development | npm workspaces, Nodemon, Concurrently, Docker Compose |

## Project Structure

```text
apexflow/
├── client/                 # React/Vite web application
│   └── src/
│       ├── components/     # Layout, navigation, notifications
│       ├── context/        # Authentication and notification state
│       ├── lib/            # API client and browser utilities
│       └── pages/          # Application screens
├── server/                 # Express REST API
│   ├── prisma/
│   │   └── schema.prisma   # Database models
│   └── src/
│       ├── middleware/     # Authentication, RBAC, and errors
│       ├── routes/         # REST route modules
│       └── services/       # Audit, email, invoice, and PDF logic
├── shared/                 # Shared TypeScript types and RBAC constants
├── docker-compose.yml      # MySQL and phpMyAdmin
└── package.json            # Workspace scripts
```

## Prerequisites

- Node.js 18 or newer
- npm 9 or newer
- Docker Desktop or Docker Engine with Compose

## Quick Start

### 1. Install dependencies

Run from the repository root:

```bash
npm install
```

### 2. Start MySQL and phpMyAdmin

```bash
npm run db:up
```

This starts:

- MySQL at `localhost:3306`
- phpMyAdmin at `http://localhost:8080`

The default database credentials are defined in `docker-compose.yml` and `.env.example`.

### 3. Configure the server

Create `server/.env`:

```bash
cp .env.example server/.env
```

Then replace the example secrets with secure values. At minimum, set:

```dotenv
DATABASE_URL="mysql://apexflow_user:apexflow_pass_2024@localhost:3306/apexflow_db"
JWT_SECRET="<long-random-secret>"
JWT_REFRESH_SECRET="<different-long-random-secret>"
JWT_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"
PORT=3001
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

Generate suitable JWT secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Run the command twice and use the two separate output values for `JWT_SECRET` and `JWT_REFRESH_SECRET`.

### 4. Generate Prisma Client and apply migrations

```bash
npm run db:migrate
```

If the database is already migrated and you only need to refresh the Prisma Client:

```bash
npm run db:generate --workspace=server
```

### 5. Start development servers

```bash
npm run dev
```

Open:

- Web application: `http://localhost:5173`
- API: `http://localhost:3001`
- Health check: `http://localhost:3001/health`
- phpMyAdmin: `http://localhost:8080`

Vite proxies `/api` and `/uploads` requests to the Express server.

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | MySQL connection string for Prisma |
| `JWT_SECRET` | Yes | Signs short-lived access tokens |
| `JWT_REFRESH_SECRET` | Yes | Signs refresh tokens |
| `JWT_EXPIRES_IN` | No | Access-token lifetime; defaults to `15m` in the example |
| `JWT_REFRESH_EXPIRES_IN` | No | Refresh-token lifetime; defaults to `7d` in the example |
| `PORT` | No | API port; defaults to `3001` |
| `NODE_ENV` | No | Runtime environment |
| `CLIENT_URL` | No | Allowed CORS origin; defaults to `http://localhost:5173` |
| `UPLOAD_DIR` | No | Uploaded-file directory; relative to the server working directory |
| `MAX_FILE_SIZE_MB` | No | Maximum upload size in megabytes |
| `RESEND_API_KEY` | For email | Resend API key |
| `EMAIL_FROM` | For email | Sender name and address |
| `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_ENDPOINT` | Optional | S3-compatible storage settings |

Never commit `server/.env` or real credentials.

## Common Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the client and server together |
| `npm run build` | Build shared code, the server, and the client |
| `npm run db:up` | Start MySQL and phpMyAdmin |
| `npm run db:down` | Stop and remove the database containers |
| `npm run db:migrate` | Create and apply a development Prisma migration |
| `npm run db:generate --workspace=server` | Regenerate the Prisma Client |
| `npm run db:migrate:prod --workspace=server` | Deploy migrations in production |
| `npm run db:studio --workspace=server` | Open Prisma Studio |
| `npm run build --workspace=client` | Type-check and build the frontend |
| `npm run build --workspace=server` | Compile the backend |

## API Overview

The API is available under `/api` and includes routes for:

- Authentication and profile management
- Companies and employees
- Role-based permissions
- Clients and suppliers
- Price items
- Inbound orders
- Purchase orders
- Goods Received Notes
- Inventory
- Invoices
- Reports
- Audit logs
- Chatter messages

Protected requests use a bearer access token. Requests that operate on a selected company also include the `X-Company-Id` header.

## Database Management

Start the database tools:

```bash
npm run db:up
```

Use the following for schema work:

```bash
npm run db:migrate
npm run db:studio --workspace=server
```

Stop the containers while preserving the named MySQL volume:

```bash
npm run db:down
```

## Production Build

Build all workspaces:

```bash
npm run build
```

The frontend build is written to `client/dist`. The server build is written to `server/dist`.

Before starting the compiled server, provision MySQL, set production environment variables in `server/.env` or your deployment platform, and deploy migrations:

```bash
npm run db:migrate:prod --workspace=server
npm run start --workspace=server
```

If the frontend and API are deployed separately, configure the client for the public API origin and set `CLIENT_URL` to the deployed frontend origin.

## Security Notes

- Use unique, high-entropy JWT secrets.
- Use HTTPS in production.
- Replace Docker and database example passwords outside local development.
- Restrict CORS with the exact deployed frontend origin.
- Store uploaded files outside application source control.
- Use a persistent secret manager or deployment environment variables for credentials.
- Review role permissions before assigning employees to companies.

## Troubleshooting

### Port 3306 is already in use

Stop the existing MySQL service or change the host port in `docker-compose.yml`. Update `DATABASE_URL` to match a custom host port.

### Port 3001 or 5173 is already in use

Change `PORT` in `server/.env` or change the Vite `server.port` setting. The Vite API proxy must target the same API port.

### Prisma cannot connect to MySQL

Confirm the database container is healthy:

```bash
docker-compose ps
```

Then verify `DATABASE_URL`, database credentials, and that MySQL is listening on port `3306`.
