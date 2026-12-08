# Lakki Market Backend

Production-ready Node.js, TypeScript, Express, Prisma, PostgreSQL, and Firebase Auth backend for **Lakki Market**.

## Phase 1 Setup
1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and Firebase Admin SDK credentials (`FIREBASE_PROJECT_ID=lakki-market`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client:
   ```bash
   npm run prisma:generate
   ```
4. Start development server:
   ```bash
   npm run dev
   ```
5. Verify health endpoint:
   `GET http://localhost:4000/api/v1/health`
