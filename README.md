# genAI-fullstack-job-preparation

## GenAI Full-Stack Interview Preparation System

Interviewly is a full-stack interview preparation application. Candidates provide a target job description and either a PDF resume or a short self-description. The application uses Google Gemini to create a structured, role-specific preparation report and can generate a tailored resume PDF.

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Data Model](#data-model)
- [API Reference](#api-reference)
- [Security, Performance, and Accessibility](#security-performance-and-accessibility)
- [Quality Assurance](#quality-assurance)
- [Setup and Local Development](#setup-and-local-development)
- [Deployment Notes](#deployment-notes)
- [Project Structure](#project-structure)

## Features

### Interview preparation

- Match score and skill-gap analysis based on candidate information and a job description.
- Role-specific technical and behavioral questions, including interviewer intent and suggested answer guidance.
- A day-wise preparation plan.
- Report history scoped to the signed-in user.
- Open a previous report from the history list.
- Filter report history by a selected calendar date. Filtering is performed against the reports already loaded for that user and uses the browser's local date.
- Ask follow-up questions through a report-specific AI assistant.

### Profile and account settings

- Open the profile drawer from the interview plan page.
- Edit the registered name and email address, and add or update age and profession.
- Upload or remove a profile image. PNG, JPEG, and WebP are supported; uploads are limited to 1 MB.
- Change the password after entering the current password. New passwords must contain at least 8 characters.
- When a profile image is set, the top-right profile control displays only the image. Without an image, it shows the profile icon and label.
- The resume-upload panel displays the user's name with visual capitalization; its profile area is not a profile-navigation control.

### Profile history management

- Review and reopen previous interview reports in the profile drawer.
- Delete a report individually, delete selected reports, or delete all reports.
- Each delete action requires confirmation. Confirmed deletes permanently remove the signed-in user's selected report records from MongoDB.
- Deleted reports are also removed from the dashboard history without requiring a page reload.

### Resume generation

- Extract text from uploaded PDF resumes using `pdf-parse`.
- Generate tailored resume HTML with Gemini and render it to an A4 PDF using Puppeteer.
- Download the generated PDF from the report page.

## Architecture

The frontend communicates with the Express API using Axios and credentialed HTTP-only cookies. Protected API routes authenticate the user before accessing profile or report data. Interview reports are associated with their owner in MongoDB.

```mermaid
flowchart LR
    C[Candidate] --> FE[React and Vite frontend]
    FE -->|HTTP API with credentials| API[Express API]
    API --> AUTH[JWT authentication middleware]
    AUTH --> PROFILE[Profile and auth controllers]
    AUTH --> REPORT[Interview report controllers]
    PROFILE --> USER[(MongoDB User)]
    REPORT --> DB[(MongoDB InterviewReport)]
    REPORT --> PDF[PDF text extraction]
    REPORT --> AI[Gemini AI service]
    AI --> ZOD[Zod response schema]
    REPORT --> PUP[Puppeteer PDF renderer]
    AI --> GEM[Google Gemini API]
    PDF --> REPORT
    PUP --> FE
    USER --> MONGO[(MongoDB)]
    DB --> MONGO
```

### Main request flows

1. The user signs in; the server issues a JWT in an HTTP-only cookie.
2. The frontend submits a job description and a PDF resume and/or self-description.
3. Multer holds the PDF in memory and `pdf-parse` extracts its text.
4. The backend sends candidate and role information to Gemini and expects a structured response matching the report schema.
5. The report is saved in MongoDB with the authenticated user's ID and returned to the frontend.
6. The user opens the report, views questions and the preparation plan, and can request a tailored PDF or ask the assistant follow-up questions.
7. The profile drawer fetches user profile and report history. Profile updates and history deletions are performed through authenticated endpoints.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, React Router 7, Vite 8, SCSS, Axios |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| AI | Google Gemini via `@google/generative-ai` |
| Validation | Zod for structured AI report responses |
| Authentication | JSON Web Tokens, HTTP-only cookies, bcryptjs |
| File processing | Multer, `pdf-parse` |
| PDF output | Puppeteer |

## Data Model

### User

- `userName`, `email`, and a bcrypt-hashed `password`.
- Optional `age` (13-120) and `profession`.
- Optional `profileImage`, stored as a data URL. Uploads are restricted to PNG, JPEG, and WebP and a maximum file size of 1 MB.

### InterviewReport

- Owning user ID, job description, extracted resume text, and self-description.
- Generated title and match score.
- Technical and behavioral questions, each with a question, intention, and suggested answer.
- Skill gaps with low, medium, or high severity.
- Day-wise preparation plan with focus areas and tasks.
- Creation and update timestamps.

### BlackListToken

Stores JWTs invalidated during logout so they cannot be reused.

## API Reference

All routes below are prefixed with `/api`. Routes marked **Protected** require the authenticated HTTP-only JWT cookie.

### Authentication and profile

| Method | Route | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Register and sign in a new user |
| `POST` | `/auth/login` | Public | Sign in |
| `POST` | `/auth/logout` | Protected session | Blacklist the current token and clear the cookie |
| `GET` | `/auth/current-user` | Protected | Return the current user's basic account details |
| `GET` | `/auth/profile` | Protected | Read profile details, including the profile image |
| `PUT` | `/auth/profile` | Protected | Update name, email, age, profession, and optionally profile image |
| `PATCH` | `/auth/profile/password` | Protected | Change password after verifying the current password |

### Interview reports

| Method | Route | Access | Purpose |
|---|---|---|---|
| `POST` | `/interview/generate-report` | Protected | Generate a report; accepts multipart form data and an optional PDF field named `resume` |
| `GET` | `/interview/get-all-reports` | Protected | List the signed-in user's reports, newest first |
| `GET` | `/interview/get-report/:interviewId` | Protected | Fetch one report owned by the signed-in user |
| `DELETE` | `/interview/delete-report/:interviewId` | Protected | Permanently delete one owned report |
| `DELETE` | `/interview/delete-reports` | Protected | Permanently delete selected report IDs supplied in the JSON body |
| `DELETE` | `/interview/delete-all-reports` | Protected | Permanently delete all reports owned by the signed-in user |
| `POST` | `/interview/get-resume/:interviewReportId` | Protected | Generate and download a tailored PDF for an owned report |
| `POST` | `/interview/assistant/:interviewId` | Protected | Ask a report-specific AI follow-up question |

The report generation endpoint requires a job description and either resume text from a PDF or a non-empty self-description. PDF uploads are limited to 3 MB. Assistant requests accept up to 12 messages, with each message limited to 2,000 characters.

## Security, Performance, and Accessibility

### Security currently implemented

- Passwords are hashed with bcryptjs.
- JWTs are stored in HTTP-only cookies; cookie settings are adjusted for production.
- Protected routes verify the JWT and check the logout blacklist.
- Report reads, PDF generation, and report deletion are scoped to the authenticated user.
- Profile updates validate fields and check username/email uniqueness.
- Profile image uploads are limited by size and accepted image format.
- Gemini API and database connection values are configured through environment variables.

### Production considerations

- Set a strong `JWT_SECRET`; do not rely on the development fallback.
- Configure CORS for the exact frontend origin used by the deployment.
- Add rate limits to sign-in, report generation, assistant, and deletion endpoints.
- Consider storing profile images in object storage instead of MongoDB as usage grows.
- Sanitize or constrain AI-generated HTML before rendering it with a browser engine.
- Add TTL cleanup for blacklisted JWT records, monitoring, backups, and structured server logs.
- AI output is generated guidance and should be reviewed by the candidate.

### Accessibility and responsive UI

- Authentication forms use labels, validation feedback, and accessible status/error attributes.
- The profile drawer supports keyboard close and focus handling.
- The interface includes loading states, visible button focus styles, and reduced-motion handling for animations.
- The report history and profile drawer adapt to narrower viewports.

## Quality Assurance

Frontend checks available in `frontend/package.json`:

```bash
cd frontend
npm run lint
npm run build
```

The backend currently has no automated test suite configured. Its `npm test` script is a placeholder and exits with an error; add a test runner and API/integration coverage before treating it as a production quality gate.

Recommended coverage includes authentication, report ownership, profile/password validation, individual and bulk history deletion, PDF generation failures, AI errors, and accessible keyboard operation of the drawer and confirmation dialog.

## Setup and Local Development

### Prerequisites

- Node.js 20.19+ (or 22.12+) for the Vite 8 frontend.
- MongoDB, either local or hosted.
- A Google Gemini API key.

### Configure the backend

Create `server/.env`:

```env
PORT=3000
MONGODB_URI=<your-mongodb-connection-string>
JWT_SECRET=<a-long-random-secret>
GENAI_API_KEY=<your-gemini-api-key>
GENAI_MODEL=<optional-gemini-model>
NODE_ENV=development
```

`GENAI_MODEL` is optional. The AI service has fallback model names for transient model/network failures. Do not commit `.env` files or real credentials.

### Configure the frontend

The local API URL defaults to `http://localhost:3000/api`. To override it, add `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:3000/api
```

### Install and run

Start the backend in one terminal:

```bash
cd server
npm install
npm run start
```

Start the frontend in another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite development URL shown in the terminal, typically `http://localhost:5173`.

## Deployment Notes

- Build the frontend with `npm run build` in `frontend`; deploy the generated `frontend/dist` directory to a static host.
- Set `VITE_API_URL` to the deployed API base URL when building the frontend.
- Deploy the backend to a Node.js host with MongoDB network access, Gemini API access, and Puppeteer/Chromium runtime dependencies.
- Update the backend CORS allowlist in `server/src/app.js` to include the exact production frontend origin.
- Use a managed MongoDB deployment, production secrets, HTTPS, backups, and monitoring.

## Project Structure

```text
frontend/
  src/
    features/
      auth/
        components/      # Protected-route and profile drawer UI
        hook/            # Authentication hook
        pages/           # Login, registration, and landing pages
        services/        # Authentication/profile API client
      interview/
        hooks/           # Interview report state and actions
        pages/           # Report creation and report detail views
        services/        # Interview API client
        style/           # Interview page styles
    app.routes.jsx       # Application routes
    App.jsx              # Providers and router
server/
  src/
    config/              # MongoDB connection
    controller/          # Authentication and interview controllers
    middleware/          # JWT and upload middleware
    model/               # Mongoose schemas
    routes/               # Express API routes
    services/             # Gemini and PDF generation services
  server.js               # Environment loading and server startup
```
