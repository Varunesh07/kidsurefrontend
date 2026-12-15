# KidSure frontend

A React 19 single-page application for discovering hospitals by proximity, district and specialty. Built with Vite, React Router, Axios, Tailwind CSS and Leaflet. The [Express API](https://github.com/Varunesh07/KidSure-Backend) lives in a separate repository. Use matching feature branches.

## Run locally

Use Node.js 22.19 or a compatible recent release and npm. Start the backend with a local MongoDB instance. From the frontend repository root in PowerShell, run

~~~powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
~~~

Set VITE_API_URL to the backend origin without /api or a trailing slash. Set VITE_GOOGLE_CLIENT_ID to a Google OAuth web client ID and register the actual Vite origin as an authorized JavaScript origin. Vite embeds VITE_ values in browser code. Keep all private credentials on the server.

Run `npm run dev` and open the printed local URL. Use the same hostname for the API and UI during local cookie testing. Restart Vite after changing the environment.

## Application structure

[App.jsx](src/App.jsx) defines 11 route paths. The root redirects to home. Both /search and /discover open the same discovery page. /search-classic keeps the original search view. The standalone SpatialLabPage module is outside the active route table.

|Workflow|Implementation|
|---|---|
|Login and session restoration|[Login](src/pages/Login.jsx), [AuthContext](src/context/AuthContext.jsx)|
|Device or manually selected location|[LocationContext](src/context/LocationContext.jsx), [LocationPicker](src/components/LocationPicker.jsx)|
|Map and list discovery|[HospitalDiscoveryPage](src/pages/HospitalDiscoveryPage.jsx) loads nearby or district results and filters name, address, specialty and emergency status. Selecting a district result can reorder other facilities by Haversine distance|
|Symptom search|[SymptomsPage](src/pages/SymptomsPage.jsx) collects selections or text. [ResultsPage](src/pages/ResultsPage.jsx) requests matches and displays radius expansion|
|Details, ratings and bookmarks|[HospitalDetail](src/pages/HospitalDetail.jsx), [SavedPage](src/pages/SavedPage.jsx)|
|Hospital submissions and moderation|[AdminPage](src/pages/AdminPage.jsx) serves hospital admins and superadmins|

## API and authentication

The paired backend has 34 REST operations across 7 routers, including 29 protected operations. The client calls /api/auth, /api/hospitals, /api/spatial, /api/symptoms, /api/ratings, /api/user and /api/admin. Server guards enforce permissions for 3 roles named user, hospital_admin and superadmin.

Password and Google OAuth2 login return an application access JWT. The Google flow posts the provider access token to /api/auth/google. The [Axios client](src/api/axios.js) attaches the application JWT from localStorage and enables cookies. By default access lasts 15 minutes and refresh lasts 7 days.

On a TOKEN_EXPIRED response, the interceptor coordinates one refresh within the client instance, queues concurrent requests and replays them with the replacement JWT. It guards against repeated retries and refresh recursion. The backend rotates the HttpOnly refresh cookie, stores SHA-256 token hashes and invalidates the token family on detected reuse. Logout requests server revocation and clears local state.

## Search behavior and data limits

The API uses MongoDB geospatial indexes for location and boundary geometry. Smart nearby uses $geoNear aggregation with a 10 km search expanding to 50 km if empty. District searches use $geoWithin. The development workspace has 1,000 local hospital entries and the backend includes 38 district boundary entries. The browser receives results from the configured API. Dataset counts do not establish current availability.

Structured symptom matching ranks nearby candidates by specialty weights. Free text uses optional Groq classification with keyword fallback and proximity ordering. The uniform score on text results carries no clinical confidence. Use synthetic examples during development. Text can appear in the results URL and may be sent to an external provider.

## Checks and deployment

|Command|Purpose|
|---|---|
|node test/axiosInterceptor.test.js|Run 3 offline simulations covering concurrent refresh, recursion prevention and retry limits. These simulate queue logic without loading the browser app|
|npm run lint|Run ESLint|
|npm run build|Create a Vite build in dist|
|npm run preview|Serve the built files locally|

[vercel.json](vercel.json) rewrites SPA paths to index.html. Configure both public variables before building. Register the deployed frontend origin with Google. Cross-site refresh cookies require HTTPS and compatible backend cookie and CORS settings.
