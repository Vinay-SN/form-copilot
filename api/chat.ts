import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI } from "@google/genai";
import { FORM_FAQ_DOCUMENT } from "../src/Components/AIAssistant/faqKnowledge.js";

const MAX_QUESTION_LENGTH = 500;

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
    const error = validateQuestion(question);
    if (error) {
        return res.status(400).send(error);
    }
    const trimmedQuestion = String(question).trim();
    const prompt = `
        You are a helpful customer support assistant for this web form.
        Answer the user's question accurately, concisely, and professionally using ONLY the provided FAQ context below.
        If the answer cannot be found in the context, politely state that you can only help with questions related to the form guide.

        FAQ DOCUMENT:
        ${FORM_FAQ_DOCUMENT}

        User Question: "${trimmedQuestion}"
      `
    try {
        const responseStream = await ai.models.generateContentStream({
            model: geminiModel,
            contents: prompt,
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