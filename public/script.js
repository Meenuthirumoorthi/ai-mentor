// ===============================
// script.js - Frontend Logic (robust)
// ===============================

// Detect backend port (if running via Express on 5000)
const API_BASE = window.location.origin.includes("5000")
  ? ""
  : "http://localhost:5000";

// Small helper for GET-only JSON
async function fetchJSON(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

// Safe DOM helper
function byId(id) {
  const el = document.getElementById(id);
  if (!el) console.error(`❌ Missing element with id="${id}" in HTML`);
  return el;
}

// ===============================
// Chatbot
// ===============================
let lastTopic = null;

async function sendMessage() {
  const inputField = byId("user-input");
  const chatWindow = byId("chat-window");
  if (!inputField || !chatWindow) return;

  const userText = inputField.value.trim();
  if (!userText) return;

  // Show user msg
  const userMsg = document.createElement("div");
  userMsg.className = "message user";
  userMsg.innerText = userText;
  chatWindow.appendChild(userMsg);

  inputField.value = "";

  // Bot response
  setTimeout(async () => {
    const botMsg = document.createElement("div");
    botMsg.className = "message bot";
    botMsg.innerText = await getBotResponse(userText);
    chatWindow.appendChild(botMsg);
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }, 600);
}

async function getBotResponse(input) {
  try {
    const response = await fetch(`${API_BASE}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: input }),
    });
    const data = await response.json();

    let reply = data.reply || "❌ Sorry, I couldn’t generate an answer.";

    const topicMatch = reply.match(/(?:Unit|Topic)\s+\d+:?\s*([A-Za-z0-9 ,]+)/i);
    if (topicMatch) lastTopic = { topic: topicMatch[1].trim() };

    if (
      (input.toLowerCase().includes("more") ||
        input.toLowerCase().includes("explain more")) &&
      lastTopic
    ) {
      reply += `\n\n🔎 Extra note on *${lastTopic.topic}*: Real-world examples make it easier to remember.`;
    }

    return reply;
  } catch (error) {
    console.error("❌ Error in getBotResponse:", error);
    return "⚠️ Oops! My server is not responding. Please try again later.";
  }
}

// ===============================
// Faculty
// ===============================
async function loadFaculty() {
  try {
    const data = await fetchJSON("/api/faculty");
    const tableBody = byId("faculty-table");
    if (!tableBody) return;

    tableBody.innerHTML = "";

    const list = Array.isArray(data.faculty)
      ? data.faculty
      : Array.isArray(data?.faculty?.faculty)
      ? data.faculty.faculty
      : [];

    list.forEach(f => {
      tableBody.innerHTML += `
        <tr>
          <td>${f.subject || "-"}</td>
          <td>${f.name || "-"}</td>
          <td>${f.designation || "-"}</td>
          <td>${f.type || "-"}</td>
        </tr>`;
    });
  } catch (err) {
    console.error("❌ Faculty fetch error:", err);
    byId("faculty-table").innerHTML =
      '<tr><td colspan="4">Error loading faculty.</td></tr>';
  }
}

// ===============================
// Timetable
// ===============================
async function loadTimetable() {
  try {
    const data = await fetchJSON("/api/timetable");
    const timetableHead = byId("timetable-head");
    const timetableBody = byId("timetable-body");
    if (!timetableHead || !timetableBody) return;

    timetableHead.innerHTML = "";
    timetableBody.innerHTML = "";

    const tt = data.timetable ? data.timetable : data;

    let headerRow = "<tr><th>Day</th>";
    (tt.periods || []).forEach(p => {
      headerRow += `<th>Period ${p.period}<br><small>${p.time}</small></th>`;
    });
    headerRow += "</tr>";
    timetableHead.innerHTML = headerRow;

    for (const [day, subjects] of Object.entries(tt.timetable || {})) {
      let row = `<tr><td><b>${day}</b></td>`;
      (subjects || []).forEach(sub => {
        const isLab = sub && sub.toUpperCase().includes("LAB");
        row += `<td class="${isLab ? "lab" : ""}">${sub || "-"}</td>`;
      });
      row += "</tr>";
      timetableBody.innerHTML += row;
    }
  } catch (err) {
    console.error("❌ Timetable fetch error:", err);
    byId("timetable-body").innerHTML =
      "<tr><td colspan='8'>Error loading timetable.</td></tr>";
  }
}

// ===============================
// Notices
// ===============================
async function loadNotices() {
  try {
    const data = await fetchJSON("/api/notices");
    const noticeList = byId("notice-list");
    if (!noticeList) return;

    noticeList.innerHTML = "";

    const list = Array.isArray(data.notices) ? data.notices : data;

    let html = "<ul>";
    list.forEach(n => {
      html += `<li>${(n.date || "").toString()} - ${n.message || n.text || "-"}</li>`;
    });
    html += "</ul>";
    noticeList.innerHTML = html;
  } catch (err) {
    console.error("❌ Notices fetch error:", err);
    byId("notice-list").textContent = "Error loading notices.";
  }
}

// ===============================
// Internships
// ===============================
async function loadInternships() {
  try {
    const data = await fetchJSON("/api/internships");
    const container = byId("internship-list");
    if (!container) return;

    container.innerHTML = "";

    const list = Array.isArray(data.internships) ? data.internships : data;

    list.forEach(intern => {
      container.innerHTML += `
        <p>
          <b>${intern.company || "-"}</b> — ${intern.role || "-"} (${intern.duration || "-"})
          ${intern.link ? ` <a href="${intern.link}" target="_blank">Apply</a>` : ""}
        </p>`;
    });
  } catch (err) {
    console.error("❌ Internships fetch error:", err);
    byId("internship-list").textContent = "Error loading internships.";
  }
}

// ===============================
// Projects
// ===============================
async function loadProjects() {
  try {
    const data = await fetchJSON("/api/projects");
    const container = byId("project-list");
    if (!container) return;

    container.innerHTML = "";

    const list = Array.isArray(data.projects) ? data.projects : data;

    list.forEach(proj => {
      const skills = Array.isArray(proj.skills) ? proj.skills.join(", ") : "-";
      container.innerHTML += `
        <p><b>${proj.title || "-"}</b> — Skills: ${skills}</p>`;
    });
  } catch (err) {
    console.error("❌ Projects fetch error:", err);
    byId("project-list").textContent = "Error loading projects.";
  }
}

// ===============================
// Practice Quiz
// ===============================
async function loadPractice(topic = "AI") {
  try {
    const res = await fetch(`${API_BASE}/api/practice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
    });
    const data = await res.json();
    const quizContainer = byId("quiz-container");
    if (!quizContainer) return;

    quizContainer.innerHTML = "";

    if (data.questions && Array.isArray(data.questions)) {
      data.questions.forEach((q, idx) => {
        let block = `<div class="quiz-question">
          <p><b>Q${idx + 1}:</b> ${q.question}</p>
          <ul>`;
        q.options.forEach(opt => {
          block += `<li>${opt}</li>`;
        });
        block += `</ul><p><i>Answer: ${q.answer}</i></p></div>`;
        quizContainer.innerHTML += block;
      });
    } else {
      quizContainer.innerHTML = "⚠️ No quiz questions found.";
    }
  } catch (err) {
    console.error("❌ Practice quiz error:", err);
    byId("quiz-container").textContent = "Error loading quiz.";
  }
}

// ===============================
// Init
// ===============================
window.addEventListener("DOMContentLoaded", () => {
  loadFaculty();
  loadTimetable();
  loadNotices();
  loadInternships();
  loadProjects();
  loadPractice("AI"); // Default quiz topic
});

// ===============================
// Send on Enter
// ===============================
const userInput = document.getElementById("user-input");
if (userInput) {
  userInput.addEventListener("keypress", e => {
    if (e.key === "Enter") sendMessage();
  });
}
