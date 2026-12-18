import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

// Server-side diagnostic only. Never paste API keys into this file.
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) {
  console.error("FAIL: GEMINI_API_KEY is missing.");
  process.exitCode = 1;
} else {
  const model = process.env.GEMINI_TEST_MODEL || "gemini-2.5-flash";
  console.log(`Testing Gemini connection with ${model}...`);
  try {
    const ai = new GoogleGenAI({ apiKey: key });
    const response = await ai.models.generateContent({
      model,
      contents: "Reply with only CONNECTED.",
      config: { maxOutputTokens: 16, temperature: 0 },
    });
    if (response.text?.trim()) {
      console.log("PASS: Gemini API accepted the request and returned text.");
    } else {
      console.error("FAIL: Gemini returned no text.");
      process.exitCode = 1;
    }
  } catch (err) {
    // Don't log the raw SDK error or request headers; protect key details.
    const status = Number(err?.status || err?.code);
    const message = String(err?.message || "");
    if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
      console.error("FAIL: Invalid API key or insufficient permission.");
    } else if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(message)) {
      console.error("FAIL: Quota or rate limit exceeded.");
    } else if (status === 404 || /NOT_FOUND/i.test(message)) {
      console.error("FAIL: Model unavailable. Check GEMINI_TEST_MODEL.");
    } else {
      console.error("FAIL: Gemini request failed. Check network and API configuration.");
    }
    process.exitCode = 1;
  }
}
