# ClearBrief — Architecture & Implementation Documentation

**Team Zoro · AI-Powered Project Brief Reviewer**

## System Overview

ClearBrief uses a clean three-tier architecture designed for security, reliability, and hackathon deployability:

```
React + Vite Frontend (Vercel)
        │  REST / JSON (HTTPS, Bearer JWT)
        ▼
Node.js + Express API (Render)
  ├── Auth & Authorization Middleware (JWT + Owner Check)
  ├── Validation Middleware (Zod) + Rate Limiters + Helmet + CORS
  ├── Modular AI Service Layer (services/ai/)
  │     ├── geminiProvider.js  (@google/genai · gemini-3.5-flash)
  │     ├── schema.js          (Strict Zod + Gemini responseSchema)
  │     ├── promptBuilder.js   (Zero-hallucination system prompts)
  │     └── fallbackAnalyzer.js (Deterministic rule-based fallback)
  ├── Completeness Checker (services/completenessService.js)
  └── Mongoose ODM
        │
        ▼
MongoDB Atlas (Users · Projects · ShareLinks)
```

## Key Design Principles

### 1. Zero-Hallucination Policy
- Every extracted **confirmed** or **unclear** requirement includes a `sourcePhrase` copied from the client's original message.
- On the backend (`services/ai/index.js`), every `sourcePhrase` is normalized and checked verbatim against `rawInput` to set `sourceVerified: true | false`.
- Missing scalar fields in `projectBrief` strictly default to `"To be confirmed"`.
- Rule-based fallback results are NEVER disguised as AI output — they explicitly carry `analysisSource: "fallback"` and render a visible banner and badge in the UI.

### 2. Three Major Round 3 Improvements
1. **Advanced AI Requirement Understanding**: Uses `@google/genai` with `gemini-3.5-flash`, structured JSON output (`responseSchema`), low temperature (`0.15`), prompt-injection isolation, vague-word risk detection, and tailored contextual clarification questions.
2. **Client Collaboration (Secure Shareable Links)**: Owners generate 256-bit cryptographically random tokens (`crypto.randomBytes(32)`). Only the **SHA-256 hash** is stored in MongoDB (`ShareLink.tokenHash`). Links enforce expiry dates, instant revocation, rate limiting, and single-submission default protection. Client answers atomically update the project's questions, append verified client-sourced requirements, fill `"To be confirmed"` brief fields carefully, recalculate completeness, and log an audit entry.
3. **Intelligent Completeness Checker**: Evaluates 8 weighted dimensions (`Project Purpose`, `Target Audience`, `Pages & Features`, `Design Expectations`, `Content Requirements`, `Budget`, `Timeline`, `Deliverables`). It caps the score below 95% whenever unresolved items or high-priority open questions remain, prevents falsely marking incomplete briefs as ready-to-build, and ranks the highest-impact next recommended questions.

### 3. Security Model
- **Secrets**: `GEMINI_API_KEY`, `MONGODB_URI`, and `JWT_SECRET` live strictly in backend environment variables. Zero API keys exist in the React frontend.
- **Authentication**: `bcryptjs` (12 salt rounds) password hashing + signed JWT Bearer tokens. Private project CRUD routes verify `project.owner === req.user._id`.
- **Headers & Limits**: `helmet`, strict origin-checked CORS (`CLIENT_URL`), JSON body limit (`1mb`), and tiered `express-rate-limit` rules across general, auth, AI, and public share endpoints.
- **Safe Share Views**: Public `/api/share/:token` strips `ownerNotes`, user email, and unrelated internal metadata.

### 4. Modular AI Provider Interface
To add another provider (e.g., OpenAI, Anthropic, or a local LLM), create a provider module matching `{ name, isConfigured(), analyze(rawInput, options) }` inside `server/src/services/ai/` and register it inside the `providers` map in `server/src/services/ai/index.js`.
