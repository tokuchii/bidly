# Bidly

A Next.js auction marketplace for Vercel and Supabase PostgreSQL. Buyers and sellers settle payment and delivery directly. There is no escrow, checkout processing, courier API or identity verification service.

## Member experience

- Guests see only the login page or an auction pass reached through its share link. A pass identifies a listing. It does not certify a seller.
- Sign in with **Username or email** and a password, or choose **Google**, **GitHub** or **Facebook**. To register by email, choose **Create an account**, enter a username, email and password of at least 12 characters, and open the confirmation link in the same browser. **Forgot password?** uses your registered email.
- After verification, confirm your username during profile setup. Use 3–30 English letters, numbers or underscores. The name is saved in lowercase and becomes yours when setup succeeds. You can choose another if it is taken. Existing profiles without a username can add one without changing their chat key.
- Select your avatar → **Connected accounts** to see verified sign-in identities, connect another provider if enabled or set a password after joining through a social provider. Use the same verified email across providers when possible.
- Use **Sign out** in the account menu or **Connected accounts**. This clears the current browser session and notifies other Bidly tabs in the same browser. Other devices stay signed in.
- After sign-in, choose a username. The browser sets up encrypted chat automatically. The optional **Restore older messages** action is only for retrieving history protected by a previous passphrase.
- Open a listing and tap **Ask seller** to ask about condition or shipping before bidding. The floating **Inbox** bubble groups conversations by auction and participant. Minimize it while browsing and reopen it to resume. Unsent drafts stay in memory in this tab until sent or the page is reloaded. Select the item thumbnail to return to its auction. The unread count and sent/seen labels update while the page is open. Block prevents new messages from a member across all auctions.
- **Latest bids** and **Ending soon** show actual live items. Watchlist saves an auction. **My bids**, **My listings** and Activity show progress through closing. Bids must be confirmed. Official bid amounts use the listing currency. Converted amounts are estimates.
- After closing, other inquiries become read-only. The winning thread stays open. Select **Share tracking details** to send the courier and tracking number for a shipped item. The recipient can copy the number into the courier’s tracking site. The app does not independently check a shipment or payment.
- The seller confirms handover, then the buyer confirms receipt. Both timestamps are shown in the item detail. A block does not affect the winner or the auction result.

## Production settings for Bidly

