# Production-Grade Node.js Express Authentication Template

A highly secure, scalable, and production-grade user authentication system built with **Node.js**, **Express**, **MongoDB**, and **Redis**. This template showcases professional software engineering practices, multi-session device tracking, real-time session revocation, token rotation, strict validation, and comprehensive error handling.

---

## 🚀 Key Features

*   **Dual-Token Authentication (JWT)**: Uses short-lived Access Tokens (15 min) and long-lived Refresh Tokens (7 days) with strict **HTTPOnly, Secure, and SameSite** cookie practices.
*   **Redis-Backed Active Session Management**: Track every active device/session logged into a user's account with real-time session verification and metadata (OS, Browser, IP, Last Active time).
*   **Token Rotation & Reuse Detection**: Automatically invalidates all refresh tokens/sessions if a reused/stolen refresh token is detected.
*   **Granular Session Control**:
    *   List all active devices/sessions.
    *   Revoke a specific session (force logout a specific device).
    *   Logout of all devices/sessions (global logout).
*   **Enterprise-Grade Security**:
    *   **Helmet**: Protects HTTP headers against common vulnerabilities.
    *   **CORS**: Securely configured for safe cross-origin credentials sharing.
    *   **Rate Limiting**: Integrated `express-rate-limit` on authentication endpoints to prevent DDoS and brute-force attacks.
    *   **BcryptJS**: Password hashing with strong work factors.
*   **Strict Request Validation**: Declarative schema validation using **Joi** to intercept and reject malformed payloads before they reach the controller.
*   **Unified Error Handling**: A robust global error-handling wrapper (`catchAsync` + custom `ApiError`) that formats stack traces dynamically based on the environment (development vs. production).
*   **Docker-Ready**: Local-development setup equipped with a complete `docker-compose.yml` for MongoDB and Redis instantly.

---

## 🛠️ Tech Stack

*   **Runtime**: Node.js (CommonJS)
*   **Framework**: Express 5.x
*   **Database**: MongoDB (via Mongoose)
*   **Session Cache / Store**: Redis (via `@redis/client`)
*   **Validation**: Joi
*   **Cryptography**: BcryptJS & JsonWebToken
*   **Security Headers**: Helmet & CORS

---

## 📁 Project Structure

```text
├── docker-compose.yml       # Spin up local MongoDB & Redis instances
├── package.json             # App dependencies and run scripts
├── .env.example             # Template for environment configuration
├── .gitignore               # Strict git exclude definitions
└── src
    ├── app.js               # Express application initialization and middleware
    ├── server.js            # Node server listener & DB connectors
    ├── config               # Configuration directory (vars, DB, Redis connections)
    │   ├── db.js
    │   ├── redis.js
    │   └── vars.js
    ├── controllers          # Request-response controllers
    │   └── auth.controller.js
    ├── middlewares          # Auth filters, validation schema runners, global error handlers
    │   ├── auth.js
    │   ├── error.js
    │   └── validate.js
    ├── models               # Mongoose database models & hooks
    │   └── user.model.js
    ├── routes               # Endpoint router definition
    │   ├── auth.routes.js
    │   └── index.js
    ├── services             # Reusable business logic layer (User, Session, Token services)
    │   ├── session.service.js
    │   ├── token.service.js
    │   └── user.service.js
    ├── utils                # Common utilities (custom ApiError, async wrapper)
    │   ├── ApiError.js
    │   └── catchAsync.js
    └── validations          # Joi validation rules for endpoints
        └── auth.validation.js
```

---

## ⚙️ Setup and Installation

### Prerequisites

*   [Node.js](https://nodejs.org/en) (v18+ recommended)
*   [Docker](https://www.docker.com/) & Docker Compose (for running Mongo and Redis locally)

### 1. Clone the repository
```bash
git clone <your-repository-url>
cd authentications
```

### 2. Install dependencies
```bash
npm install
```

### 3. Setup Environment Variables
Copy `.env.example` to `.env` and adjust the configuration:
```bash
cp .env.example .env
```
Ensure your database URIs and secrets are properly set inside `.env`.

### 4. Start Infrastructure (MongoDB & Redis)
Use Docker Compose to instantly bootstrap standard databases locally:
```bash
docker compose up -d
```

### 5. Run the Application
*   **Development Mode** (with nodemon hot-reload):
    ```bash
    npm run dev
    ```
*   **Production Mode**:
    ```bash
    npm start
    ```

---

## 🌐 API Reference

### Public Authentication Endpoints

#### Register User
*   **URL**: `POST /auth/register`
*   **Request Body**:
    ```json
    {
      "email": "user@example.com",
      "password": "strongPassword123",
      "role": "user"
    }
    ```

#### Login
*   **URL**: `POST /auth/login`
*   **Request Body**:
    ```json
    {
      "email": "user@example.com",
      "password": "strongPassword123"
    }
    ```
*   **Note**: Sets the `refreshToken` inside a secure HTTPOnly cookie and returns the `accessToken` in the response body.

#### Refresh Tokens
*   **URL**: `POST /auth/refresh`
*   **Note**: Reads the `refreshToken` from the secure cookies, rotates it, sets the new one in the cookies, and returns a new `accessToken`.

#### Logout
*   **URL**: `POST /auth/logout`
*   **Note**: Revokes the current session and clears the cookie.

---

### Protected Endpoints (Requires `Authorization: Bearer <accessToken>`)

#### Get Current Profile
*   **URL**: `GET /auth/profile`

#### Get Active Sessions
*   **URL**: `GET /auth/sessions`
*   **Response**:
    ```json
    [
      {
        "id": "session-uuid-1",
        "browser": "Chrome",
        "os": "Linux",
        "ip": "127.0.0.1",
        "isCurrent": true,
        "lastActive": "2026-05-18T03:38:00.000Z"
      },
      {
        "id": "session-uuid-2",
        "browser": "Safari",
        "os": "iOS",
        "ip": "192.168.1.10",
        "isCurrent": false,
        "lastActive": "2026-05-17T22:08:00.000Z"
      }
    ]
    ```

#### Revoke Specific Session (Logout specific device)
*   **URL**: `DELETE /auth/sessions/:sessionId`

#### Global Logout (Force logout all devices)
*   **URL**: `POST /auth/logout-all`

---

## 🔒 Security Architectures Inside

### 1. Token Refresh Rotation & Reuse Prevention
Every time the `/auth/refresh` endpoint is hit, Mongoose/Redis:
1. Verify the current refresh token's signature.
2. Verify the session status in Redis.
3. Generate a **brand-new** Refresh Token and invalidate the old one.
4. If an old, already-used refresh token is submitted again, it triggers a **compromise alarm**: the system revokes **all** active sessions for that user immediately, forcing a complete re-login across all devices to protect the account from credential theft.

### 2. Microsecond Session Validation via Redis Caching
Validating a JWT is computationally fast but normally lacks real-time control (revocation). This template solves that by keeping a lightweight, indexed status of active session UUIDs inside **Redis**.
*   Every protected request calls a middleware that queries Redis in under `1ms`.
*   If the session was revoked or globally deleted, access is denied instantly.
*   This grants **instant user revocation** while keeping DB workloads minimal.

---

## 📝 License
This project is open-source and available under the [ISC License](LICENSE).
