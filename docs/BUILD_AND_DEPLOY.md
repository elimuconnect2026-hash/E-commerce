# Builds and deployment

## Before the first build
```
cd apps/mobile
npx eas-cli@latest login
npx eas-cli@latest init
```
Check the app IDs in `app.json` (`com.hassanamanavijora.shop`). They cannot change after publishing.

The Supabase address and public key are already set in `eas.json`.

## 1. Google Play (first)
- APK for testing: `npx eas-cli@latest build -p android --profile preview`
- AAB for Google Play: `npx eas-cli@latest build -p android --profile production`
- Upload: `npx eas-cli@latest submit -p android` (needs a Google Play developer account)

### Before Google will publish
- [ ] Google Play developer account
- [ ] Privacy policy at a public web address, and the same text in the app settings
- [ ] Contact email for the store listing
- [ ] Admin dashboard hosted, so `https://<your-site>/delete-account` can be entered as the account deletion address
- [ ] Data safety form, content rating, screenshots, 512 px icon, 1024x500 feature graphic
- [ ] A test login for Google's reviewers
- [ ] New **personal** accounts (created after 13 November 2023): a closed test with at least 12 testers opted in for 14 days in a row, then apply for production access. [Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)

The first upload is usually done by hand in Play Console (download the AAB from EAS).

## 2. Apple App Store (second)
Needs a paid Apple Developer account.
- `npx eas-cli@latest build -p ios --profile production`
- `npx eas-cli@latest submit -p ios` (TestFlight, then App Store review)

## Admin dashboard
Any static host works. On Vercel: set the project root to `apps/admin`, add the two `VITE_` variables, build `npm run build`, output `dist`. `vercel.json` already handles page routing. Then set the dashboard URL as the Site URL in Supabase Authentication.

## Push notifications
1. `eas init` adds the project ID the app needs. Configure Android (FCM) and iOS (APNs) keys in EAS.
2. `npx supabase secrets set CRON_SECRET=<long random value>`
3. `npx supabase functions deploy send-push --no-verify-jwt`
4. Schedule a POST to the function every minute with header `x-cron-secret` (Supabase Cron).

## Backups and recovery
- Check which automatic backups your Supabase plan includes. Do not rely on a free project for a live shop.
- Also keep your own copy regularly: `npx supabase db dump -f schema.sql` and `npx supabase db dump --data-only -f data.sql`. Store product images separately too.
- Practise a restore into a second project before launch.
