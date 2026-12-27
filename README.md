This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Finale dashboard

| Page | For |
| --- | --- |
| `/login` | Finalists (team username + password) and crew (email) |
| `/dashboard` | Live pass, itinerary, gate scan, campus map, alerts, doubts, stay, project |
| `/crew` | Volunteers scan passes and answer doubts; organisers also run teams, notices, itinerary and set-up |

Setting it up:

1. Fill in `.env` from `.env.example`, then run `npx prisma db push`.
2. Make the first organiser: `node --env-file=.env scripts/make-admin.mjs you@example.com "Your Name"`.
3. Sign in at `/login`, open **Teams** in the crew desk and import the Unstop CSV. It makes every username, password and pass.
4. In **Teams**, make the **Test team** and sign in with it on another phone to try everything. It is never counted or printed; remove it when you are done.
5. Fill in **Set-up** (times, hall, Wi-Fi, contacts) and **Itinerary**, print the gate posters, and send each team its login.
