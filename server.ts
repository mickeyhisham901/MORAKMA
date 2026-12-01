import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { createDemoWorkspace, createEmptyWorkspace } from './src/utils/demoData.ts';
import { calculatePlanFeasibility, getTodayISO } from './src/utils/planner.ts';
import type { WorkspaceData } from './src/types/morakma.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'morakma_store.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface StoreSchema {
  users: Record<string, StoredUser>;
  emailIndex: Record<string, string>;
  workspaces: Record<string, WorkspaceData>;
}

function ensureStore(): StoreSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreSchema = { users: {}, emailIndex: {}, workspaces: {} };
    writeStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreSchema;
    return {
      users: parsed.users || {},
      emailIndex: parsed.emailIndex || {},
      workspaces: parsed.workspaces || {},
    };
  } catch {
    return { users: {}, emailIndex: {}, workspaces: {} };
  }
}

function writeStore(store: StoreSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derivedBuf.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, keyBuf);
}

function signToken(userId: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 14; // 14 days
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { uid: string } | null {
  try {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { uid: string; exp: number };
    if (!decoded.uid || Date.now() > decoded.exp) return null;
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      result[k] = v;
    }
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `morakma_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 14}`,
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    'morakma_session=',
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

interface AuthedRequest extends Request {
  userId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookies(req);
    token = cookies.morakma_session || null;
    if (token && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const xReq = req.headers['x-requested-with'];
      if (xReq !== 'MORAKMA') {
        res.status(403).json({ error: 'Missing required CSRF header' });
        return;
      }
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const verified = verifyToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }

  req.userId = verified.uid;
  next();
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Ensure demo account exists cleanly in store on first boot
  const bootStore = ensureStore();
  if (!bootStore.users['demo_youssef']) {
    const demoWs = createDemoWorkspace();
    bootStore.users['demo_youssef'] = {
      id: 'demo_youssef',
      name: demoWs.profile.name,
      email: demoWs.profile.email,
      passwordHash: hashPassword('Morakma2026!'),
      createdAt: new Date().toISOString(),
    };
    bootStore.emailIndex[demoWs.profile.email.toLowerCase()] = 'demo_youssef';
    bootStore.workspaces['demo_youssef'] = demoWs;
    writeStore(bootStore);
  }

  // --- Auth Routes ---
  app.post('/api/auth/register', (req, res) => {
    const { name, email, password, language } = req.body ?? {};
    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Name, email, and password are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (!cleanName || !cleanEmail.includes('@') || password.length < 6) {
      res.status(400).json({ error: 'Please enter a valid name, email, and password (min 6 characters).' });
      return;
    }

    const store = ensureStore();
    if (store.emailIndex[cleanEmail]) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = `usr_${crypto.randomBytes(8).toString('hex')}`;
    store.users[userId] = {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    store.emailIndex[cleanEmail] = userId;
    const initialLang = language === 'en' ? 'en' : 'ar';
    const workspace = createEmptyWorkspace(cleanName, cleanEmail, userId, initialLang);
    store.workspaces[userId] = workspace;
    writeStore(store);

    const token = signToken(userId);
    setSessionCookie(req, res, token);
    res.json({ token, workspace });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const store = ensureStore();
    const userId = store.emailIndex[cleanEmail];
    const user = userId ? store.users[userId] : null;
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const workspace = store.workspaces[user.id] || createEmptyWorkspace(user.name, user.email, user.id);
    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.json({ token, workspace });
  });

  app.post('/api/auth/demo', (req, res) => {
    const store = ensureStore();
    const userId = 'demo_youssef';
    if (!store.workspaces[userId]) {
      store.workspaces[userId] = createDemoWorkspace();
      writeStore(store);
    } else if (store.workspaces[userId].profile.name === 'يوسف أحمد') {
      store.workspaces[userId].profile.name = 'محمد أحمد';
      store.workspaces[userId].profile.email = 'mohamed@student.edu';
      writeStore(store);
    }
    const token = signToken(userId);
    setSessionCookie(req, res, token);
    res.json({ token, workspace: store.workspaces[userId] });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const { email, newPassword } = req.body ?? {};
    if (typeof email !== 'string' || typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid email and new password (min 6 characters) are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const store = ensureStore();
    const userId = store.emailIndex[cleanEmail];
    if (!userId || !store.users[userId]) {
      res.status(404).json({ error: 'No account found with this email address.' });
      return;
    }
    if (userId === 'demo_youssef') {
      res.status(403).json({ error: 'Demo account password cannot be changed.' });
      return;
    }
    store.users[userId].passwordHash = hashPassword(newPassword);
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid current and new passwords (min 6 characters) are required.' });
      return;
    }
    const store = ensureStore();
    const user = store.users[req.userId!];
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.delete('/api/auth/account', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const userId = req.userId!;
    const user = store.users[userId];
    if (!user) {
      clearSessionCookie(req, res);
      res.status(404).json({ error: 'User account not found' });
      return;
    }

    if (userId === 'demo_youssef') {
      store.workspaces[userId] = createDemoWorkspace();
      writeStore(store);
      clearSessionCookie(req, res);
      res.json({ ok: true });
      return;
    }

    const emailKey = user.email.trim().toLowerCase();
    delete store.emailIndex[emailKey];
    delete store.users[userId];
    delete store.workspaces[userId];
    writeStore(store);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const user = store.users[req.userId!];
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const workspace = store.workspaces[user.id] || createEmptyWorkspace(user.name, user.email, user.id);
    res.json({ workspace });
  });

  // --- Workspace Persistence ---
  app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    const store = ensureStore();
    const workspace = store.workspaces[req.userId!];
    if (!workspace) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }
    res.json({ workspace });
  });

  app.put('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    const { workspace } = req.body ?? {};
    if (!workspace || typeof workspace !== 'object' || !workspace.profile) {
      res.status(400).json({ error: 'Invalid workspace payload' });
      return;
    }
    // Enforce server-side ownership: cannot spoof profile.id
    workspace.profile.id = req.userId!;
    const store = ensureStore();
    store.workspaces[req.userId!] = workspace as WorkspaceData;
    writeStore(store);
    res.json({ ok: true });
  });

  // --- AI Routes (Server-Side @google/genai gemini-4-hydrogen) ---
  app.post('/api/ai/analyze-plan', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const store = ensureStore();
      const ws = (req.body?.workspace as WorkspaceData | undefined) || store.workspaces[req.userId!];
      if (!ws) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      const lang = ws.settings?.language || 'ar';
      const feas = calculatePlanFeasibility(ws.lessons, ws.availability, ws.externalClasses, getTodayISO());

      const ai = getAiClient();
      const prompt = `You are MORAKMA (مُراكمة), a calm, realistic, encouraging student study planner AI.
Language to respond in: ${lang === 'ar' ? 'Arabic (natural, warm, concise)' : 'English (natural, warm, concise)'}.
Student: ${ws.profile.name}, Stage: ${ws.profile.academicStage}.
Calculated metrics (DO NOT invent different numbers, use these exact figures):
- Total lessons: ${feas.totalLessons}, Completed: ${feas.completedLessons} (${feas.completionPct}%)
- Remaining hours needed: ${feas.totalRemainingHours} hrs (Study: ${feas.studyHoursNeeded}h, Practice: ${feas.practiceHoursNeeded}h, Revision: ${feas.revisionHoursNeeded}h)
- Days left until ${ws.availability.planEndDate}: ${feas.daysLeft} days (${feas.availableStudyDays} active study days, rest day protected)
- Current daily target: ${ws.availability.dailyStudyHours} hrs/day -> Total available capacity: ${feas.totalAvailableHours} hrs
- Recommended daily pace: ${feas.recommendedDailyHours} hrs/day
- Deficit: ${feas.deficitHours} hrs (${feas.isFeasible ? 'Feasible' : 'Deficit exists - be honest and realistic'})
- External classes count: ${ws.externalClasses.length}

Write a short 2-3 sentence study plan analysis and a 1-sentence daily schedule banner note.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              planAnalysis: { type: Type.STRING, description: '2-3 sentence realistic analysis and advice.' },
              dailyNote: { type: Type.STRING, description: '1-sentence calm note for the home banner.' },
            },
            required: ['planAnalysis', 'dailyNote'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ feasibility: feas, ...parsed });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI plan analysis failed';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/analyze-exam', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { exam, workspace } = req.body ?? {};
      const store = ensureStore();
      const ws = (workspace as WorkspaceData | undefined) || store.workspaces[req.userId!];
      if (!ws || !exam) {
        res.status(400).json({ error: 'Exam and workspace context required' });
        return;
      }

      const lang = ws.settings?.language || 'ar';
      const pct = Math.round((exam.score / Math.max(1, exam.maxScore)) * 100);
      const coveredLessons = ws.lessons.filter((l) => exam.lessonIds?.includes(l.id));
      const pastExams = ws.exams.filter((e) => e.subjectId === exam.subjectId).slice(0, 4);

      const ai = getAiClient();
      const prompt = `You are MORAKMA AI analyzing a student's exam result.
Respond in ${lang === 'ar' ? 'Arabic' : 'English'}.
Subject: ${exam.subjectName}
Score: ${exam.score}/${exam.maxScore} (${pct}%)
Covered lessons & student's self-rating: ${JSON.stringify(
        coveredLessons.map((l) => ({ title: l.title, difficulty: l.difficulty, understanding: l.understanding }))
      )}
