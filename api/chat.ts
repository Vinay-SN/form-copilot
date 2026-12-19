import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI } from "@google/genai";
import { FORM_FAQ_DOCUMENT } from "../src/Components/AIAssistant/faqKnowledge.js";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const MAX_QUESTION_LENGTH = 500;

const ratelimit = new Ratelimit({
    redis: new Redis({
        url: process.env.KV_REST_API_URL ?? "",
        token: process.env.KV_REST_API_TOKEN ?? "",
    }),
    limiter: Ratelimit.slidingWindow(10, "60 s"),
    prefix: "form-copilot",
});
async function rateLimitValidation(req: VercelRequest) {
    const header = req.headers["x-forwarded-for"];
    const raw = Array.isArray(header) ? header[0] : header;
    const ip = raw?.split(',')[0].trim();
    const clientIp = ip || "unknown";
    const { success, reset } = await ratelimit.limit(clientIp);
    const retryAfterSeconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
    return { allowed: success, retryAfterSeconds };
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
    const question = req.body?.question;
    if (!geminiModel) {
        return res.status(500).send("Server is not configured correctly")
    }
    if (req.method !== 'POST') {
        return res.status(405).send("method not allowed");
    }
    const { allowed, retryAfterSeconds } = await rateLimitValidation(req);
    if (!allowed) {
        res.setHeader("Retry-After", retryAfterSeconds.toString());
        return res.status(429).send(`Kindly try after ${retryAfterSeconds} seconds`);
    }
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