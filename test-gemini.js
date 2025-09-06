import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error("❌ No GEMINI_API_KEY set in environment");
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(API_KEY);

async function run() {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: "Say hello world" }] }]
    });
    console.log("✅ Gemini reply:", result.response.text());
  } catch (err) {
    console.error("❌ Gemini error:", err.message);
  }
}

run();