Lesson names: ${JSON.stringify(exam.lessonNames || [])}
Individual lesson scores (if any): ${JSON.stringify(exam.lessonScores || {})}
Recent past exams in this subject: ${JSON.stringify(pastExams.map((e) => ({ date: e.date, score: `${e.score}/${e.maxScore}` })))}

Analyze the result concisely in 2-3 sentences, compare with past trend if available, and determine whether an extra revision session should be scheduled.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analysis: { type: Type.STRING },
              needsExtraRevision: { type: Type.BOOLEAN },
              suggestedLessonTitle: { type: Type.STRING },
              suggestedDurationMinutes: { type: Type.INTEGER },
              suggestedDaysFromNow: { type: Type.INTEGER },
            },
            required: ['analysis', 'needsExtraRevision', 'suggestedLessonTitle', 'suggestedDurationMinutes', 'suggestedDaysFromNow'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI exam analysis failed';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { message, workspace } = req.body ?? {};
      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message is required' });
        return;
      }

      const store = ensureStore();
      const ws = (workspace as WorkspaceData | undefined) || store.workspaces[req.userId!];
      if (!ws) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }

      const todayISO = getTodayISO();
      const lang = ws.settings?.language || 'ar';
      const feas = calculatePlanFeasibility(ws.lessons, ws.availability, ws.externalClasses, todayISO);
      const todayTasks = ws.sessions.filter((s) => s.date === todayISO);

      const contextSummary = {
        today: todayISO,
        studentName: ws.profile.name,
        stage: ws.profile.academicStage,
        streakDays: ws.profile.streakCount,
        backlogDays: ws.profile.backlogDaysCount,
        feasibility: feas,
        dailyStudyHours: ws.availability.dailyStudyHours,
        restDay: ws.availability.restDay,
        deadline: ws.availability.planEndDate,
        subjects: ws.subjects.map((s) => {
          const sl = ws.lessons.filter((l) => l.subjectId === s.id);
          return {
            name: s.name,
            totalLessons: sl.length,
            completedLessons: sl.filter((l) => l.completed).length,
            weakLessons: sl.filter((l) => l.understanding === 'needs_revision' || l.understanding === 'not_understood').map((l) => l.title),
          };
        }),
        todayTasks: todayTasks.map((t) => ({
          subject: t.subjectName,
          lesson: t.lessonTitle,
          type: t.type,
          time: `${t.startTime}-${t.endTime}`,
          completed: t.completed,
        })),
        externalClasses: ws.externalClasses,
        recentExams: ws.exams.slice(0, 5).map((e) => ({
          subject: e.subjectName,
          score: `${e.score}/${e.maxScore}`,
          date: e.date,
        })),
      };

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Student Data Context:\n${JSON.stringify(contextSummary)}\n\nRecent conversation:\n${ws.chatHistory
                  .slice(-6)
                  .map((m) => `${m.role}: ${m.text}`)
                  .join('\n')}\n\nStudent Question: ${message}`,
              },
            ],
          },
        ],
        config: {
          systemInstruction: `You are MORAKMA AI Assistant (مساعد مُراكمة الذكي), a practical, empathetic academic planner.
Always respond in ${lang === 'ar' ? 'Arabic' : 'English'}.
Reference the student's ACTUAL numbers, subjects, lessons, exams, external classes, and rest day from the context. Never give generic advice when specific data is available.
Be honest if time is insufficient and give realistic options.
If the student asks to adjust their schedule, prepare for an exam, handle backlog, or change daily hours, set hasProposal=true and provide a concrete proposal that asks for the student's approval before applying.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              hasProposal: { type: Type.BOOLEAN },
              proposalTitle: { type: Type.STRING },
              proposalDescription: { type: Type.STRING },
              actionType: {
                type: Type.STRING,
                description: 'One of: add_revision, reorganize_week, adjust_hours',
              },
              subjectName: { type: Type.STRING },
              lessonTitle: { type: Type.STRING },
              durationMinutes: { type: Type.INTEGER },
              newDailyHours: { type: Type.NUMBER },
            },
            required: ['reply', 'hasProposal'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI assistant error';
      res.status(500).json({ error: msg });
    }
  });

  // --- Vite / Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MORAKMA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MORAKMA server:', err);
  process.exit(1);
});
