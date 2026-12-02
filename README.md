# FlowPilot — Business Automation Platform

An AI-powered business automation platform designed to help businesses manage customer enquiries, organize leads, and streamline business workflows.

## Project Overview

FlowPilot combines a React-based management dashboard with a serverless AWS backend. It provides a foundation for managing customer enquiries and tracking lead progress.

## System Architecture


flowchart TB
    USER["Users and Administrators"]

    subgraph FRONTEND["Frontend — Netlify"]
        REACT["React + Vite"]
        PUBLIC["Public Services<br/>AI Assistant | Lead Enquiry | Workflow Builder"]
        ADMIN["Admin Dashboard<br/>Lead Management | Workflow Monitoring"]
        REACT --> PUBLIC
        REACT --> ADMIN
    end

    subgraph AWS["AWS Backend"]
        URL["Lambda Function URL"]
        LAMBDA["FlowPilotAPI<br/>Python 3.12"]
        LEAD["Lead Management"]
        AI["AI Assistant"]
        WF["Workflow Engine"]
        URL --> LAMBDA
        LAMBDA --> LEAD
        LAMBDA --> AI
        LAMBDA --> WF
    end

    DB[("Amazon DynamoDB<br/>FlowPilotDB")]
    GEMINI["Google Gemini API"]

    USER --> REACT
    PUBLIC -->|"HTTPS"| URL
    ADMIN -->|"HTTPS + Admin Token"| URL
    LEAD <--> DB
    WF <--> DB
    AI --> GEMINI

    classDef frontend fill:#dbeafe,stroke:#2563eb,color:#172554
    classDef backend fill:#ede9fe,stroke:#7c3aed,color:#3b0764
    classDef data fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef external fill:#fef3c7,stroke:#d97706,color:#78350f

    class REACT,PUBLIC,ADMIN frontend
    class URL,LAMBDA,LEAD,AI,WF backend
    class DB data
    class GEMINI external


## Current Features

- Business management dashboard
- Customer lead management
- Public customer enquiry submission to DynamoDB
- Lead search and status filtering
- Lead status updates: New, Contacted, Converted
- Lead activity history
- Admin bearer-token access for lead management and workflow events
- Atomic `LEAD_CREATED` workflow events and the admin Automations activity view
- Gemini 2.5 Flash conversational assistant with multi-turn context and Markdown responses
- Per-source-IP assistant request rate limiting
- REST-style API using AWS Lambda Function URL
- Lead data persistence using Amazon DynamoDB

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, AWS Lambda |
| Database | Amazon DynamoDB |
| Cloud | AWS |
| Version Control | Git, GitHub |

## Architecture

```text
              Customer / Administrator
                         |
                         v
                React Web Application
                         |
                         v
                 AWS Lambda Function
                   (Function URL)
                         |
                         v
                  Amazon DynamoDB
                   (FlowPilotDB)
```

## Project Structure

```text
flowpilot-business-automation/
├── backend/
│   └── lambda/
│       └── lambda_function.py
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── layouts/
│   │   └── pages/
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Getting Started

### Prerequisites

- Node.js and npm
- Python 3.12
- An AWS account for backend deployment
- Git

### Run the Frontend

Clone the repository:

```bash
git clone https://github.com/shantanu-lande/flowpilot-business-automation.git
```

Navigate to the frontend:

```bash
cd flowpilot-business-automation/frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in your terminal.

### Deploy the Frontend to Netlify

The repository includes a root-level `netlify.toml` configured to build the Vite app from `frontend/`, publish `dist/`, and route browser paths back to the app entry point for React Router.

1. Connect this GitHub repository to a new Netlify site and select the `main` branch.
2. Use the build settings from `netlify.toml` (`npm run build` in `frontend/`, publishing `dist/`).
3. Set the Netlify environment variable `VITE_API_BASE_URL` to the public Lambda Function URL origin (for example, `https://example.lambda-url.ap-south-1.on.aws`). This value is public and must not contain credentials.
4. Add the site's exact HTTPS origin (for example, `https://your-site.netlify.app`) to the existing Lambda Function URL CORS allowed origins. Allow the required methods (`GET`, `POST`, `PATCH`) and request headers (`Content-Type`, `Authorization`).
5. Confirm the production site can reach the Lambda Function URL. Never put `ADMIN_API_TOKEN` or `GEMINI_API_KEY` in frontend code or Vite environment variables; these credentials belong only in the Lambda environment.

For local development, copy `frontend/.env.example` to `frontend/.env.local`. The Vite development server proxies `/api` requests to the Lambda Function URL.

The admin demo uses a bearer token configured as `ADMIN_API_TOKEN` in the Lambda environment to protect lead and workflow management routes. This is assessment access control, not production identity authentication. The homepage enquiry form submits to public `POST /leads`, which stores the lead and its `LEAD_CREATED` event atomically in `FlowPilotDB`. Existing lead records retain the `PK=LEADS` and `SK=LEAD#<lead_id>` key structure; workflow events use a separate `PK=WORKFLOWS` partition.

### Backend

The backend uses an AWS Lambda function connected to an Amazon DynamoDB table named `FlowPilotDB`.

The Lambda function handles health checks, public lead creation, admin lead retrieval and status updates, admin workflow-event retrieval, and the Gemini assistant. `GET /leads`, `PATCH /leads/{id}`, and `GET /workflows` require the admin bearer token. The public `POST /chat` endpoint sends recent conversation history (up to 12 messages) to Gemini 2.5 Flash by default. Lambda reads `GEMINI_API_KEY` from its environment and sends it in the Gemini API-key header.

The chat endpoint applies an in-memory limit of 10 requests per source IP per 60-second window and returns HTTP 429 with `Retry-After` when exceeded. This is a best-effort limit per warm Lambda execution environment; use a shared rate limiter or edge/API gateway controls for distributed production enforcement. Lead submissions are not subject to this chat limit.

Backend deployment and AWS configuration are managed through the AWS Console.

## Development Status

**Implemented:** React dashboard, lead capture and management, assessment-level admin bearer-token authorization, Gemini-powered multi-turn assistant, Lambda API routes, DynamoDB integration, and atomic lead-created workflow events.

**In progress:** Production-grade authentication, distributed rate limiting, and expanded workflow automation.

**Planned:** Automated email notifications and expanded business workflow capabilities.

## Future Improvements

- Automated lead notifications
- Business workflow automation
- Enhanced analytics and reporting
- Production authentication and role-based access control
- Distributed request throttling and conversation persistence

## Author

**Shantanu Ashok Lande**

GitHub: https://github.com/shantanu-lande

---

This project is actively under development.
