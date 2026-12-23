/**
 * Cloudflare Pages Function: /api/vision
 * Hybrid plan-image room label detection (Gemini Flash -> Groq Qwen vision free tier).
 * Coordinates returned are always approximate estimates — client enforces mandatory correction UI.
 */

interface Env {
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
}

const VISION_PROMPT = `Analyze this 2D floor plan image. Return ONLY JSON:
{"rooms":[{"label":"Living","type":"living","nx":0.1,"ny":0.1,"nw":0.4,"nd":0.35}]}
where nx,ny,nw,nd are normalised 0..1 coordinates from top-left, and type is one of:
living,dining,kitchen,bedroom,bathroom,stair,sitout,pooja,balcony,parking.
Be honest and return fewer confident rooms rather than guessing unreadable ones.`;

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  try {
    const body = (await context.request.json()) as { imageDataUrl?: string };
    const dataUrl = String(body.imageDataUrl ?? "");
    const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
    if (!match || match[2].length > 4_000_000) {
      return Response.json({ error: "Invalid or oversized image" }, { status: 400 });
    }
    const [, mimeType, base64Data] = match;

    if (context.env.GEMINI_API_KEY) {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${encodeURIComponent(context.env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: VISION_PROMPT },
                  { inlineData: { mimeType, data: base64Data } },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
          }),
        }
      );
      if (r.ok) {
        const data = (await r.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as { rooms?: unknown[] };
          return Response.json({ rooms: parsed.rooms ?? [], provider: "gemini" });
        }
      }
    }

    if (context.env.GROQ_API_KEY) {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${context.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.2-11b-vision-preview",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: VISION_PROMPT },
                { type: "image_url", image_url: { url: dataUrl } },
              ],
            },
          ],
          max_tokens: 500,
        }),
      });
      if (r.ok) {
        const data = (await r.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          const parsed = JSON.parse(text) as { rooms?: unknown[] };
          return Response.json({ rooms: parsed.rooms ?? [], provider: "groq" });
        }
      }
    }

    return Response.json(
      { error: "Vision API busy or keys not configured — use local fallback + correction." },
      { status: 429 }
    );
  } catch {
    return Response.json({ error: "Vision proxy error" }, { status: 500 });
  }
}
