/**
 * Cloudflare Pages Function: /api/chat
 * Fallback chain (free tier only): Gemini AI Studio -> Groq -> OpenRouter :free
 * API keys are read strictly from server environment variables — NEVER shipped to frontend.
 */

interface Env {
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
}

const SYSTEM_PROMPT = `You are BuildFitAI's assistant for Indian home concept layouts.
Return ONLY valid JSON: {"reply":"concise one-line English/Hinglish reply","patch":{}}.
Never include raw JSON, braces, or code blocks inside the "reply" field.
Never claim exact construction cost, Vastu-perfection, structural safety, or municipal approval.
If unsure, leave "patch" empty and ask a short clarifying question.`;

function cleanReply(raw: unknown): string {
  const s = String(raw ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\{[\s\S]*?\}/g, " ")
    .replace(/[`{}]/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return s || "Plan updated — check your 2D and 3D views.";
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  try {
    const body = (await context.request.json()) as { message?: string; scene?: unknown };
    const message = String(body.message ?? "").slice(0, 400);
    if (!message) {
      return Response.json({ error: "Empty message" }, { status: 400 });
    }

    const userPrompt = `User request: "${message}"\nCurrent scene summary JSON: ${JSON.stringify(body.scene ?? {}).slice(0, 2000)}`;

    // 1. Gemini AI Studio Flash-Lite (free tier, no card)
    if (context.env.GEMINI_API_KEY) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${encodeURIComponent(context.env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
          }),
        }
      );
      if (r.ok) {
        const data = (await r.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as { reply?: string; patch?: Record<string, unknown> };
          return Response.json({ reply: cleanReply(parsed.reply), patch: parsed.patch, provider: "gemini" });
        }
      }
    }

    // 2. Groq Free fallback
    if (context.env.GROQ_API_KEY) {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${context.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
          max_tokens: 250,
        }),
      });
      if (r.ok) {
        const data = (await r.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          const parsed = JSON.parse(text) as { reply?: string; patch?: Record<string, unknown> };
          return Response.json({ reply: cleanReply(parsed.reply), patch: parsed.patch, provider: "groq" });
        }
      }
    }

    // 3. OpenRouter :free lane fallback
    if (context.env.OPENROUTER_API_KEY) {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${context.env.OPENROUTER_API_KEY}`,
        },
        body: JSON.stringify({
          model: "meta-llama/llama-3.2-3b-instruct:free",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
          max_tokens: 250,
        }),
      });
      if (r.ok) {
        const data = (await r.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          const parsed = JSON.parse(text) as { reply?: string; patch?: Record<string, unknown> };
          return Response.json({ reply: cleanReply(parsed.reply), patch: parsed.patch, provider: "openrouter" });
        }
      }
    }

    return Response.json(
      { error: "AI busy or keys not configured — use offline commands." },
      { status: 429 }
    );
  } catch {
    return Response.json({ error: "Proxy error" }, { status: 500 });
  }
}
