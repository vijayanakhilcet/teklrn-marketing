import { NextResponse } from "next/server";
import { supabaseRequest, getRequestUser } from "@/lib/supabase-request";
import { searchUsers } from "@/lib/message-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const client = supabaseRequest();
  if (!client) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 500 });
  }
  const user = await getRequestUser(client);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 50);

  try {
    const users = await searchUsers(q, user.id, client, limit);
    return NextResponse.json({ users });
  } catch (err) {
    console.error("Search users error:", err);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
