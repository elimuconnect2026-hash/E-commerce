# HASSAN AMANA VIJORA

Online shop for clothing, accessories, phones and computers. Starts in Zanzibar (TZS); markets, currencies and locations are database settings.

| Folder | What it is |
|---|---|
| `apps/mobile` | Customer app for Android and iOS (Expo, React Native, TypeScript, Expo Router). Includes a delivery rider screen |
| `apps/admin` | Web admin dashboard (React, Vite) |
| `supabase` | Database migrations, security rules, server functions, tests |
| `docs` | Installation, builds and deployment, admin guide, testing report, checklist |

**Status: working build, not yet production-ready.** See `docs/CHECKLIST.md` for what is missing and `docs/TESTING_REPORT.md` for what was and was not tested.

Start with `docs/INSTALL.md`.

## How it is secured
- Every table has Row Level Security. Customers reach only their own data.
- Prices, discounts, delivery fees and stock are calculated and checked in the database. The app cannot set them.
- Orders, payments, stock and roles change only through server functions that check permissions.
- Apps ship only the public anon key. Never put the service-role key in `apps/`.
- A payment is marked paid only when authorised staff (or the assigned rider, for cash) confirm it.
