# Form Copilot 🤖

A React + TypeScript registration form with an **AI assistant** that answers questions about the form, using **only** a FAQ knowledge base. Answers stream in word by word, through a secure serverless API.

![Form Copilot screenshot](docs/screenshot.png)

## What it does

- A registration form with client-side validation (react-hook-form + Yup)
- A floating **"Ask Form Copilot"** chat drawer
- Questions are answered **only from the FAQ knowledge base**. Anything outside it gets a polite "I can only help with the form" reply.
- Answers **stream** into the chat as they are generated

## How it works

```
Browser (React) ──question──▶ /api/chat (Vercel serverless function) ──▶ Gemini
Browser (React) ◀──answer──── /api/chat ◀──────────────────────────────── Gemini
```

The browser never talks to the AI provider directly. The API key, the model name and the prompt all live on the server.

## Engineering highlights

- **No secrets in the browser:** the API key is only read server-side (`process.env`), never bundled into the frontend
- **Server-side validation:** empty, non-string or oversized questions are rejected with `400` before any AI call is made
- **Clear HTTP semantics:** `405` for wrong methods, `400` for bad input, `500` for configuration or upstream failures
- **Streaming responses:** the server writes each chunk as it arrives, and the client reads it with `ReadableStream` + `TextDecoder`
- **Performance:** response time reduced from over 2 minutes to under 1 second by timing each step, reading server logs and choosing a lighter model suited to the use case
- **Model is configurable** through an environment variable, with no code changes needed to switch

## Tech stack

React · TypeScript · Vite · SCSS Modules · react-hook-form · Yup · Google Gemini (`@google/genai`) · Vercel Serverless Functions

## Run it locally

**Prerequisites:** Node.js, a free [Gemini API key](https://aistudio.google.com/), and the Vercel CLI (`npm i -g vercel`).

```bash
git clone https://github.com/Vinay-SN/form-copilot.git
cd form-copilot
npm install
```

Create a `.env` file in the project root:

```
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-3.5-flash-lite
```

Start the app and the API together:

```bash
vercel dev
```

Then open http://localhost:3000.

> `.env` is git-ignored. Never commit API keys.

## Environment variables

| Name | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | API key for Google Gemini (server-side only) |
| `GEMINI_MODEL` | Model to use, e.g. `gemini-3.5-flash-lite` |

## Roadmap

- [ ] Rate limiting per visitor
- [ ] Document upload, so non-technical users can update the knowledge base
- [ ] Retrieval (RAG): send only the relevant FAQ sections instead of the whole document
- [ ] Accessibility: screen-reader announcements for streamed answers, keyboard and focus handling
- [ ] Unit and end-to-end tests

## Note

The form and its FAQ are sample data for demonstration. Please don't enter real personal information.
