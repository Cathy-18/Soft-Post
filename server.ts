import express from "express";
import "dotenv/config";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import { Filter } from "bad-words";
import path from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
const db = new Database("softpost.db");
const filter = new Filter();

// Initialize Supabase
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseKey = process.env.SUPABASE_KEY || "";

if (!supabaseUrl || !supabaseKey) {
  console.error("CRITICAL: SUPABASE_URL or SUPABASE_KEY is missing from environment variables.");
} else {
  console.log("Supabase environment variables detected.");
  console.log("URL:", supabaseUrl);
  console.log("Key Length:", supabaseKey.length);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Initialize Local Database (for vote tracking)
db.exec(`
  CREATE TABLE IF NOT EXISTS post_votes (
    post_id TEXT,
    ip_address TEXT,
    vote_type INTEGER, -- 1 for like, -1 for dislike
    PRIMARY KEY (post_id, ip_address)
  );
`);

app.use(express.json());

// Rate limiting map: ip -> last_post_time
const rateLimits = new Map<string, number>();
const RATE_LIMIT_MS = 3 * 60 * 1000; // 3 minutes

// API Routes
app.get("/api/posts", async (req, res) => {
  try {
    // We remove .order('created_at') because the column is missing in the user's table
    const { data, error } = await supabase
      .from('confessions')
      .select('*')
      .limit(50);

    if (error) throw error;

    // Map Supabase schema to frontend schema
    const posts = (data || []).map(p => ({
      // Fallback to confessiontext if id is missing or null
      id: (p.id !== undefined && p.id !== null) ? p.id : p.confessiontext,
      content: p.confessiontext || "",
      votes: p.like || 0,
      created_at: p.created_at || new Date().toISOString(),
      title: p.title || null,
      tag: p.tag || null,
      image_url: p.image_url || null,
      gradient: p.gradient || null
    }));

    res.json(posts);
  } catch (err: any) {
    console.error('Supabase fetch error object:', err);
    console.error('Supabase fetch error message:', err.message);
    // Return empty array to prevent frontend crash
    res.json([]);
  }
});

app.post("/api/posts", async (req, res) => {
  const { content } = req.body;
  const ip = req.ip || "unknown";

  // Rate limit check
  const now = Date.now();
  const lastPost = rateLimits.get(ip);
  if (lastPost && now - lastPost < RATE_LIMIT_MS) {
    return res.status(429).json({ error: "Please wait a few minutes before posting again." });
  }

  // Validation
  if (!content || content.length > 400) {
    return res.status(400).json({ error: "Content must be between 1 and 400 characters." });
  }

  // Profanity check
  if (filter.isProfane(content)) {
    return res.status(400).json({ error: "Please use softer language." });
  }

  try {
    console.log('Attempting Supabase insert into "confessions" table...');
    const { data, error, status, statusText } = await supabase
      .from('confessions')
      .insert([
        { 
          confessiontext: content, 
          like: 0
        }
      ])
      .select();

    if (error) {
      console.error('Supabase Error Details:', error);
      console.error('Error Message:', error.message);
      console.error('Error Details:', error.details);
      console.error('Error Hint:', error.hint);
      console.error('Error Code:', error.code);
      throw error;
    }

    if (!data || data.length === 0) {
      console.warn('Supabase insert succeeded but returned no data. This might be due to RLS policies.');
      // Create a dummy response if data is missing but no error occurred
      const newPost = {
        id: Date.now(),
        content: content,
        votes: 0,
        created_at: new Date().toISOString()
      };
      rateLimits.set(ip, now);
      io.emit("new_post", newPost);
      return res.status(201).json(newPost);
    }

    const insertedRow = data[0];
    console.log('Supabase insert successful:', insertedRow.id);

    const newPost = {
      id: insertedRow.id,
      content: insertedRow.confessiontext,
      votes: insertedRow.like || 0,
      created_at: insertedRow.created_at || new Date().toISOString()
    };

    rateLimits.set(ip, now);
    io.emit("new_post", newPost);
    res.status(201).json(newPost);
  } catch (err: any) {
    console.error('Full Catch Error Object:', err);
    console.error('Full Catch Error Message:', err.message);
    console.error('Full Catch Error Stack:', err.stack);
    res.status(500).json({ 
      error: "Failed to create post in external database.",
      details: err.message || "Unknown error",
      code: err.code
    });
  }
});

app.post("/api/posts/vote", async (req, res) => {
  const { id, delta } = req.body; // id can be number or string, delta is 1 or -1
  const ip = req.ip || "unknown";

  if (!id) {
    return res.status(400).json({ error: "Post ID is required." });
  }

  if (delta !== 1 && delta !== -1) {
    return res.status(400).json({ error: "Invalid vote type." });
  }

  try {
    console.log(`Vote request for ID: "${id}" with delta: ${delta}`);
    
    // Check if user already voted (Local Check)
    const existingVote = db.prepare("SELECT vote_type FROM post_votes WHERE post_id = ? AND ip_address = ?").get(id, ip);
    
    if (existingVote) {
      return res.status(403).json({ error: "You have already voted on this post." });
    }

    // Update Supabase
    let post = null;
    let fetchError = null;
    let usedColumn = 'id';

    // 1. Try finding by 'id' column
    const idResult = await supabase
      .from('confessions')
      .select('like, confessiontext, id')
      .eq('id', id)
      .maybeSingle();
    
    if (idResult.error && idResult.error.code === '42703') {
      // Column 'id' does not exist, fall back to confessiontext
      console.log('Column "id" missing, trying "confessiontext"');
      const textResult = await supabase
        .from('confessions')
        .select('like, confessiontext')
        .eq('confessiontext', id)
        .maybeSingle();
      
      post = textResult.data;
      fetchError = textResult.error;
      usedColumn = 'confessiontext';
    } else if (!idResult.data) {
      // Column exists but no match by ID, try matching by confessiontext as a second chance
      console.log('No match by ID, trying "confessiontext" as fallback');
      const textResult = await supabase
        .from('confessions')
        .select('like, confessiontext, id')
        .eq('confessiontext', id)
        .maybeSingle();
      
      post = textResult.data;
      fetchError = textResult.error;
      usedColumn = post ? (post.id ? 'id' : 'confessiontext') : 'confessiontext';
    } else {
      post = idResult.data;
      fetchError = idResult.error;
    }

    if (fetchError) throw fetchError;
    
    if (!post) {
      console.error(`Post not found for identifier: ${id}`);
      return res.status(404).json({ error: "Post not found in database. The post might have been deleted or the ID is invalid." });
    }

    const newLikes = (post.like || 0) + delta;
    const identifierValue = usedColumn === 'id' ? (post.id || id) : post.confessiontext;

    console.log(`Updating post using ${usedColumn} = ${identifierValue}`);

    const updateResult = await supabase
      .from('confessions')
      .update({ like: newLikes })
      .eq(usedColumn, identifierValue);

    if (updateResult.error) throw updateResult.error;

    // Record the vote locally ONLY after Supabase success
    db.prepare("INSERT INTO post_votes (post_id, ip_address, vote_type) VALUES (?, ?, ?)").run(id, ip, delta);
    
    io.emit("post_updated", { id, delta, type: 'vote' });
    res.json({ success: true });
  } catch (err: any) {
    console.error('Supabase vote error object:', err);
    console.error('Supabase vote error message:', err.message);
    res.status(500).json({ error: "Failed to vote in external database. " + (err.message || "") });
  }
});

// JSON 404 for API routes
app.all("/api/*", (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler for API
app.use("/api", (err: any, req: any, res: any, next: any) => {
  console.error("Global API Error:", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
    details: process.env.NODE_ENV === "development" ? err.stack : undefined
  });
});

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, "0.0.0.0", async () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    
    // Supabase Health Check
    try {
      const { data, error } = await supabase.from('confessions').select('count', { count: 'exact', head: true });
      if (error) {
        console.error('Supabase Connection Warning:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
      } else {
        console.log('Supabase Connection Successful. Table "confessions" found.');
      }
    } catch (e) {
      console.error('Supabase Connection Failed:', e);
    }
  });
}

startServer();
