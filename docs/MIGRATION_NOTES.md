# Changes from the Original Browser-Only Plan

Earlier prototypes of project-brief analyzers often run entirely in the browser using `localStorage` and client-side prompts. ClearBrief upgraded this into a production-ready, full-stack application for **Team Zoro**:

| Area | Original Browser-Only Plan | Current ClearBrief Implementation | Why It Changed |
| --- | --- | --- | --- |
| **AI Integration** | Browser calls / hardcoded rules | Backend Node.js service using `@google/genai` (`gemini-3.5-flash`) with Zod schema validation & transparent rule-based fallback | Keeps `GEMINI_API_KEY` completely secret on the server, prevents spoofing, validates structured JSON, and handles rate limits/failures gracefully. |
| **Persistence** | `localStorage` (lost on refresh/device switch) | MongoDB Atlas + Mongoose schemas (`User`, `Project`, `ShareLink`) | Enables persistent project management, cross-device access, server-side search/filter/sort, and activity history. |
| **Authentication** | None (single shared browser) | JWT authentication + `bcryptjs` password hashing + strict owner-based authorization | Protects private client project briefs so only the project owner can view, edit, delete, or share them. |
| **Client Collaboration** | Manual copy/paste of questions | Secure shareable links (`/clarify/:token`) with SHA-256 hashed tokens, expiry, revocation, and direct brief updates | Lets clients answer questions with zero login friction while keeping projects secure and automatically updating completeness. |
| **Completeness Scoring** | Simple client-side checkbox count | Server-side weighted 8-dimension evaluator that detects critical blockers & recommends next questions | Guarantees the score cannot be gamed and never falsely marks an incomplete brief as ready to build. |
| **Export** | Plain text copy | Clipboard copy, downloadable `.md` Markdown brief, and print-styled PDF export | Gives freelancers and agencies clean, client-ready deliverables directly from edited briefs. |
