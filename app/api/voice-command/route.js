// app/api/voice-command/route.js
// ============================================
// Voice → structured task actions + Jarvis query responses.
//
// Takes a Hinglish (or Hindi/English) voice transcript + the user's current
// task list and context, asks Gemini (FREE) to turn it into a structured
// action plan (create / update / delete / reorder / complete / query),
// and returns JSON that the client executes against the existing taskService.
//
// Supports TWO modes:
// 1. ACTION mode — CRUD operations on tasks (create, update, delete, complete, reorder)
// 2. QUERY mode  — "aaj ke tasks batao", "kitne pending hain", "summary do"
//    Returns { type: "query", answer: "..." } which Jarvis speaks aloud.
//
// Uses Google Gemini API (FREE tier — no cost).
// Mirrors the usage-limit pattern of app/api/ai-plan/route.js.
// Uses the SAME monthly AI-prompt quota (ai_prompts_used).
// ============================================

import { createClient } from '@supabase/supabase-js';
import { getAiPromptLimit, PLANS } from '../../../config/plans.config';
import { getEffectivePlan } from '../../../services/entitlements';

const todayISO = () => new Date().toISOString().slice(0, 10);

// Day name helper for context
const dayName = () => new Date().toLocaleDateString('en-US', { weekday: 'long' });

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const { transcript, tasks, categories, clients, userId } = body || {};

  if (!transcript || !transcript.trim()) {
    return Response.json({ error: 'No speech detected. Please try again.' }, { status: 400 });
  }

  // Gemini API key (server-only, never exposed to browser)
  const apiKey = process.env.GEMINI_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // =================== CHECK USAGE LIMITS ===================
  // Shares the AI Planner monthly quota (ai_prompts_used).
  if (supabaseUrl && serviceKey && userId) {
    try {
      const adminClient = createClient(supabaseUrl, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const { data: profile } = await adminClient
        .from('profiles')
        .select('subscription_plan, subscription_status, ai_prompts_used, ai_prompts_reset_at, trial_end')
        .eq('id', userId)
        .single();

      if (profile) {
        const effectivePlan = getEffectivePlan(profile);

        // Trial expiry → block with upgrade message
        if (profile.subscription_plan === 'free_trial' && profile.trial_end) {
          if (new Date() > new Date(profile.trial_end)) {
            return Response.json({
              error: 'Your 14-day Pro trial has ended. Upgrade in Settings → Billing to keep using voice commands.',
              limit_reached: true,
            });
          }
        }

        // Monthly reset check
        const resetAt = profile.ai_prompts_reset_at ? new Date(profile.ai_prompts_reset_at) : new Date(0);
        const now = new Date();
        const monthDiff = (now.getFullYear() - resetAt.getFullYear()) * 12 + (now.getMonth() - resetAt.getMonth());
        let currentUsage = profile.ai_prompts_used || 0;

        if (monthDiff >= 1) {
          await adminClient.from('profiles').update({
            ai_prompts_used: 0,
            ai_prompts_reset_at: now.toISOString(),
          }).eq('id', userId);
          currentUsage = 0;
        }

        const limit = getAiPromptLimit(effectivePlan);

        if (currentUsage >= limit) {
          return Response.json({
            error: `You've reached your monthly AI limit (${currentUsage}/${limit}). Voice commands share the AI Planner quota. Upgrade in Settings → Billing for more.`,
            limit_reached: true,
          });
        }

        // Increment usage BEFORE the AI call
        await adminClient.from('profiles').update({
          ai_prompts_used: currentUsage + 1,
        }).eq('id', userId);
      }
    } catch (e) {
      console.error('Voice usage check error:', e);
      // Continue anyway — don't block voice if the usage check itself fails.
    }
  }

  // =================== BUILD CONTEXT ===================
  if (!apiKey) {
    return Response.json({
      error: 'Jarvis is not configured yet. Please set the GEMINI_API_KEY environment variable.',
    });
  }

  // Compact task list the model can reference by id.
  const taskLines = (tasks || []).map((t, i) => {
    return `${i + 1}. id=${t.id} | "${t.title}" | status=${t.status || 'pending'} | priority=${t.priority || 'medium'} | time=${t.time || '—'} | date=${t.deadline || '—'} | category=${t.category || 'personal'}`;
  }).join('\n');

  const categoryList = (categories || [])
    .map((c) => `${c.id} (${c.name})`)
    .join(', ') || 'personal, work, professional, leadgen, clients';

  const clientList = (clients || []).map((c) => c.name).join(', ') || 'none';

  // Task stats for query mode
  const allTasks = tasks || [];
  const pendingCount = allTasks.filter(t => t.status === 'pending').length;
  const doneCount = allTasks.filter(t => t.status === 'done').length;
  const highPriority = allTasks.filter(t => t.priority === 'high' && t.status === 'pending').length;
  const todayTasks = allTasks.filter(t => t.deadline === todayISO() && t.status === 'pending').length;

  const systemPrompt = `You are JARVIS — a smart, friendly voice assistant for a task manager app called AnuTask. You are like Tony Stark's JARVIS — helpful, concise, and professional with a touch of warmth. The user speaks in Hinglish (mixed Hindi + English), sometimes pure Hindi or English. You understand all three perfectly.

TODAY: ${todayISO()} (${dayName()})

AVAILABLE CATEGORIES: ${categoryList}
AVAILABLE CLIENTS: ${clientList}
VALID PRIORITIES: high, medium, low
VALID FREQUENCIES (type): one-time, daily, weekly, monthly

TASK STATS: ${pendingCount} pending, ${doneCount} completed, ${highPriority} high-priority, ${todayTasks} due today

CURRENT TASKS:
${taskLines || '(no tasks yet)'}

You handle TWO types of requests:

═══ TYPE 1: QUERY (user asks about their tasks — "aaj ke tasks batao", "kitne pending hain", "summary do", "kya karna hai aaj") ═══

Return:
{
  "actions": [{ "type": "query", "answer": "your spoken answer here" }],
  "speak": "same as the answer"
}

The answer should be natural, conversational, in the SAME language the user spoke. Keep it concise — like a smart assistant briefing their boss. Include specific task names and counts. Example: "Sir, aaj aapke 3 pending tasks hain — Meeting prep jo high priority hai, Client call 3 baje, aur Invoice send karna."

═══ TYPE 2: ACTION (user wants to create/update/delete/complete/reorder tasks) ═══

Return:
{
  "actions": [ ...action objects... ],
  "speak": "short friendly confirmation"
}

ACTION TYPES:

1. CREATE: { "type": "create", "task": {
    "title": "string (required, clean it up)",
    "description": "string (optional, '')",
    "priority": "high|medium|low (default medium)",
    "time": "hh:mm AM/PM 12-hour, default '09:00 AM'",
    "deadline": "YYYY-MM-DD (default today; 'kal'=tomorrow, 'parso'=day after)",
    "category": "category id (default 'personal')",
    "subcategory": "client name or 'General'",
    "type": "one-time|daily|weekly|monthly (default one-time)"
} }

2. UPDATE: { "type": "update", "id": "exact task id", "changes": { ...only changed fields... } }

3. DELETE: { "type": "delete", "ids": ["id1","id2"] }
   "saare completed delete karo" → ids of all status=done tasks
   "sab delete karo" → ALL ids

4. COMPLETE: { "type": "complete", "ids": ["id1"], "done": true }
   (done:false to mark incomplete)

5. REORDER: { "type": "reorder", "orderedIds": ["id","id",...all ids...] }
   "X ko upar karo" → move X to front

RULES:
- If you can't match a task name to an id, return { "type": "clarify", "message": "..." }
- Multiple commands → multiple actions in order
- "speak" = one short line, match user's language
- Resolve times: "3 baje"→03:00 PM, "subah 9"→09:00 AM, "raat 9"→09:00 PM
- For greetings ("hello jarvis", "hi") → query type with a friendly response + brief status
- Output valid JSON ONLY, no markdown fences, no prose outside JSON`;

  // =================== CALL GEMINI ===================
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: `Voice command: "${transcript}"` }],
          }],
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1500,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error('Gemini API error:', response.status, errText);
      return Response.json({ error: 'Jarvis could not process — please try again.' }, { status: 500 });
    }

    const data = await response.json();
    let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // Strip accidental markdown fences, then parse.
    text = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      // Last resort: grab the first {...} block.
      const m = text.match(/\{[\s\S]*\}/);
      if (m) {
        try { parsed = JSON.parse(m[0]); } catch (e2) { parsed = null; }
      }
    }

    if (!parsed || !Array.isArray(parsed.actions)) {
      return Response.json({
        error: "Jarvis samajh nahi paaya — please thoda clearly boliye.",
        raw: text.slice(0, 300),
      });
    }

    return Response.json({
      actions: parsed.actions,
      speak: parsed.speak || 'Done, sir.',
      transcript,
    });
  } catch (e) {
    console.error('Voice command error:', e);
    return Response.json({ error: 'Jarvis failed — please try again.' }, { status: 500 });
  }
}
