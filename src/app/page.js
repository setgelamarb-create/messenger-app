"use client";

import { useEffect, useRef, useState } from "react";

const INITIAL_CONVERSATIONS = [
  {
    id: "conv-1",
    name: "Nomin",
    role: "Active now",
    avatar: "N",
    subtitle: "Зураг, бичлэг, текст чат",
  },
  {
    id: "conv-2",
    name: "Design & Dev Chat",
    role: "Group • 4 members",
    avatar: "D",
    subtitle: "UI & Backend тест өрөө",
  },
];

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🔥"];

async function parseJsonSafe(res) {
  const raw = await res.text();
  if (!raw || !raw.trim()) {
    return {};
  }
  try {
    return JSON.parse(raw);
  } catch {
    const cleanText = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    throw new Error(
      `HTTP ${res.status}: ${cleanText.slice(0, 180) || "JSON биш хариу ирлээ."}`
    );
  }
}

export default function MessengerPage() {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [activeConvId, setActiveConvId] = useState("conv-1");
  const [showNewChatInput, setShowNewChatInput] = useState(false);
  const [newChatName, setNewChatName] = useState("");

  const [messages, setMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [text, setText] = useState("");
  const [mediaFile, setMediaFile] = useState(null);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [senderRole, setSenderRole] = useState("me");

  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  const activeConv =
    conversations.find((c) => c.id === activeConvId) || conversations[0];

  const filteredMessages = messages.filter((msg) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const textMatch = (msg.text || "").toLowerCase().includes(q);
    const mediaNameMatch = (msg.mediaName || "").toLowerCase().includes(q);
    return textMatch || mediaNameMatch;
  });

  function handleCreateConversation(e) {
    e.preventDefault();
    const trimmed = newChatName.trim();
    if (!trimmed) return;

    const newId = `conv-${Date.now()}`;
    const avatarLetter = trimmed.charAt(0).toUpperCase() || "C";
    const newConv = {
      id: newId,
      name: trimmed,
      role: "Active now",
      avatar: avatarLetter,
      subtitle: "Шинээр үүсгэсэн чат",
    };

    setConversations((prev) => [newConv, ...prev]);
    setActiveConvId(newId);
    setNewChatName("");
    setShowNewChatInput(false);
  }

  async function fetchMessages(convId) {
    setLoadingMessages(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/messages?conversationId=${convId}`, {
        cache: "no-store",
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(
          data.error || `Мессеж татахад алдаа гарлаа (${res.status}).`
        );
      }
      setMessages(data.messages || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingMessages(false);
    }
  }

  useEffect(() => {
    setEditingId(null);
    setEditingText("");
    setSearchQuery("");
    fetchMessages(activeConvId);
  }, [activeConvId]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, mediaFile, searchQuery]);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      setErrorMsg("Зөвхөн зураг эсвэл бичлэг файл сонгоно уу.");
      e.target.value = "";
      return;
    }

    const maxBytes = 12 * 1024 * 1024;
    if (file.size > maxBytes) {
      setErrorMsg("12MB-аас жижиг зураг эсвэл богино бичлэг сонгоно уу.");
      e.target.value = "";
      return;
    }

    setErrorMsg("");
    const reader = new FileReader();
    reader.onload = () => {
      setMediaFile({
        url: reader.result,
        type: isImage ? "image" : "video",
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  }

  function clearSelectedMedia() {
    setMediaFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim() && !mediaFile) return;

    setSending(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConvId,
          sender: senderRole,
          senderName: senderRole === "me" ? "You" : activeConv.name,
          text: text.trim(),
          mediaUrl: mediaFile?.url || "",
          mediaType: mediaFile?.type || "",
          mediaName: mediaFile?.name || "",
        }),
      });

      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(
          data.error || `Мессеж илгээхэд алдаа гарлаа (${res.status}).`
        );
      }

      setMessages((prev) => [...prev, data.message]);
      setText("");
      clearSelectedMedia();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSending(false);
    }
  }

  function startEditing(msg) {
    setEditingId(msg._id);
    setEditingText(msg.text || "");
    setErrorMsg("");
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingText("");
  }

  async function handleSaveEdit(messageId) {
    if (!editingText.trim()) {
      setErrorMsg("Мессежийн текст хоосон байж болохгүй.");
      return;
    }

    setSavingEdit(true);
    setErrorMsg("");

    try {
      const res = await fetch(`/api/messages/${messageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: editingText.trim() }),
      });

      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(
          data.error || `Мессеж засахад алдаа гарлаа (${res.status}).`
        );
      }

      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? data.message : m))
      );
      cancelEditing();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(messageId) {
    setErrorMsg("");
    try {
      const res = await fetch(`/api/messages/${messageId}`, {
        method: "DELETE",
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(
          data.error || `Мессеж устгахад алдаа гарлаа (${res.status}).`
        );
      }
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
      if (editingId === messageId) {
        cancelEditing();
      }
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleToggleReaction(messageId, emoji) {
    try {
      const res = await fetch(`/api/messages/${messageId}/reaction`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      const data = await parseJsonSafe(res);
      if (res.ok && data.message) {
        setMessages((prev) =>
          prev.map((m) => (m._id === messageId ? data.message : m))
        );
      }
    } catch (err) {
      console.error("Reaction error:", err);
    }
  }

  function formatTime(isoString) {
    if (!isoString) return "";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "";
    return `${String(d.getHours()).padStart(2, "0")}:${String(
      d.getMinutes()
    ).padStart(2, "0")}`;
  }

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-100 overflow-hidden">
      <aside className="w-80 border-r border-slate-800 bg-slate-900/90 flex flex-col shrink-0">
        <div className="p-4 border-b border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold tracking-tight text-white">
              Chats
            </h1>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowNewChatInput((prev) => !prev)}
                className="text-xs px-2.5 py-1 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-medium transition"
              >
                + Шинэ чат
              </button>
              <span className="text-xs px-2 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                DB
              </span>
            </div>
          </div>

          {showNewChatInput && (
            <form onSubmit={handleCreateConversation} className="flex gap-1.5">
              <input
                type="text"
                value={newChatName}
                onChange={(e) => setNewChatName(e.target.value)}
                placeholder="Чат эсвэл хүний нэр..."
                autoFocus
                className="flex-1 bg-slate-950 border border-slate-700 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition shrink-0"
              >
                Үүсгэх
              </button>
            </form>
          )}

          <p className="text-xs text-slate-400">
            Текст, зураг, бичлэг илгээх Messenger
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.map((conv) => {
            const isActive = conv.id === activeConvId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveConvId(conv.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition ${
                  isActive
                    ? "bg-blue-600/20 border border-blue-500/40 text-white"
                    : "hover:bg-slate-800/70 text-slate-300 border border-transparent"
                }`}
              >
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-semibold text-white shrink-0">
                  {conv.avatar}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate">{conv.name}</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {conv.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-800 bg-slate-900">
          <label className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1.5">
            Илгээгчийн дүр (Тест)
          </label>
          <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setSenderRole("me")}
              className={`py-1.5 text-xs rounded-md font-medium transition ${
                senderRole === "me"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Миний зүгээс
            </button>
            <button
              type="button"
              onClick={() => setSenderRole("friend")}
              className={`py-1.5 text-xs rounded-md font-medium transition ${
                senderRole === "friend"
                  ? "bg-slate-700 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Нөгөө хүн
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 bg-slate-950">
        <header className="h-16 px-5 border-b border-slate-800 bg-slate-900/70 backdrop-blur flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-semibold text-white shrink-0">
              {activeConv.avatar}
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-white leading-tight truncate">
                {activeConv.name}
              </h2>
              <p className="text-xs text-emerald-400 truncate">
                {activeConv.role}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative flex items-center">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 Мессеж хайх..."
                className="w-44 sm:w-56 bg-slate-800/90 border border-slate-700 focus:border-blue-500 focus:outline-none rounded-full pl-3.5 pr-7 py-1.5 text-xs text-white placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 text-xs text-slate-400 hover:text-white"
                  title="Хайлт цэвэрлэх"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => fetchMessages(activeConvId)}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
            >
              Шинэчлэх
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
              {errorMsg}
            </div>
          )}

          {searchQuery.trim() && !loadingMessages && (
            <div className="text-xs text-slate-400 bg-slate-900/70 border border-slate-800 rounded-xl px-3.5 py-2 flex items-center justify-between">
              <span>
                &ldquo;{searchQuery.trim()}&rdquo; хайлтад{" "}
                <strong className="text-white">{filteredMessages.length}</strong>{" "}
                мессеж олдлоо
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-blue-400 hover:underline"
              >
                Бүгдийг харах
              </button>
            </div>
          )}

          {loadingMessages ? (
            <div className="text-center text-slate-400 text-sm py-10">
              Мессежүүдийг уншиж байна...
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="text-center text-slate-400 text-sm py-12">
              {searchQuery.trim()
                ? `"${searchQuery.trim()}" гэсэн мессеж олдсонгүй.`
                : "Энэ чатад хараахан мессеж алга. Текст, зураг эсвэл бичлэг илгээгээд үзээрэй!"}
            </div>
          ) : (
            filteredMessages.map((msg) => {
              const isMe = msg.sender === "me";
              const isEditing = editingId === msg._id;

              return (
                <div
                  key={msg._id}
                  className={`group flex flex-col ${
                    isMe ? "items-end" : "items-start"
                  }`}
                >
                  <div className="flex items-center gap-2 max-w-[78%]">
                    {isMe && !isEditing && (
                      <div className="opacity-70 group-hover:opacity-100 flex items-center gap-1 transition">
                        {msg.text && (
                          <button
                            type="button"
                            onClick={() => startEditing(msg)}
                            className="text-[11px] px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
                            title="Мессеж засах"
                          >
                            Засах
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(msg._id)}
                          className="text-[11px] px-2 py-1 rounded-md bg-red-500/15 hover:bg-red-500/30 text-red-300"
                          title="Мессеж устгах"
                        >
                          Устгах
                        </button>
                      </div>
                    )}

                    <div
                      className={`rounded-2xl px-4 py-2.5 shadow-sm ${
                        isMe
                          ? "bg-blue-600 text-white rounded-br-sm"
                          : "bg-slate-800 text-slate-100 rounded-bl-sm"
                      }`}
                    >
                      {msg.mediaUrl && msg.mediaType === "image" && (
                        <div className="mb-2">
                          <img
                            src={msg.mediaUrl}
                            alt={msg.mediaName || "Sent image"}
                            className="max-h-80 w-auto rounded-xl object-cover border border-white/10"
                          />
                        </div>
                      )}

                      {msg.mediaUrl && msg.mediaType === "video" && (
                        <div className="mb-2">
                          <video
                            src={msg.mediaUrl}
                            controls
                            className="max-h-80 w-full rounded-xl border border-white/10 bg-black"
                          />
                        </div>
                      )}

                      {isEditing ? (
                        <div className="space-y-2 min-w-[220px]">
                          <input
                            type="text"
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full rounded-lg bg-slate-900/90 border border-white/25 px-3 py-1.5 text-sm text-white focus:outline-none"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={cancelEditing}
                              className="text-xs px-2.5 py-1 rounded-md bg-black/25 hover:bg-black/40 text-white"
                            >
                              Болих
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => handleSaveEdit(msg._id)}
                              className="text-xs px-2.5 py-1 rounded-md bg-white text-blue-700 font-semibold hover:bg-slate-100"
                            >
                              {savingEdit ? "..." : "Хадгалах"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        msg.text && (
                          <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                            {msg.text}
                          </p>
                        )
                      )}
                    </div>

                    {!isMe && (
                      <button
                        type="button"
                        onClick={() => handleDelete(msg._id)}
                        className="opacity-70 group-hover:opacity-100 text-[11px] px-2 py-1 rounded-md bg-red-500/15 hover:bg-red-500/30 text-red-300 transition"
                        title="Мессеж устгах"
                      >
                        Устгах
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-1 px-1">
                    <span className="text-[11px] text-slate-500">
                      {formatTime(msg.createdAt)}
                    </span>

                    <div className="flex items-center gap-1">
                      {QUICK_REACTIONS.map((emoji) => {
                        const active = (msg.reactions || []).includes(emoji);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleToggleReaction(msg._id, emoji)}
                            className={`text-xs px-1.5 py-0.5 rounded-full transition ${
                              active
                                ? "bg-blue-500/25 border border-blue-400/50 scale-105"
                                : "opacity-50 hover:opacity-100 hover:bg-slate-800"
                            }`}
                            title={`${emoji} reaction`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {mediaFile && (
          <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {mediaFile.type === "image" ? (
                <img
                  src={mediaFile.url}
                  alt={mediaFile.name}
                  className="w-14 h-14 rounded-lg object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <video
                  src={mediaFile.url}
                  className="w-20 h-14 rounded-lg object-cover border border-slate-700 bg-black shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">
                  {mediaFile.name}
                </p>
                <p className="text-[11px] text-slate-400">
                  {mediaFile.type === "image" ? "Зураг файл" : "Бичлэг файл"} — илгээхэд бэлэн
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={clearSelectedMedia}
              className="text-xs px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/30 transition shrink-0"
            >
              Болих
            </button>
          </div>
        )}

        <form
          onSubmit={handleSend}
          className="p-4 border-t border-slate-800 bg-slate-900 flex items-center gap-2.5 shrink-0"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition shrink-0"
            title="Зураг эсвэл бичлэг хавсаргах"
          >
            📎 Файл
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Aa — Мессеж бичих..."
            className="flex-1 bg-slate-800 border border-slate-700 focus:border-blue-500 focus:outline-none rounded-full px-4 py-2.5 text-sm text-white placeholder:text-slate-400"
          />

          <button
            type="submit"
            disabled={sending || (!text.trim() && !mediaFile)}
            className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition shrink-0"
          >
            {sending ? "..." : "Илгээх"}
          </button>
        </form>
      </main>
    </div>
  );
}