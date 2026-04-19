# FitnDeez

AI-powered meal tracking MVP built with Next.js App Router, Tailwind CSS, shadcn-style UI components, Prisma, PostgreSQL, NextAuth, OpenAI meal parsing, and USDA FoodData Central nutrition lookup.

## Features

- Email/password registration with bcrypt hashing
- Google OAuth through NextAuth
- Natural-language meal logging
- OpenAI structured parsing into food + quantity data
- USDA nutrition lookup with fuzzy best-match selection
- User-isolated meal history and daily macro summaries
- Mobile-first dashboard with sticky bottom navigation
- Dark/light mode and landing-page QR code for `https://fitness.thejakewilliams.com`

## Tech Stack

- Next.js App Router
- Tailwind CSS
- TypeScript
- Prisma ORM
- PostgreSQL
- NextAuth.js
- OpenAI Responses API
- USDA FoodData Central

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Copy environment variables:

```bash
cp .env.example .env.local
```

3. Update `.env.local` with real values:

- `DATABASE_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `OPENAI_API_KEY`
- `OPENAI_MODEL` optional, defaults to `gpt-5-mini`
- `USDA_API_KEY`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

4. Run the database migration:

```bash
npx prisma migrate deploy
```

For local development with a fresh database, `npx prisma migrate dev` is also fine.

5. Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Core Routes

- `/` landing page with QR code
- `/login` sign in
- `/register` account creation
- `/dashboard` daily summary
- `/meals/new` add meal
- `/history` previous meals
- `POST /api/meal` parse, enrich, and save a meal
- `GET /api/meals` fetch the current user’s meals

## Prisma Models

- `User`
- `Meal`
- `FoodEntry`
- `Account`
- `Session`
- `VerificationToken`

## Deployment Notes

### Vercel

- Set all environment variables in the Vercel project.
- Point `NEXTAUTH_URL` to `https://fitness.thejakewilliams.com`.
- Use a hosted PostgreSQL database such as Supabase or Railway.
- Run `npx prisma migrate deploy` during deployment or via a post-deploy step.

Deployment scripts included:

- `npm run vercel:link` to link the repo to a Vercel project
- `npm run vercel:pull` to pull Vercel environment settings locally
- `npm run vercel:env:sync -- .env production development` to sync required runtime env vars
- `npm run deploy:preview` to deploy a preview with a Vercel-hosted Linux build
- `npm run deploy:prod` to deploy production with a Vercel-hosted Linux build
- `npm run deploy:preview:prebuilt` for local prebuilt preview deploys
- `npm run deploy:prod:prebuilt` for local prebuilt production deploys

### Auth

- Credentials auth uses the registration API route plus NextAuth credentials provider.
- Google OAuth is enabled only when both Google client env vars are present.

## AI + Nutrition Flow

1. User submits plain-text meal input.
2. OpenAI parses structured items with quantities and estimated grams.
3. Each parsed food is searched against USDA FoodData Central.
4. The best fuzzy match is selected and scaled by grams.
5. The meal and food entries are saved to PostgreSQL through Prisma.

## Verification

Local checks completed:

- `npm run typecheck`
- `npm run build`
- `npx prisma validate`

`prisma validate` and `next build` were run with a temporary local `DATABASE_URL`/auth env shim purely to verify schema and compilation.

## Assumptions

- The spec mentioned Gemini once, but the detailed API flow and required environment variables named OpenAI. This MVP uses OpenAI for the parser to stay consistent with the provided env contract.
- USDA is treated as the primary nutrition source. If a food cannot be matched, the meal still saves with zeroed nutrition for that entry instead of blocking the user.
