# Bidly

A Next.js auction marketplace for Vercel and Supabase PostgreSQL. Buyers and sellers settle payment and delivery directly. There is no escrow, checkout processing, courier API or identity verification service.

## Member experience

- Guests see only the login page or an auction pass reached through its share link. A pass identifies a listing. It does not certify a seller.
- Sign in with **Username or email** and a password, or choose **Google**, **GitHub**, **Facebook** or **X**. To register by email, choose **Create an account**, enter a username, email and password of at least 12 characters, and open the confirmation link in the same browser. **Forgot password?** uses your registered email.
- After verification, confirm your username during profile setup. Use 3–30 English letters, numbers or underscores. The name is saved in lowercase and becomes yours when setup succeeds. You can choose another if it is taken. Existing profiles without a username can add one without changing their chat key.
- Select your avatar → **Connected accounts** to see verified sign-in identities, connect another provider if enabled or set a password after joining through a social provider. Use the same verified email across providers when possible.
- On first sign-in, create a separate chat passphrase. Save it securely. Resetting the account password cannot unlock old conversations without the chat passphrase.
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
3. Register a separate web client with each provider. An enabled switch and an HTTP redirect alone do not prove that the provider accepts the client. The callback that goes in the provider consoles is `https://arryeagmrxfjguuhyeic.supabase.co/auth/v1/callback` for Bidly. Substitute your own project host for another installation. Enable email access, configure the intended audience and put the OAuth credentials in Supabase. X uses the OAuth 2.0 provider named `x`.
   - For [Google](https://console.cloud.google.com/auth/clients), select the Web client whose ID matches Supabase. Add the Supabase callback under **Authorized redirect URIs**. A JavaScript origin alone is insufficient.
   - For [GitHub](https://github.com/settings/developers), use an OAuth App with its Client ID and secret. A repository connection is separate from social sign-in.
   - For [Facebook](https://developers.facebook.com/apps/), use the app's numeric App ID and App Secret. Add the Supabase callback to **Valid OAuth Redirect URIs** and configure email access.
   - For [X](https://developer.x.com/en/portal/dashboard), use a web application with OAuth 2.0 enabled. Enter the OAuth 2.0 Client ID and secret, and configure the callback and email permission.
4. To allow members to attach another identity from their account page, enable **Manual Linking** in Supabase Auth. Sign-in is a separate flow. The app displays identities returned by Supabase. It does not merge profiles based on user input. If manual linking is off, Supabase can still automatically link eligible identities with the same verified email.
5. Check each provider with a consenting account and verify the actual email confirmation, login, recovery and sign-out flows. The smoke tests stop before external consent and do not send email. Confirm that returning from a shared card opens the right auction with no bid submitted.

A verified Supabase user ID maps to one private Bidly profile. Bidders are identified by a numeric ID. The member's own account panel displays the username and the private connections page displays their email. The server uses a keyed lookup and an encrypted copy of the verified address and user ID for username login. The password is checked by Supabase Auth. The server checks the resulting ID against the enrolled account.

Earlier listings, accounts and bids remain on the original Bidly service. **Previous auctions** in the account menu opens that version. Finish any open auction there before moving its record. Verify ownership independently before mapping an old member to a new account.

## Installation for another project

Use Node 24, a clean Supabase PostgreSQL project and Next.js on Vercel. Leave the private bidly schema outside the exposed schemas. Create a no-login placeholder role named bidly_runtime for the initial historical migration, then apply the three files in supabase/migrations in filename order. The second migration revokes the old role's privileges and uses Supabase Auth exclusively. No membership data, production secrets or photo uploads are included.

Set the variables from .env.example using a private .env.local file for local development or the Vercel production project settings. SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY come from the Supabase Connect dialog. SITE_URL must match the exact HTTPS origin or http://localhost:3000 in development. Adjust provider callbacks and the app redirect allowlist to your project.

Generate a private `BIDLY_GATE_KEY` with `openssl rand -hex 40` for a new installation. Keep it stable, backed up and server-only. Replacing it without re-enrolling username records breaks username lookup. Email and social login are independent of that lookup. Set `BIDLY_X_ENABLED=true` only after testing the X OAuth 2.0 endpoint on a project whose public settings omit the X flag. An explicit disabled X setting takes priority. When disabling X, clear this fallback as well and redeploy.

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

- Browser-generated TweetNaCl keys protect message contents. A separate chat passphrase derives the chat key locally with PBKDF2 and HKDF. Only the public key is submitted to the app. The private key remains in per-tab session storage. Use **Unlock chat** in a new tab. The server sees encrypted bodies, member IDs, public keys, auction IDs, timestamps and read state. There is no independent key verification, forward secrecy or third-party security audit.
- The typing indicator uses Supabase Realtime Broadcast over an opaque channel derived from the two chat keys and the auction. Transient typing, idle and refresh events are encrypted separately from messages. Drafts are never transmitted. The channel uses a publishable key with public Broadcast enabled. The transport can observe event timing. If WebSockets are unavailable the app continues to poll for messages. The chat indicator requires both participants to have the same conversation open and unlocked.
- Confirmation and recovery use browser-bound PKCE. A link opened on another device may require a fresh request. Do not share links, verification codes or passwords with other bidders.
- Up to 200 recent messages per thread and 100 recent bids are shown. The app polls while the page is visible. It does not provide background push notifications.
- JPEG uploads are compressed in the browser and stored transactionally in PostgreSQL. Monitor storage before expanding usage. Plan moderation, dispute handling, backup tests and capacity checks before a commercial rollout.

Provider icons are from [Auth.js Google](https://authjs.dev/img/providers/google.svg), [Auth.js GitHub](https://authjs.dev/img/providers/github.svg), [Auth.js Facebook](https://authjs.dev/img/providers/facebook.svg) and [Simple Icons X](https://cdn.jsdelivr.net/npm/simple-icons@13.21.0/icons/x.svg). Each brand retains its rights. The original Bidly glass artwork, sound, font and dependency notices are included.

## References

- [Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- [GitHub sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-github)
- [Email delivery](https://supabase.com/docs/guides/auth/auth-smtp)
- [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls)
- [Account linking](https://supabase.com/docs/guides/auth/auth-identity-linking)
