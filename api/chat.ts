import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI } from "@google/genai";
import { FORM_FAQ_DOCUMENT } from "../src/Components/AIAssistant/faqKnowledge.js";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const MAX_QUESTION_LENGTH = 500;
const GLOBAL_KEY = "global";
const ENV = process.env.VERCEL_ENV ?? "local";

const readLimit = (name: string): number | null => {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value > 0 ? value : null;
};

const redis = new Redis({
    url: process.env.KV_REST_API_URL ?? "",
    token: process.env.KV_REST_API_TOKEN ?? "",
});

const createLimiters = () => {
    const perIp = readLimit("PER_IP_LIMIT_PER_MINUTE");
    const globalPerMinute = readLimit("GLOBAL_LIMIT_PER_MINUTE");
    const globalPerDay = readLimit("GLOBAL_LIMIT_PER_DAY");

    if (perIp === null || globalPerMinute === null || globalPerDay === null) {
        return null;
    }

    return {
        perIpLimit: new Ratelimit({
            redis,
            limiter: Ratelimit.slidingWindow(perIp, "60 s"),
            prefix: `form-copilot:${ENV}:ip`,
        }),
        globalLimitPerMinute: new Ratelimit({
            redis,
            limiter: Ratelimit.slidingWindow(globalPerMinute, "60 s"),
            prefix: `form-copilot:${ENV}:global-minute`,
        }),
        globalLimitPerDay: new Ratelimit({
            redis,
            limiter: Ratelimit.fixedWindow(globalPerDay, "1 d"),
            prefix: `form-copilot:${ENV}:global-day`,
        }),
    };
};
type Limiters = NonNullable<ReturnType<typeof createLimiters>>;

const limiters = createLimiters();

type RateLimitResult =
    | { allowed: true }
    | { allowed: false; status: number; message: string; retryAfterSeconds: number };

const secondsUntil = (resetMs: number) => Math.max(1, Math.ceil((resetMs - Date.now()) / 1000));
const getClientIp = (req: VercelRequest) => {
    const header = req.headers["x-forwarded-for"];
    const raw = Array.isArray(header) ? header[0] : header;
    const ip = raw?.split(',')[0].trim();
    const clientIp = ip || "unknown";
    return clientIp;
}
async function checkRateLimits(req: VercelRequest, limiters: Limiters): Promise<RateLimitResult> {
    const clientIp = getClientIp(req);
    const perIp = await limiters.perIpLimit.limit(clientIp);
    if (!perIp.success) {
        return {
            allowed: false,
            status: 429,
            message: "You're asking questions a little fast. Please try again in a moment.",
            retryAfterSeconds: secondsUntil(perIp.reset),
        };
    }

    const globalPerMinute = await limiters.globalLimitPerMinute.limit(GLOBAL_KEY);
    if (!globalPerMinute.success) {
        return {
            allowed: false,
            status: 503,
            message: 'The assistant is busy, please try again in a moment',
            retryAfterSeconds: secondsUntil(globalPerMinute.reset),
        }
    }

    const globalPerDay = await limiters.globalLimitPerDay.limit(GLOBAL_KEY);
    if (!globalPerDay.success) {
        return {
            allowed: false,
            status: 503,
            message: 'Thank you for visiting, unfortunately daily limit reached, please come back tomorrow',
            retryAfterSeconds: secondsUntil(globalPerDay.reset),
        }
    }

    return { allowed: true };
}
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const validateQuestion = (question: unknown): string | null => {
    if (typeof question !== 'string') {
        return 'Question must be a string';
    }
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
        return 'Please provide the question';
    }
    if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
        return `Question must be at most ${MAX_QUESTION_LENGTH} characters`;
    }
    return null;
}
export default async function handler(req: VercelRequest, res: VercelResponse) {
    const geminiModel = process.env.GEMINI_MODEL;
    if (!geminiModel || !limiters) {
        return res.status(500).send("Server is not configured correctly");
    }
    if (req.method !== 'POST') {
        return res.status(405).send("method not allowed");
    }
    const limit = await checkRateLimits(req, limiters);
    if (!limit.allowed) {
        res.setHeader("Retry-After", limit.retryAfterSeconds.toString());
        return res.status(limit.status).send(limit.message);
    }
    const question = req.body?.question;
    const error = validateQuestion(question);
    if (error) {
        return res.status(400).send(error);
    }
    const trimmedQuestion = String(question).trim();
    const prompt = `
        You are a helpful customer support assistant for this web form.
        Answer the user's question accurately, concisely, and professionally using ONLY the provided FAQ context below.
        If the answer cannot be found in the context, politely state that you can only help with questions related to the form guide.
        When the user asks about a form field, answer with:
        1. What it is
        2. What it looks like (the format, with an example)
        3. Where they can find it
        Use only the information in the FAQ document. If it doesn't contain one of
        these parts, leave that part out — never guess.
        Keep the answer to at most 4 sentences.
        Write the answer as natural sentences, without numbering.

        FAQ DOCUMENT:
        ${FORM_FAQ_DOCUMENT}

        User Question: "${trimmedQuestion}"
      `
    try {
        const responseStream = await ai.models.generateContentStream({
            model: geminiModel,
            contents: prompt,
            config: { temperature: 0.2 }
        });
        for await (const chunk of responseStream) {
            res.write(chunk.text ?? "");
        }
        res.end();
    } catch (err) {
        console.error("Gemini error:", err);
        if (res.headersSent) {
            return res.end();
        }
        return res.status(500).send("Sorry, the assistant is unavailable right now.");
    }
}