The [login page](https://bidly-market-ph.vercel.app/login) and [signup page](https://bidly-market-ph.vercel.app/login?register=1) use Supabase Auth. No database password or service key is needed. The existing project has all three migrations installed. Do not reapply them.

### Provider configuration and verification

These steps require the project owner's accounts. Do not share OAuth secrets, email passwords or API keys in chat or source code.

1. In [Supabase URL Configuration](https://supabase.com/dashboard/project/arryeagmrxfjguuhyeic/auth/url-configuration), set Site URL to `https://bidly-market-ph.vercel.app`. Add the exact allowed redirect `https://bidly-market-ph.vercel.app/auth/callback`. This URL sends a confirmed user back to Bidly. Avoid wildcard production redirects.
2. In [Supabase Auth](https://supabase.com/dashboard/project/arryeagmrxfjguuhyeic/auth/providers), leave Email and Confirm Email enabled. Keep the default confirmation and password recovery links in the email templates. Configure a sender and authenticated SMTP delivery in the [Email settings](https://supabase.com/dashboard/project/arryeagmrxfjguuhyeic/auth/smtp). Supabase's built-in test mailer is limited to organization team members.
3. Register a separate web client with each provider. An enabled switch and an HTTP redirect alone do not prove that the provider accepts the client. The callback that goes in the provider consoles is `https://arryeagmrxfjguuhyeic.supabase.co/auth/v1/callback` for Bidly. Substitute your own project host for another installation. Enable email access, configure the intended audience and put the OAuth credentials in Supabase.
   - For [Google](https://console.cloud.google.com/auth/clients), select the Web client whose ID matches Supabase. Add the Supabase callback under **Authorized redirect URIs**. A JavaScript origin alone is insufficient.
   - For [GitHub](https://github.com/settings/developers), use an OAuth App with its Client ID and secret. A repository connection is separate from social sign-in.
   - For [Facebook](https://developers.facebook.com/apps/), use the numeric App ID and App Secret. Add the Supabase callback to **Valid OAuth Redirect URIs** and enable email access.
4. To allow members to attach another identity from their account page, enable **Manual Linking** in Supabase Auth. Sign-in is a separate flow. The app displays identities returned by Supabase. It does not merge profiles based on user input. If manual linking is off, Supabase can still automatically link eligible identities with the same verified email.
5. Check each provider with a consenting account and verify the actual email confirmation, login, recovery and sign-out flows. The smoke tests stop before external consent and do not send email. Confirm that returning from a shared card opens the right auction with no bid submitted.

A verified Supabase user ID maps to one private Bidly profile. Bidders are identified by a numeric ID. The member's own account panel displays the username and the private connections page displays their email. The server uses a keyed lookup and an encrypted copy of the verified address and user ID for username login. The password is checked by Supabase Auth. The server checks the resulting ID against the enrolled account.

Earlier listings, accounts and bids remain on the original Bidly service. **Previous auctions** in the account menu opens that version. Finish any open auction there before moving its record. Verify ownership independently before mapping an old member to a new account.

## Installation for another project

Use Node 24, a clean Supabase PostgreSQL project and Next.js on Vercel. Leave the private bidly schema outside the exposed schemas. Create a no-login placeholder role named bidly_runtime for the initial historical migration, then apply all files in supabase/migrations in filename order. The second migration revokes the old role's privileges and uses Supabase Auth exclusively. No membership data, production secrets or photo uploads are included.

Set the variables from .env.example using a private .env.local file for local development or the Vercel production project settings. SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY come from the Supabase Connect dialog. SITE_URL must match the exact HTTPS origin or http://localhost:3000 in development. Adjust provider callbacks and the app redirect allowlist to your project.

Generate a private `BIDLY_GATE_KEY` with `openssl rand -hex 40` for a new installation. Keep it stable, backed up and server-only. Replacing it without re-enrolling username records breaks username lookup. Email and social login are independent of that lookup.

The browser uses secure server-managed cookies. The app uses the HTTPS Data API with row-level security on private tables. No shared SQL pooler address is required.

Run the following commands from the project directory.

```sh
npm ci
npm run check
npm test
npm run build
node scripts/local-flow.mjs
node --env-file=.env.local scripts/check-typing.mjs
npm run check:deployment -- https://bidly-market-ph.vercel.app
node scripts/check-login.mjs https://bidly-market-ph.vercel.app https://arryeagmrxfjguuhyeic.supabase.co
```

The local flow script uses a loopback authentication test double on port 54381 and a production Next.js server on port 3431. It does not contact real OAuth providers or send messages. The database tests apply the actual migrations to isolated PostgreSQL instances and check access control, key enrollment, auction rules, anonymous passes and private conversations. The deployment smoke test checks public routes, guest denials and database reachability. The optional typing check uses a real project and two ephemeral keys, with no user data or records created. The login check reports missing provider configuration using exit code 2. Its success only verifies the initial handoff, not user consent or token exchange. The login service checks the public authorization redirect for obvious configuration errors. The Google diagnostic strips user state and uses only public app parameters. Connection failures during diagnostics fall back to the normal OAuth flow.

## Privacy and operating limits

- Each browser generates a TweetNaCl device identity. IndexedDB stores its private material encrypted using a non-extractable Web Crypto key and an account-specific binding. Restricted storage can fall back to tab-only keys. The private key stays on the device. Signing out clears temporary keys. A fresh content key is encrypted for the participants’ registered browsers (up to six recent devices each). New devices receive subsequent messages. Keep the original browser data to read earlier messages. The server sees encrypted bodies, member IDs, public keys, auction IDs, timestamps and read state. There is no independent key verification, forward secrecy or third-party security audit.
- The typing indicator uses Supabase Realtime Broadcast over an opaque channel derived from the two chat keys and the auction. Transient typing, idle and refresh events are encrypted separately from messages. Drafts are never transmitted. The channel uses a publishable key with public Broadcast enabled. The transport can observe event timing. If WebSockets are unavailable the app continues to poll for messages. The chat indicator requires both participants to have the same conversation open.
- Confirmation and recovery use browser-bound PKCE. A link opened on another device may require a fresh request. Do not share links, verification codes or passwords with other bidders.
- Up to 200 recent messages per thread and 100 recent bids are shown. The app polls while the page is visible. It does not provide background push notifications.
- JPEG uploads are compressed in the browser and stored transactionally in PostgreSQL. Monitor storage before expanding usage. Plan moderation, dispute handling, backup tests and capacity checks before a commercial rollout.

Provider icons are from [Auth.js Google](https://authjs.dev/img/providers/google.svg), [Auth.js GitHub](https://authjs.dev/img/providers/github.svg) and [Auth.js Facebook](https://authjs.dev/img/providers/facebook.svg). Each brand retains its rights. The original Bidly glass artwork, sound, font and dependency notices are included.

## References

- [Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- [Facebook sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook)
- [GitHub sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-github)
- [Email delivery](https://supabase.com/docs/guides/auth/auth-smtp)
- [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls)
- [Account linking](https://supabase.com/docs/guides/auth/auth-identity-linking)

## Public notices and interface

- `/privacy` and `/data-deletion` are public, server-rendered pages. The operator handles deletion requests by email. Use the instructions URL in Meta, not an automated callback. Review the notices and replace the contact when changing operators.
- Chat uses a short original Sound effect on successful sends and new incoming messages. The sound toggle also controls the tap effect. Page changes are silent.
- HyperFrames shader transitions load on demand. Motion preferences and unsupported devices retain ordinary navigation and photo controls.
- The prebuild and predev scripts partition location names from [cities.json](https://github.com/lutangar/cities.json) by initial, using [GeoNames](https://www.geonames.org/) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Place labels are normalized and deduplicated. Public city centers are grouped by initial and grid square for city search and approximate offline address matching after download.
- The map uses Leaflet with visible [OpenStreetMap attribution](https://www.openstreetmap.org/copyright). Its [tile policy](https://operations.osmfoundation.org/policies/tiles/) requires an origin referrer, normal browser caching and interactive use. The optional GPS control requests permission only on activation. A settled pin is rounded before a member-only POST to /api/location. No raw pin or street is included with a listing.
- Nearby uses an in-memory search point and great-circle distances in kilometers. New listings can include an approximate area rounded to hundredths of a degree. Only signed-in members receive area data. City-only listings use an unambiguous local city center if available. Unmatched listings stay in Explore. Apply the nearby migration after chat_devices.
- Nearby → Map view shows the same live, filtered auctions as the list. Select a price to preview the photo, current bid or opening price, and estimated distance. Use the arrows on a grouped pin to browse all its items. Only published approximate areas and public city centers are used for item pins.
- Login buttons use a same-tab POST to /auth/start and a 303 redirect to Supabase with PKCE. No script or popup is needed to start OAuth. The test in scripts/local-flow.mjs covers the mobile navigation, cookies, return auction and origin restrictions.
- [Photon](https://github.com/komoot/photon) provides address suggestions. The default public endpoint is for occasional use. Before increasing traffic, configure `BIDLY_GEOCODER_URL` with a dedicated Photon base URL and arrange sufficient map tile capacity. The API limits requests per running instance. Missing or busy services fall back to a nearby city or manual entry.
