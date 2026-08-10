# Sentinel Shield

Build a production-ready full-stack web application named "Secure API Monitoring and Threat Detection System".

Project Description:

The system should monitor REST APIs in real time, detect suspicious activities, prevent API abuse, analyze traffic, and provide administrators with a modern analytics dashboard. The application should follow industry-standard cybersecurity practices and have a clean, professional UI.

Tech Stack:

Frontend:

- React.js

- TypeScript

- Tailwind CSS

- shadcn/ui

- React Router

- Chart.js or Recharts

- Axios

Backend:

- Python FastAPI

- SQLAlchemy

- JWT Authentication

- Pydantic

- Scikit-learn

- Uvicorn

Database:

- MongoDB

Machine Learning:

- Isolation Forest for anomaly detection

- Optional Local Outlier Factor

- Joblib model serialization

Authentication:

- JWT Authentication

- Refresh Tokens

- Password Hashing using bcrypt

- Role Based Access Control (Admin/User)

Core Features:

1. Authentication Module

- Login

- Register

- Forgot Password

- JWT Login

- Refresh Token

- User Roles

2. API Monitoring

Capture and store:

- API Endpoint

- Request Method

- Request Headers

- Request Body

- Response Code

- Response Time

- Timestamp

- Client IP

- Device Information

- Token Used

3. Rate Limiting

Detect:

- Excessive Requests

- Brute Force Attacks

- DDoS-like Behaviour

Allow configuration:

- Requests per minute

- Requests per hour

- Requests per day

Automatically:

- Block IP

- Generate Alert

- Store Incident

4. Token Misuse Detection

Detect:

- Expired JWT

- Invalid Signature

- Reused Token

- Blacklisted Token

- Same Token Used From Multiple IP Addresses

- Suspicious Token Activity

Generate Security Alerts.

5. Threat Detection Engine

Implement ML anomaly detection using Isolation Forest.

Features:

- Requests per Minute

- Failed Requests

- Response Time

- Login Attempts

- HTTP Status Codes

- Token Failures

- Geographic IP Changes

Prediction:

Normal

Suspicious

Store prediction confidence score.

6. Dashboard

Modern admin dashboard with:

Cards:

- Total APIs

- Total Requests

- Active Users

- Threats Detected

- Blocked IPs

- Today's Requests

Charts:

- API Traffic Trend

- Requests per Hour

- Threat Distribution

- Status Code Distribution

- Top APIs

- Top Clients

- Response Time

- Threat Timeline

Tables:

Recent Alerts

Recent Requests

Blocked IPs

Failed Logins

7. Alert Management

Severity:

- Low

- Medium

- High

- Critical

Notification Types:

- Dashboard

- Email (placeholder)

- Web Notifications

8. Analytics

Generate:

Daily Report

Weekly Report

Monthly Report

Export:

- CSV

- PDF

9. Logs

Maintain:

- Security Logs

- Audit Logs

- API Logs

- Authentication Logs

Search and Filter by:

- Date

- User

- API

- IP Address

- Severity

10. API Documentation

Automatically generate Swagger UI.

11. Admin Panel

Manage:

- Users

- Roles

- APIs

- Tokens

- Alerts

- Rate Limits

- Blocked IPs

- ML Settings

12. Security Features

Implement:

- Helmet Headers

- CORS

- CSRF Protection

- XSS Prevention

- SQL Injection Prevention

- Input Validation

- Secure Cookies

- Environment Variables

13. Folder Structure

Frontend:

src/

components/

pages/

hooks/

services/

context/

layouts/

utils/

assets/

Backend:

app/

api/

models/

schemas/

services/

middleware/

database/

auth/

ml/

utils/

14. Database Collections

Users

API_Logs

Alerts

Threats

Blocked_IPs

Tokens

Reports

15. Beautiful UI

Theme:

Dark Mode + Light Mode

Use:

- Tailwind CSS

- shadcn/ui

- Lucide Icons

Dashboard should look similar to:

- Datadog

- Grafana

- Splunk

- Cloudflare Dashboard

16. Machine Learning

Create:

- Train Model Script

- Predict Script

- Model Loader

- Sample Dataset Generator

17. Sample REST APIs

Create demo APIs:

GET /users

POST /login

POST /register

GET /products

POST /payment

The monitoring system should automatically monitor these APIs.

18. Deployment Ready

Generate:

- Dockerfile

- docker-compose.yml

- requirements.txt

- package.json

- .env.example

- README.md

19. Code Quality

Use:

- Modular Architecture

- Clean Code Principles

- Type Safety

- Error Handling

- Logging

- Reusable Components

- Comments where necessary

20. Expected Deliverable

Generate a complete, working, production-ready project with frontend, backend, database integration, machine learning model, authentication, analytics dashboard, API monitoring, threat detection, and documentation. The application should run locally with minimal configuration and be suitable as a final-year Computer Science Engineering major project.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://apia-guardian.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5d845637-69f1-4200-8099-9f56d39f6fb8).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
