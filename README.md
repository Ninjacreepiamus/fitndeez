# FitnDeez

AI-powered meal tracking MVP built with Next.js App Router, Tailwind CSS, shadcn-style UI components, Prisma, PostgreSQL, NextAuth, and GPT-5.4 meal nutrition estimation.

## Features

- Email/password registration with bcrypt hashing
- Google OAuth through NextAuth
- Natural-language meal logging
- GPT-5.4 structured meal parsing and itemized nutrition estimation
- Deterministic sanity checks and retry guardrails for implausible estimates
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
- `OPENAI_NUTRITION_MODEL` optional, defaults to `gpt-5.4`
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
2. GPT-5.4 returns structured food items, estimated grams, item-level macros, ranges, assumptions, and confidence.
3. Deterministic sanity checks catch impossible portions, macro mismatches, and extreme meal totals.
4. If checks fail, the app retries the GPT-5.4 estimate with the sanity flags as correction guidance.
5. The meal and food entries are saved to PostgreSQL through Prisma.

## Verification

Local checks completed:

- `npm run typecheck`
- `npm run build`
- `npx prisma validate`

`prisma validate` and `next build` were run with a temporary local `DATABASE_URL`/auth env shim purely to verify schema and compilation.

## Assumptions

- The spec mentioned Gemini once, but the detailed API flow and required environment variables named OpenAI. This MVP uses GPT-5.4 through the OpenAI Responses API for parsing and nutrition estimation.
- Nutrition estimates are model-generated and should be treated as practical logging estimates, with confidence/range metadata shown when uncertainty is meaningful.
