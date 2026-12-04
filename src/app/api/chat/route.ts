import { NextRequest } from "next/server";

export const runtime = "nodejs";

const GATEWAY_URL = "https://ai-gateway.kilo.ai/api/v1/chat/completions";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages = body.messages || [{ role: "user", content: body.message }];
    const lastMessage = messages[messages.length - 1]?.content || "";

    // Detect image generation request
    const imageMatch = lastMessage.match(
      /(?:generate|create|draw|make|produce)\s+(?:an?\s+)?(?:image|picture|photo|illustration|art)\s+(?:of\s+)?(.+)/i
    );

    if (imageMatch) {
      const prompt = imageMatch[1].trim();
      const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=512&height=512&nologo=true`;
      return new Response(
        JSON.stringify({
          type: "image",
          url: imageUrl,
          prompt: prompt,
        }),
        {
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Regular chat
    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer anonymous",
      },
      body: JSON.stringify({
        model: "kilo-auto/free",
        messages,
        stream: true,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return new Response(JSON.stringify({ error: text }), {
        status: res.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(res.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Failed to connect to Teklrn AI" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
