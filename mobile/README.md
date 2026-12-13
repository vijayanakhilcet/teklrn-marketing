# Teklrn Social — iOS app

Native iOS shell (Expo / React Native) that loads the live Teklrn Social feed
at <https://teklrn.com/social>. The web app itself is the product — feed posts,
videos, accounts (Supabase Auth), and ads all come from the website, so web
deploys update the app instantly with no App Store resubmission. Only shell
changes (this folder) need a new build.

## One-time setup (requires the account owner)

1. **Apple Developer Program** — enroll at <https://developer.apple.com/programs>
   ($99/year). This Windows/Linux environment cannot sign iOS binaries locally;
   cloud builds run on Expo's EAS servers.
2. **Expo account** — create one at <https://expo.dev>.
3. **App Store Connect record** — in <https://appstoreconnect.apple.com> create
   an app:
   - Platform: iOS
   - Bundle ID: `com.teklrn.social` (register it under Identifiers if prompted)
   - SKU: `teklrn-social-1`
   - Privacy Policy URL: `https://teklrn.com/privacy`
   - Support URL: `https://teklrn.com/social`
4. **First EAS credential setup (interactive, once)** — Apple login + 2FA cannot
   be fully automated. Run locally once (or from <https://expo.dev/accounts> >
   Credentials):

   ```sh
   cd mobile
   npm install -g eas-cli
   npx eas login
   npx eas build --platform ios --profile production
   ```

   EAS generates the distribution certificate + provisioning profile and
   stores them on Expo's servers. After this, CI builds run non-interactively.

5. **GitHub secret** — add `EXPO_TOKEN` (from <https://expo.dev/accounts/[you]/settings/access-tokens>)
   under Repo Settings → Secrets and variables → Actions. Also fill in
   `submit.production.ios` in `eas.json` (`appleId`, `ascAppId`, `appleTeamId`
   — found in App Store Connect → App Information / Users and Access).

## Building & submitting

**Via GitHub Actions:** Actions → "Mobile iOS (EAS)" → Run workflow →
profile `production`, optionally tick "submit to App Store Connect".

**Locally:**

```sh
cd mobile
npm install
npx eas build --platform ios --profile production   # cloud build
npx eas submit --platform ios --profile production  # upload to App Store Connect
```

Then in App Store Connect: add the build to a version, add screenshots
(6.7" / 6.5" / 5.5" display required), complete the privacy questionnaire
(see below), set pricing (Free), and submit for review.

## Privacy questionnaire (App Store Connect) — starting answers

Data this app's web content collects (declare in App Information → Privacy):

| Data type | Collected | Linked to identity | Purpose |
| --- | --- | --- | --- |
| Email address | Yes (only if user creates account) | Yes | App functionality |
| User ID | Yes (account ID) | Yes | App functionality |
| User content (posts/comments) | Yes (only if user posts) | Yes | App functionality |

We do not track users ourselves. Google AdSense ads inside the feed may set
advertising cookies — if prompted about third-party tracking, review the
current AdSense settings before answering. Full policy text:
<https://teklrn.com/privacy> (source: `src/app/privacy/page.tsx`).

## Guideline 4.2 note

A pure remote-WebView wrapper can be rejected under Guideline 4.2
(minimum functionality). The shell therefore includes native behaviors:
launch splash, loading progress, offline/retry screen,
swipe-back navigation, external links opening in the system browser, and a
native bottom bar (back / reload / open-in-browser). If review still pushes
back, the next step is a native feature (e.g. share sheet, push
notifications for new-post alerts) rather than a new build of the same shell.

## Local development

```sh
cd mobile
npm install
npx expo start        # then press i for iOS simulator (Mac) or scan with Expo Go
npx tsc --noEmit      # typecheck (Expo SDK 51, TypeScript 5.3)
```
