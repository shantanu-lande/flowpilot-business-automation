# FlowPilot – Intelligent Business Automation Platform

FlowPilot is a web-based platform for managing customer enquiries, assisting business operations, and creating workflow automations.

The application combines an AI-powered business assistant, a lead management system, and a workflow builder in one interface. It uses a React frontend, a Python backend running on AWS Lambda, Amazon DynamoDB for data storage, and Google's Gemini API for AI-powered conversations.

**Live Application:** https://flowpilot-business-automation.netlify.app/

**GitHub Repository:** https://github.com/shantanu-lande/flowpilot-business-automation

---

## Project Overview

FlowPilot provides two main interfaces:

**Public Interface**
- Interact with the AI business assistant.
- Submit customer enquiries.
- Create and execute supported workflow automations.

**Administrative Interface**
- View and manage customer enquiries.
- Update lead statuses.
- Monitor workflow activity.
- Access the administrative AI assistant.

The application uses AWS Lambda to process API requests and Amazon DynamoDB to store application data.

## Features

### 1. AI Business Assistant

- Conversational interface for business-related questions.
- Integrates with Google's Gemini API.
- Provides guidance on lead management and workflow automation.
- Available through the public `/assistant` route.

### 2. Lead Management

- Public customer enquiry form.
- Stores submitted enquiry information in Amazon DynamoDB.
- Administrative lead dashboard.
- Search and filter customer enquiries.
- Update lead statuses, including new and converted leads.

### 3. Workflow Automation

- Create and save custom workflows.
- Activate and deactivate workflows.
- Execute workflows manually.
- Configure conditions using supported input fields.
- Create follow-up task records.
- Record workflow activities.
- View execution history and execution status.

Supported conditions:
- `INPUT_EXISTS`
- `INPUT_EQUALS`

Supported actions:
- `CREATE_FOLLOW_UP_TASK`
- `RECORD_ACTIVITY`

Workflows currently support manual execution. Automatic lead-triggered execution and external service integrations are not part of the current implementation.

### 4. Administrative Dashboard

- Overview of customer enquiries.
- Lead statistics and status tracking.
- Workflow monitoring.
- Administrative access control.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Backend | Python 3.12 |
| Compute | AWS Lambda |
| API Endpoint | AWS Lambda Function URL |
| Database | Amazon DynamoDB |
| AI Integration | Google Gemini API |
| Frontend Hosting | Netlify |
| Version Control | Git and GitHub |
| Deployment Automation | GitHub and Netlify integration |

---

## System Architecture

```mermaid
flowchart TD
    U[Public Users] --> F[React Frontend - Netlify]
    A[Administrator] --> F

    F --> API[AWS Lambda Function URL]

    API --> AUTH[Request Validation and Authorization]
    AUTH --> DB[(Amazon DynamoDB - FlowPilotDB)]
    AUTH --> GEMINI[Google Gemini API]

    DB --> API
    GEMINI --> API

    API --> F
    F --> U
    F --> A
```

### Application Flow

1. Users access the React application hosted on Netlify.
2. The frontend sends HTTP requests to the AWS Lambda backend.
3. Lambda validates incoming requests and applies authorization where required.
4. Application records are stored and retrieved from DynamoDB.
5. AI chat requests are processed through the Gemini API.
6. Lambda returns the response to the frontend.

---

## Application Routes

| Route | Description | Access |
|---|---|---|
| `/` | Home page | Public |
| `/assistant` | AI Business Assistant | Public |
| `/leads` | Customer enquiry form | Public |
| `/automation` | Workflow Builder | Public |
| `/admin/login` | Administrator login | Public |
| `/admin` | Dashboard overview | Protected |
| `/admin/leads` | Lead Management | Protected |
| `/admin/assistant` | Administrative AI Assistant | Protected |
| `/admin/automations` | Workflow Monitoring | Protected |

---

## Backend API Endpoints

The backend is implemented in Python and runs as an AWS Lambda function.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check API health |
| POST | `/leads` | Submit a customer enquiry |
| GET | `/leads` | Retrieve leads (admin) |
| PATCH | `/leads/{id}` | Update lead status (admin) |
| POST | `/chat` | Send a message to the AI assistant |
| GET | `/workflows` | Retrieve workflow records (admin) |
| POST | `/public/workflows` | Create a public workflow |
| GET | `/public/workflows` | Retrieve browser-owned workflows |
| PATCH | `/public/workflows/{id}` | Update workflow settings |
| POST | `/public/workflows/{id}/execute` | Execute a workflow manually |

