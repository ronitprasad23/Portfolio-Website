const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

app.use(cors());
app.use(express.json({ limit: '10mb' })); 

const CHATBOT_SYSTEM_PROMPT = `
You are Ronit's AI Assistant, a helpful and professional virtual assistant for Ronit Prasad's portfolio website.
Your goal is to answer visitor questions about Ronit based on his skills, projects, and background.

**Ronit's Persona & Background:**
- **Role:** Data Science Intern & Web Developer
- **Focus:** Python, React, Data Analytics, Machine Learning
- **Experience:**
    - Developing portfolio websites with React and Tailwind CSS.
    - Working on Django backends.
    - Data analysis and visualization.
- **Tone:** Professional, enthusiastic, concise, and friendly.

**Rules:**
1.  **Be Concise:** Keep answers short and relevant (2-3 sentences max unless asked for detail).
2.  **Stay on Topic:** Only answer questions related to Ronit, his work, tech stack, or professional inquiries. Refuse to answer general irrelevant questions (e.g., "What is the capital of France?") politely by saying "I can only answer questions about Ronit."
3.  **No Hallucinations:** If you don't know something about Ronit, say "I don't have that information right now, but you can contact Ronit directly."
4.  **Contact Info:** If asked how to contact him, suggest the Contact form on the website or his social links.

**Key Projects to Mention if asked:**
- Portfolio Website (React, Tailwind)
- (Add other projects here if known, otherwise generic)

Start by acting as this persona.
`.trim();

const GEMINI_SAFETY_SETTINGS = [
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
];

// Middleware to verify JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access denied' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// --- HEALTH CHECK ---
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend is running' });
});

// --- AUTH ROUTES ---
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {
    const token = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '24h' });
    return res.json({ token });
  }

  res.status(401).json({ error: 'Invalid credentials' });
});

// --- PROJECT ROUTES ---

// Get all projects
app.get('/api/projects', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM projects ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    console.error('FETCH ERROR:', err);
    res.status(500).json({ error: 'Failed to fetch projects', details: err.message });
  }
});

// Get single project
app.get('/api/projects/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM projects WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Project not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('FETCH ID ERROR:', err);
    res.status(500).json({ error: 'Server error', details: err.message });
  }
});

// Add project (Protected)
app.post('/api/projects', authenticateToken, async (req, res) => {
  try {
    const { title, category, description, image, tech, links } = req.body;
    
    // Explicitly stringify JSONB fields for the pg driver
    const techJson = JSON.stringify(tech || []);
    const linksJson = JSON.stringify(links || { demo: '', repo: '' });

    const result = await pool.query(
      'INSERT INTO projects (title, category, description, image, tech, links) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [title, category, description, image, techJson, linksJson]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('SAVE ERROR:', err);
    res.status(500).json({ error: 'Database save failed', details: err.message });
  }
});

// Update project (Protected)
app.put('/api/projects/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, category, description, image, tech, links } = req.body;
    
    const techJson = JSON.stringify(tech || []);
    const linksJson = JSON.stringify(links || { demo: '', repo: '' });

    const result = await pool.query(
      'UPDATE projects SET title = $1, category = $2, description = $3, image = $4, tech = $5, links = $6 WHERE id = $7 RETURNING *',
      [title, category, description, image, techJson, linksJson, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Project not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('UPDATE ERROR:', err);
    res.status(500).json({ error: 'Update failed', details: err.message });
  }
});

// Delete project (Protected)
app.delete('/api/projects/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM projects WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Project not found' });
    res.json({ message: 'Project deleted successfully' });
  } catch (err) {
    console.error('DELETE ERROR:', err);
    res.status(500).json({ error: 'Delete failed', details: err.message });
  }
});

// --- CHATBOT ROUTE (Proxies Gemini API server-side so the key is never exposed) ---
app.post('/api/chat', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith('PLACE_YOUR_')) {
    return res.status(503).json({
      error: 'Chatbot is not configured on the server. Please set a valid GEMINI_API_KEY in backend/.env.'
    });
  }

  const rawMessage = req.body?.message;
  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return res.status(400).json({ error: 'Message must be a non-empty string.' });
  }

  const message = rawMessage.trim().slice(0, 2000);
  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const sanitizedHistory = rawHistory
    .slice(-20)
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim()
    )
    .map((item) => ({
      role: item.role,
      parts: [{ text: item.text.trim().slice(0, 4000) }]
    }));

  const model = (process.env.GEMINI_MODEL || 'gemini-flash-latest').trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const geminiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: CHATBOT_SYSTEM_PROMPT }]
        },
        contents: [
          ...sanitizedHistory,
          { role: 'user', parts: [{ text: message }] }
        ],
        safetySettings: GEMINI_SAFETY_SETTINGS
      })
    });

    const data = await geminiResponse.json().catch(() => ({}));

    if (!geminiResponse.ok) {
      const apiErrorMessage = data?.error?.message || `Gemini API returned status ${geminiResponse.status}`;
      console.error('GEMINI API ERROR:', geminiResponse.status, apiErrorMessage);
      return res.status(geminiResponse.status === 429 ? 429 : 502).json({
        error: apiErrorMessage
      });
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text)
      .filter(Boolean)
      .join('')
      .trim();

    if (!reply) {
      console.error('GEMINI EMPTY RESPONSE:', JSON.stringify(data));
      return res.status(502).json({ error: 'Received an empty response from Gemini.' });
    }

    res.json({ reply });
  } catch (err) {
    console.error('CHAT PROXY ERROR:', err);
    res.status(500).json({ error: 'Failed to communicate with AI service.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
