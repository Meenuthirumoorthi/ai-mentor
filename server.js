// ===============================
// server.js - AI Academic Assistant + Login (SQLite)
// ===============================

require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const OpenAI = require("openai");
const { exec } = require("child_process");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcrypt");

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public"));

// ===================================
// SQLite Database Setup
// ===================================
const db = new sqlite3.Database("./ai_mentor.db", (err) => {
  if (err) console.error("❌ Error opening DB:", err);
  else console.log("✅ SQLite Database connected");
});

// Create students table if not exists
db.run(`CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE,
  password TEXT
)`);

// Insert sample student only if not exists
const sampleUsername = "student1";
const samplePassword = "password123"; // plain password
const saltRounds = 10;

db.get("SELECT * FROM students WHERE username = ?", [sampleUsername], (err, row) => {
  if (!row) {
    bcrypt.hash(samplePassword, saltRounds, (err, hash) => {
      if (err) throw err;
      db.run("INSERT INTO students (username, password) VALUES (?, ?)", [sampleUsername, hash], () => {
        console.log("👤 Sample student created: username=student1, password=password123");
      });
    });
  }
});

// ===================================
// API Keys Setup
// ===================================
const genAI = process.env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// ===================================
// Unified AI Function
// ===================================
async function generateWithAI(prompt, expectJSON = false) {
  if (genAI) {
    try {
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });
      const result = await model.generateContent(prompt);
      let text = result.response.text();
      return expectJSON ? JSON.parse(text) : text;
    } catch (err) {
      console.warn("⚠️ Gemini failed, falling back to OpenAI:", err.message);
    }
  }

  if (openai) {
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
      });
      const text = completion.choices[0].message.content;
      return expectJSON ? JSON.parse(text) : text;
    } catch (err) {
      console.error("❌ OpenAI failed:", err.message);
    }
  }

  return expectJSON ? [] : "⚠️ AI service unavailable. Please try again later.";
}

// ===================================
// JSON Loader
// ===================================
function loadJSON(filename) {
  try {
    const filepath = path.join(__dirname, "public", filename);
    const data = fs.readFileSync(filepath, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error(`❌ Error reading ${filename}:`, err.message);
    return null;
  }
}

// ===================================
// AUTH: Register & Login
// ===================================
app.post("/register", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "Username & password required" });

  const hashedPass = await bcrypt.hash(password, 10);
  db.run(
    "INSERT INTO students (username, password) VALUES (?, ?)",
    [username, hashedPass],
    function (err) {
      if (err) return res.status(400).json({ error: "User already exists" });
      res.json({ message: "✅ Student registered!" });
    }
  );
});

app.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "Username & password required" });

  db.get(
    "SELECT * FROM students WHERE username = ?",
    [username],
    async (err, row) => {
      if (err) return res.status(500).json({ error: "DB error" });
      if (!row) return res.status(401).json({ error: "Invalid username" });

      const valid = await bcrypt.compare(password, row.password);
      if (!valid) return res.status(401).json({ error: "Invalid password" });

      res.json({ message: "✅ Login successful!" });
    }
  );
});

// ===================================
// Chatbot + APIs
// ===================================
app.post("/ask", async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: "Message is required" });

    const syllabus = loadJSON("syllabus.json");
    const context = syllabus
      ? `Here is the syllabus context: ${JSON.stringify(syllabus)}`
      : "No syllabus context available.";

    const prompt = `You are a helpful academic assistant. Use this context if relevant:\n${context}\n\nUser: ${message}`;
    const reply = await generateWithAI(prompt);
    res.json({ reply });
  } catch {
    res.status(500).json({ error: "Server error in chatbot" });
  }
});

app.get("/api/faculty", (req, res) => {
  const data = loadJSON("faculty.json");
  data ? res.json({ faculty: data }) : res.status(500).json({ error: "Faculty not found" });
});

app.get("/api/timetable", (req, res) => {
  const data = loadJSON("timetable.json");
  data ? res.json({ timetable: data }) : res.status(500).json({ error: "Timetable not found" });
});

app.get("/api/notices", (req, res) => {
  const data = loadJSON("notices.json");
  data ? res.json({ notices: data }) : res.status(500).json({ error: "Notices not found" });
});

app.get("/api/internships", (req, res) => {
  const data = loadJSON("internships.json");
  data ? res.json({ internships: data }) : res.status(500).json({ error: "Internships not found" });
});

app.get("/api/projects", (req, res) => {
  const data = loadJSON("projects.json");
  data ? res.json({ projects: data }) : res.status(500).json({ error: "Projects not found" });
});

// ===================================
// Academic Assistant Features
// ===================================
app.post("/api/practice", async (req, res) => {
  try {
    const { topic } = req.body;
    if (!topic) return res.status(400).json({ error: "Topic is required" });

    const prompt = `Generate 5 multiple-choice questions (MCQs) on the topic "${topic}". 
Return only JSON array: 
[ { "question": "...", "options": ["A","B","C","D"], "answer": "B" } ]`;

    const questions = await generateWithAI(prompt, true);
    res.json({ questions });
  } catch (err) {
    console.error("❌ Practice Error:", err.message);
    res.status(500).json({ error: "Error generating practice questions" });
  }
});

app.post("/api/generate-code", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: "Coding request is required" });

    const aiPrompt = `Write clean, working Python code for this request:\n${prompt}\nExplain briefly.`;
    const reply = await generateWithAI(aiPrompt);
    res.json({ code: reply });
  } catch (err) {
    console.error("❌ Code Generator Error:", err.message);
    res.status(500).json({ error: "Error generating code" });
  }
});

app.post("/api/debug-code", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: "Code is required" });

    const aiPrompt = `Debug the following Python code, fix errors, and explain corrections:\n\n${code}`;
    const reply = await generateWithAI(aiPrompt);
    res.json({ fixedCode: reply });
  } catch (err) {
    console.error("❌ Debugger Error:", err.message);
    res.status(500).json({ error: "Error debugging code" });
  }
});

app.post("/api/run-code", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: "Code is required" });

    exec(`python -c "${code.replace(/"/g, '\\"')}"`, (error, stdout, stderr) => {
      if (error) {
        return res.status(200).json({ output: stderr, isError: true });
      }
      res.status(200).json({ output: stdout, isError: false });
    });
  } catch (err) {
    console.error("❌ Code Runner Error:", err.message);
    res.status(500).json({ error: "Error running code" });
  }
});

// ===================================
// Start Server
// ===================================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
