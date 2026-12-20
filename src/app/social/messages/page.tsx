import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { supabaseRequest, getRequestUser } from "@/lib/supabase-request";
import MessagesApp from "@/components/social/MessagesApp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Messages — Teklrn Social",
  description: "Your direct and group conversations on Teklrn Social.",
  alternates: { canonical: "/social/messages" },
  openGraph: {
    type: "website",
    title: "Messages — Teklrn Social",
    description: "Your direct and group conversations on Teklrn Social.",
    url: "https://teklrn.com/social/messages",
    siteName: "Teklrn Social",
  },
};

export default async function MessagesPage() {
  const client = supabaseRequest();
  const user = client ? await getRequestUser(client) : null;
  if (!user) redirect("/social");

  return <MessagesApp initialUserId={user.id} />;
}
