"use client";

import { useState, useCallback, useEffect } from "react";

type CreateGroupModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (conversationId: string) => void;
  me: string;
};

export default function CreateGroupModal({ open, onClose, onCreated, me }: CreateGroupModalProps) {
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [results, setResults] = useState<Array<{ id: string; name: string; username: string | null; from_color: string; to_color: string }>>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const search = useCallback(async () => {
    if (!query.trim()) { setResults([]); return; }
    try {
      const res = await fetch(`${typeof window === "undefined" ? "http://localhost:3000" : window.location.origin}/api/social/messages/search?` + new URLSearchParams({ q: query }));
      if (!res.ok) return;
      const json = await res.json();
      const users = (json.users ?? []) as Array<{ id: string; name: string; username: string | null; from_color: string; to_color: string }>;
      setResults(users.map((u) => ({
        id: u.id, name: u.name, username: u.username, from_color: u.from_color || "#3b82f6", to_color: u.to_color || "#9b72f2"
      })));
    } catch {}
  }, [query]);

  useEffect(() => {
    const t = setTimeout(search, 200);
    return () => clearTimeout(t);
  }, [query, search]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!name.trim()) { setErr("Group name is required"); return; }
    const members = [...selected, me];
    if (members.length < 2) { setErr("Add at least one other person"); return; }
    setBusy(true);
    try {
      const base = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
      const res = await fetch(`${base}/api/social/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ type: "group", name: name.trim(), member_ids: members }),
      });
      if (!res.ok) throw new Error("Create group failed");
      const json = await res.json();
      if (json.conversationId) {
        onCreated(json.conversationId);
        onClose();
      } else {
        setErr(json.error || "Failed to create group");
      }
    } catch {
      setErr("Failed to create group");
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <form onSubmit={create} className="w-full max-w-md bg-[#0b0b0d] border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-white text-lg font-bold">New Group</h2>
        </div>
        <label className="block text-gray-400 text-xs mb-1">Group name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Project Alpha"
          className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm mb-3 focus:border-brand-blue focus:outline-none"
        />
        <label className="block text-gray-400 text-xs mb-1">Add members</label>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or handle"
          className="w-full rounded-lg bg-white/5 border border-white/15 text-white px-3 py-2 text-sm mb-3 focus:border-brand-blue focus:outline-none"
        />
        {err && <p className="text-red-400 text-xs mb-3">{err}</p>}
        <div className="max-h-40 overflow-y-auto mb-4 space-y-1">
          {results.length === 0 && query.trim() && <p className="text-gray-500 text-xs">No users found</p>}
          {results.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => toggle(u.id)}
              className={`flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm transition-colors ${selected.has(u.id) ? "bg-brand-blue/20 border border-brand-blue/50" : "text-white hover:bg-white/5"}`}
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                style={{ background: `linear-gradient(135deg, ${u.from_color}, ${u.to_color})` }}
              >
                {(u.name.match(/\b\w/g) || []).join("").slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-white text-sm truncate">{u.name}</div>
                <div className="text-[10px] text-gray-500 truncate">@{u.username}</div>
              </div>
              {selected.has(u.id) && <span className="text-brand-blue">✓</span>}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-gray-500 mb-3">
          {selected.size} selected (you will be added as admin)
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-white/15 text-white py-2 hover:bg-white/5 transition-colors disabled:opacity-50" disabled={busy}>Cancel</button>
          <button type="submit" disabled={busy || selected.size === 0 || !name.trim()} className="flex-1 rounded-full bg-brand-blue text-white font-semibold py-2.5 hover:bg-brand-blueDark transition-colors disabled:opacity-50">Create group</button>
        </div>
      </form>
    </div>
  );
}
