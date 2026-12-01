# FlowPilot — Business Automation Platform

An AI-powered business automation platform designed to help businesses manage customer enquiries, organize leads, and streamline business workflows.

## Project Overview

FlowPilot combines a React-based management dashboard with a serverless AWS backend. It provides a foundation for managing customer enquiries and tracking lead progress.

## System Architecture

```mermaid
flowchart LR
    user["User / Administrator"]
    frontend["React Frontend Dashboard"]
    function_url["AWS Lambda Function URL"]
    api["FlowPilotAPI<br/>Python 3.12"]
    database[("Amazon DynamoDB<br/>FlowPilotDB")]

    user -->|Uses| frontend
    frontend -->|HTTP requests: GET, POST, PATCH| function_url
    function_url -->|Invokes| api
    api -->|Read and write operations| database
    database -->|Query and update results| api
    api -->|HTTP response| function_url
    function_url -->|HTTP response| frontend
```

## Current Features

- Business management dashboard
- Customer lead management
- Lead search and status filtering
- Lead status updates: New, Contacted, Converted
- Lead activity history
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

### Backend

The backend uses an AWS Lambda function connected to an Amazon DynamoDB table named `FlowPilotDB`.

The Lambda function handles health checks, lead creation, lead retrieval, and lead status updates.

Backend deployment and AWS configuration are managed through the AWS Console.

## Development Status

**Implemented:** React dashboard, lead management interface, Lambda API routes, and DynamoDB integration.

**In progress:** Further frontend-backend integration, security improvements, and workflow automation.

**Planned:** AI-powered assistant, automated email notifications, and expanded business workflow capabilities.

## Future Improvements

- AI-powered customer conversations
- Automated lead notifications
- Business workflow automation
- Enhanced analytics and reporting
- Authentication and role-based access control

## Author

**Shantanu Ashok Lande**

GitHub: https://github.com/shantanu-lande

---

This project is actively under development.
