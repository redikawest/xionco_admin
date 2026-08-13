## Requirements

- **Option A:** Docker + Docker Compose (recommended)
- **Option B:** Node.js >= 18, MySQL >= 8

---

## Run with Docker (recommended)

```bash
cp .env.example .env
docker compose up -d --build
```

Auto-creates the database, runs seed data, and starts the app.

Open: <http://localhost:3000>

Stop: `docker compose down` (add `-v` to also delete data)

## Run locally

```bash
npm install
cp .env.example .env      # edit DB credentials
mysql -u root -p < sql/schema.sql
npm run seed
npm start                 # or: npm run dev
```

Open: <http://localhost:3000>

---

## Login

| Username | Password  |
| -------- | --------- |
| `admin`  | `admin123` |

## Features

- Login / logout
- Dashboard with purchase statistics
- Product & stock list (10 seeded products)
- Add / edit purchases (auto invoice number)
- Cancel purchases (reason required, who & when recorded)
- Status: `pending`, `paid`, `completed`, `cancelled`
- Stock auto-updates on `paid`/`completed` and reverts on cancel
