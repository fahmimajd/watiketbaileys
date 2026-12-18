# Lawet Kebumen — Phase 5A implementation

Phase 5A changes the existing public login and signup pages, not who can sign in or register. The approved Phase 4 worktree is the baseline. Phase 5B is outside this change.

## Authentication inventory

| Surface | Existing contract retained |
| --- | --- |
| `/login` | `POST /auth/login` with `{email,password}` via `AuthContext`. `noValidate` remains: missing or malformed input can reach the existing request handler. The email field remains a text input with an email keyboard hint. Successful login still lands on `/tickets`; the guard's `state.from` is not an automatic return destination. |
| `/signup` | `POST /auth/signup` with `{name,email,password}`. The existing Formik/Yup rules remain: required name (2–50 characters), required valid email, password 5–50 characters when supplied. Server-side validation and the `userCreation` setting still govern registration. Success returns to `/login` without logging in. |
| Session | Axios base URL, `withCredentials`, bearer header, session generation, single-flight `POST /auth/refresh_token`, eligible 403 retry and 401 cleanup are unchanged. Access token remains in local storage and feeds the existing socket. The server reads and rotates the HTTP-only `jrt` refresh cookie. |
| Routes and roles | Anonymous access to a protected route redirects to `/login`; authenticated access to public auth pages redirects to `/`. Operator/admin navigation and the existing server role checks are untouched. |
| Logout | `DELETE /auth/logout`; existing client and socket cleanup on success, existing backend cookie clear, then `/login`. |
| Other entry points | No password recovery, SSO, OTP/MFA, CAPTCHA or Remember Me added. No replacement registration policy or client-side role control. |

The auth and theme providers are still mounted once above the routes. Public pages use the existing `darkMode` value (including preferences saved in the signed-in shell). No second storage key or provider was introduced.

## Presentation

- `frontend/src/components/AuthFormLayout/index.jsx`: shared centered 360px column, with 16px narrow gutters and natural vertical scrolling. The neutral canvas, typography, foreground, borders and restrained green action come from Lawet V2 tokens. The existing `/sapuan.svg` sits beside “Lawet Kebumen” and “Ruang komunikasi pelayanan masyarakat”; the icon is decorative to assistive technology because the adjacent wordmark names the product. The standalone Phase 2.5 split-screen prototype informed the identity, not the layout, validation or network behavior.
- `frontend/src/pages/Login/index.jsx` and `frontend/src/pages/Signup/index.jsx`: persistent visible labels, existing input names, native buttons and real route links. Both reuse the installed Lucide visibility icons with a named, pressed-state button. Signup signals `new-password` to password managers; login retains `current-password`. Neither email input gains native validation.
- Login keeps the existing loading signal and route-level backdrop. `frontend/src/routes/{index,Route}.jsx` passes a translated login-only message to `frontend/src/components/BackdropLoading/index.jsx`. The visible label is rendered on top of the overlay; the form's live region remains outside the `aria-hidden` backdrop. Signup shows pending text during Formik submission and while requests are in flight. Neither submit button is newly disabled; Formik's 400ms dispatch timing and both routes' submission behavior are unchanged.
  Auth error toasts keep the existing messages and response interpretation, with styling scoped to the auth pages.
- `frontend/src/translate/languages/{en,es,pt}.js`: password-toggle and pending copy only; no language change outside the auth pages.
- `frontend/parity/auth.mjs`: isolated before/after browser evidence; it does not change the historical test fixtures or comparators.

No changes to the API client, route guard decisions, auth provider, auth hook, backend, database, permission checks, package dependencies or upstream notices.

## Existing findings — not fixed here

- **Public signup authorization — production blocker where enabled.** `backend/src/controllers/UserController.ts` gates signup with `userCreation`; `backend/src/services/UserServices/CreateUserService.ts` defaults the role to `admin`. The default settings seed enables user creation. Verify and correct the server-side policy before exposing public signup. This is source evidence, not a production security audit.
- **Repeated submission.** The frozen baseline blocks a second pointer click during login but permits a second Enter submission while the password field retains focus. The frozen signup permits another POST while one is pending. Changing either would alter the current request contract; track both separately from visual approval.
- **Cookie and storage posture.** `backend/src/helpers/SendRefreshToken.ts` explicitly sets `httpOnly` but not `Secure` or `SameSite`. The browser access token is intentionally still in local storage. Verify effective cookie attributes, HTTPS and deployment configuration in separate security work.
- **Validation split.** The signup schema permits empty password submission; the real backend has its own password validation. The browser fixture exercises the frontend request and error feedback, not the actual backend validator or enrollment policy.
