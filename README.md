# CampusFind — Stage 1

Starter foundation for a campus lost-and-found application.

## Requirements

- Node.js LTS and npm
- VS Code (recommended)
- A new Supabase project

## 1. Create the Supabase project

1. Visit https://supabase.com/dashboard and sign in.
2. Select **New project**.
3. Choose or create an organization.
4. Set the project name to `CampusFind`.
5. Create a strong database password and store it safely.
6. Choose a region close to your users (for a Nigeria-focused campus app, choose the closest available region with acceptable latency).
7. Wait for provisioning to finish.

No tables are required in Stage 1; the schema is created in Stage 2.

## 2. Get the backend credentials

In the Supabase dashboard, open **Project Settings API** (the exact labels may change).
Copy:

- Project URL
- `service_role` secret key

Keep the service-role key private. Never place it in `public/`, frontend JavaScript, screenshots, GitHub, or a public repository. It bypasses Row Level Security and must only be used by trusted server code. We will use a separate publishable/anon key in browser code only if a later feature requires it.

## 3. Install dependencies

Open this folder in VS Code. In its terminal run:

```bash
npm install
```

Copy `.env.example` to `.env` in the project root and fill in your real values:

```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5500
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
```

Do not include quotation marks unless your value itself requires them.

## 4. Start the backend

```bash
npm run dev
```

Expected terminal message:
`CampusFind API running at http://localhost:5000`

Test these URLs:

- http://localhost:5000/
- http://localhost:5000/api/health

The health endpoint should return JSON with `success: true`.

## 5. Start the frontend

Install the **Live Server** extension in VS Code if needed. Right-click `public/index.html` and choose **Open with Live Server**. Configure Live Server to use port `5500`, matching `CLIENT_ORIGIN`.

The homepage should open in your browser. Open the browser developer console; when the backend is running, it should log `CampusFind API is healthy`.

## 6. Project structure

```text
campusfind/
├── public/
│   ├── css/styles.css
│   ├── js/app.js
│   ├── index.html
│   └── README.md
├── server/
│   ├── config/supabase.js
│   ├── middleware/
│   │   ├── errorHandler.js
│   │   └── rateLimiter.js
│   ├── routes/health.routes.js
│   └── server.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## 7. Common problems

- `Missing SUPABASE_URL...`: ensure `.env` exists in the project root and contains the actual values.
- `EADDRINUSE`: another process is using port 5000; stop it or change `PORT`.
- CORS error: ensure Live Server is using port 5500 and `CLIENT_ORIGIN` matches the exact frontend origin.
- `npm is not recognized`: install Node.js LTS, restart the terminal and verify `node -v` and `npm -v`.

## Stage 1 completion checklist

- [ ] Supabase project created
- [ ] Credentials added to `.env`
- [ ] Dependencies installed
- [ ] Express server starts
- [ ] `/api/health` returns success
- [ ] Homepage opens in browser
- [ ] Browser console confirms API connection

Do not send your service-role key or database password in chat. If you need help debugging, share the error message with secrets removed.

## Categories API

Run `database/categories.sql` in the Supabase SQL editor first (creates the table, the 8 starter categories and two helpful indexes).

| Method | Endpoint              | Access | Purpose                                                         |
| ------ | --------------------- | ------ | --------------------------------------------------------------- |
| GET    | `/api/categories`     | Public | List all categories (used by the report form and Browse filter) |
| GET    | `/api/categories/:id` | Public | Get one category                                                |
| POST   | `/api/categories`     | Admin  | Create a category (`name`, optional `description`)              |
| PUT    | `/api/categories/:id` | Admin  | Rename / edit a category                                        |
| DELETE | `/api/categories/:id` | Admin  | Delete a category (blocked while items still use it)            |

## Latest items (home page)

`GET /api/items/latest` requires a signed-in user and returns at most 4 approved items. The home page uses it; everything beyond that lives on the Browse items page (`GET /api/items`, paginated, supports `category_id`).

## How it works images

Add your three images to `public/images/how-it-works/` (see the README.txt in that folder for names and sizes).
