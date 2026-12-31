# KidSure Frontend

React single-page application for location-aware paediatric hospital discovery, specialty matching and hospital administration.

[Backend repository](https://github.com/Varunesh07/KidSure-Backend)

## Project status

The main branch includes staged hospital updates, a superadmin directory, in-app administrative notifications and the corrected hospital search field. Production contained 362 hospital records after duplicate cleanup on 31 December 2026. The original dataset includes synthetic entries and should be treated as demonstration data requiring verification.

The Data Quality dashboard identifies repeated names and addresses, unavailable contacts, missing districts, invalid coordinates and ownership inconsistencies. The existing deduplicated catalog remains in use.

## Features

- Google OAuth2 and password sign-in with JWT authentication.
- Nearby and district-based hospital discovery with Leaflet maps, category filters and location selection.
- Symptom selection and optional text classification, matched to nearby hospital specialties.
- Hospital details, ratings, saved listings and share links.
- Hospital admin profile submission and staged edits. Pin a location manually or detect the current device location.
- Superadmin review queue with side-by-side changes, location comparison and rejection feedback.
- Superadmin hospital directory with server-side pagination, filters, duplicate candidates, enable/disable, deletion, new listings and activity history.
- Admin notification bell with unread count, individual and bulk read controls, history and automatic 30-second refresh.

Hospital suggestions are informational. Availability, locations and services require verification before use.

## Technology

React 19, Vite 8, React Router 7, Tailwind CSS, Leaflet and React Leaflet, Axios, Lucide React and @react-oauth/google.

## Application routes

| Route | Function |
|---|---|
| /login | Password or Google login and registration |
| / | Protected redirect to home |
| /home | Nearby hospital discovery |
| /search, /discover | Hospital discovery by proximity or district |
| /search-classic | Original search view |
| /symptoms | Symptom input |
| /symptoms/results | Hospital matches |
| /hospital/:id | Hospital details |
| /saved | Saved hospitals |
| /admin | Role-specific hospital management dashboard |

App.jsx implements the route guards. HospitalAdminView and SuperAdminView share AdminPage.jsx. SpatialLabPage.jsx exists outside the active route table.

## Setup

Use Node.js 22.19 or a compatible recent release and a running KidSure backend.

    git clone https://github.com/Varunesh07/kidsurefrontend.git
    cd kidsurefrontend
    npm ci

Create a local .env file with these public client settings.

~~~dotenv
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
~~~

Vite embeds VITE_ variables in the browser bundle. Keep signing secrets, database credentials and provider API keys on the backend. The Google client ID must match an authorized JavaScript origin in Google Cloud.

    npm run dev

Open http://localhost:5173. Use the same hostname for the local frontend and API during cookie testing.

## Authentication and administration

Axios attaches the current access JWT from localStorage and removes stale headers when signed out. The backend issues an HttpOnly refresh cookie. Bootstrap and expired-token requests share one refresh promise per application context. Delayed 401 responses reuse the updated token and each request retries at most once. Logout invalidates the local session generation immediately, waits for any ongoing refresh response and sends the family-revocation request. Previously issued access JWTs remain valid until their original expiry. Cross-tab coordination is deferred. Strict replay detection or a lost refresh response may require another sign-in. Default token lifetimes are 15 minutes and 7 days.

The backend enforces three roles: user, hospital_admin and superadmin.

Hospital administrators can submit profiles and edits. Existing approved listings stay visible while changes are reviewed. The dashboard shows rejection and disable reasons. Superadmins use Reviews, Hospitals, Activity, Add listing and Data Quality. Disable preserves the record and its associations. Permanent deletion requires a reason and exact hospital name. Notification history remains available from the admin dashboard.

## Source layout

- src/App.jsx — Router, layout and guards
- src/api/axios.js — API configuration and refresh interceptor
- src/context/ — AuthContext and LocationContext
- src/pages/ — Login, HomePage, HospitalDiscoveryPage, SearchPage, SymptomsPage, ResultsPage, HospitalDetail, SavedPage, AdminPage and SpatialLabPage
- src/components/ — Sidebar, BottomNav, MobileTopBar, HospitalCard, MapView, LocationPicker, HospitalDirectory, ListingReview, AdminNotifications and DataQuality
- src/utils/ — Distance and opening-status helpers
- test/axiosInterceptor.test.js — Offline refresh queue simulation

## Validation

    node test/axiosInterceptor.test.js
    node test/refreshCoordination.test.js
    npm run lint
    npm run build
    npm run preview

The offline test covers concurrent refresh, recursion prevention and retry safeguards. Full-repository ESLint has previously reported existing issues. Build output is written to dist.

## Deployment

Vercel hosts the frontend and vercel.json rewrites application routes to index.html. Set VITE_API_URL to the deployed backend origin and VITE_GOOGLE_CLIENT_ID to the public Google OAuth client ID before building. Deploy the matching backend first. If automatic deployment is unavailable, trigger deployment manually and verify the commit.