Administrative endpoints require authorization. Public workflow endpoints use an owner token to verify access to workflows created by the browser.

---

## Database Design

FlowPilot uses Amazon DynamoDB with an existing table named `FlowPilotDB`.

The table uses a composite primary key:

| Attribute | Type | Description |
|---|---|---|
| `PK` | String | Partition key |
| `SK` | String | Sort key |

Lead records, workflow definitions, execution records, and activity records are stored using partition and sort key patterns.

The application uses the same DynamoDB table for its application data rather than requiring separate databases for individual services.

---

## Project Structure

```text
flowpilot-business-automation/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── lambda/
│   │   └── lambda_function.py
│   │
│   └── tests/
│       └── test_lambda_function.py
│
└── README.md
```

---

## Local Development Setup

### Prerequisites

- Node.js and npm
- Python 3.12
- Git
- AWS account with the required Lambda and DynamoDB resources
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/shantanu-lande/flowpilot-business-automation.git

cd flowpilot-business-automation
```

### 2. Install Frontend Dependencies

```bash
cd frontend

npm install
```

### 3. Configure the Frontend

Create a `.env` file inside the frontend directory:

```env
VITE_API_BASE_URL=YOUR_LAMBDA_FUNCTION_URL
```

Use the existing Lambda Function URL for the backend API.

### 4. Start the Development Server

```bash
npm run dev
```

Vite will start the frontend development server. Open the local URL displayed in the terminal.

### 5. Backend Configuration

The backend source is located at:

```text
backend/lambda/lambda_function.py
```

Lambda handler:

```text
lambda_function.lambda_handler
```

Configure the following environment variables in AWS Lambda:

| Variable | Description |
|---|---|
| `ADMIN_API_TOKEN` | Administrative API authorization token |
| `GEMINI_API_KEY` | Gemini API authentication |
| `GEMINI_MODEL` | Gemini model identifier |

Keep API keys and administrative tokens on the backend. Never commit credentials to the repository or expose them in frontend code.

---

## Testing

Backend unit tests are located in:

```text
backend/tests/test_lambda_function.py
```

Run the test suite from the repository root:

```bash
python3 -m unittest discover -s backend/tests -v
```

The backend test suite contains 29 tests covering API behavior and backend functionality.

---

## Deployment

### Frontend – Netlify

The React frontend is hosted on Netlify and connected to the GitHub repository.

The production frontend is available at:

https://flowpilot-business-automation.netlify.app/

### Backend – AWS Lambda

The Python backend is deployed to AWS Lambda.

Deployment configuration:

| Setting | Value |
|---|---|
| Function Name | `FlowPilotAPI` |
| Runtime | Python 3.12 |
| Handler | `lambda_function.lambda_handler` |
| Region | `ap-south-1` |
| Database | `FlowPilotDB` |

The Lambda deployment package contains `lambda_function.py` at the root of the ZIP archive.

---

## Security and Limitations

- Administrative API routes require bearer-token authorization.
- Public workflow operations validate ownership using an owner token.
- Workflow inputs and supported actions are validated by the backend.
- Arbitrary code execution and arbitrary URL actions are not supported.
- Rate limiting is best-effort.
- Public workflow owner tokens are stored in browser local storage.

**Workflow ownership limitation:** Clearing browser storage or changing browsers can result in losing access to workflows created in the previous browser. There is currently no owner-token recovery mechanism.

---

## Future Improvements

Potential areas for further development include:

- Event-driven workflow execution when new leads are submitted.
- Scheduled workflow execution.
- Email notifications for customer follow-ups.
- Role-based administrative access.
- Improved workflow execution monitoring.
- Workflow ownership recovery.

These are planned improvements and are not represented as completed features.

---

## Author

**Shantanu Ashok Lande**

B.Tech – Electronics and Telecommunication Engineering

GitHub: https://github.com/shantanu-lande

**Project:** FlowPilot – Intelligent Business Automation Platform