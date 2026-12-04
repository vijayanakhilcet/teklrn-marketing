import { NextRequest } from "next/server";

export const runtime = "edge";

const GATEWAY_URL = "https://ai-gateway.kilo.ai/api/v1/chat/completions";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages = body.messages || [{ role: "user", content: body.message }];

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

    // Stream the response back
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
