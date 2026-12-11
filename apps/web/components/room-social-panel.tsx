"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MessageCircle, Send, UsersRound } from "lucide-react";
import type { Room, RoomEvent } from "@stream-kwik/shared";

type ChatMessage = Extract<RoomEvent, { type: "chat.message" }>;

const QUICK_REACTIONS = ["👍", "❤️", "😂", "👏", "😮", "😭", "🔥"] as const;

export function RoomSocialPanel({
  room,
  localParticipantId,
  messages,
  onSend,
  mobile = false,
}: {
  room: Room | null;
  localParticipantId: string | null;
  messages: ChatMessage[];
  onSend: (payload: Record<string, string>) => boolean;
  mobile?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<"chat" | "people">("chat");
  const listRef = useRef<HTMLDivElement>(null);
  const participantById = new Map(
    (room?.participants ?? []).map((participant) => [participant.id, participant]),
  );
  const canChat = Boolean(
    room?.participants.find((participant) => participant.id === localParticipantId)?.permissions.chat,
  );
  const canReact = Boolean(
    room?.participants.find((participant) => participant.id === localParticipantId)?.permissions.reactions,
  );

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !canChat) return;
    if (onSend({ type: "chat.send", text })) setMessage("");
  }

  function sendReaction(reaction: string) {
    if (canReact) onSend({ type: "reaction.send", reaction });
  }

  return (
    <section className={`sk-social-panel ${mobile ? "sk-social-panel--mobile" : ""}`}>
      <div className="sk-social-heading">
        <div className="sk-social-tabs" role="tablist" aria-label="Room panel">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "chat"}
            className={tab === "chat" ? "is-active" : ""}
            onClick={() => setTab("chat")}
          >
            <MessageCircle size={17} /> Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "people"}
            className={tab === "people" ? "is-active" : ""}
            onClick={() => setTab("people")}
          >
            <UsersRound size={17} /> People <span>{room?.participants.length ?? 0}</span>
          </button>
        </div>
        <span className="sk-live-indicator"><i /> Live</span>
      </div>

      {tab === "chat" ? (
        <>
          <div className="sk-reaction-bar" aria-label="Quick reactions">
            {QUICK_REACTIONS.map((reaction) => (
              <button
                key={reaction}
                type="button"
                disabled={!canReact}
                onClick={() => sendReaction(reaction)}
                aria-label={`Send ${reaction} reaction`}
                title={`Send ${reaction}`}
              >
                {reaction}
              </button>
            ))}
          </div>
          <div className="sk-chat-list" ref={listRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className="sk-chat-empty">
                <span><MessageCircle size={22} /></span>
                <strong>Start the conversation</strong>
                <p>Share a thought or react to the moment.</p>
              </div>
            ) : (
              messages.map((item) => {
                const sender = participantById.get(item.participantId);
                const mine = item.participantId === localParticipantId;
                return (
                  <article key={item.id} className={`sk-chat-message ${mine ? "is-mine" : ""}`}>
                    <div className="sk-chat-avatar">
                      {(sender?.displayName ?? "G").slice(0, 1).toUpperCase()}
                    </div>
                    <div className="sk-chat-bubble-wrap">
                      <div className="sk-chat-meta">
                        <strong>{mine ? "You" : sender?.displayName ?? "Guest"}</strong>
                        <time dateTime={item.createdAt}>
                          {new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </time>
                      </div>
                      <p className="sk-chat-bubble">{item.text}</p>
                    </div>
                  </article>
                );
              })
            )}
          </div>
          <form className="sk-chat-composer" onSubmit={submitMessage}>
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value.slice(0, 1000))}
              placeholder={canChat ? "Message everyone…" : "Chat is disabled for you"}
              aria-label="Write a chat message"
              maxLength={1000}
              disabled={!canChat}
            />
            <span className="sk-chat-char-count">{message.length}/1000</span>
            <button type="submit" disabled={!message.trim() || !canChat} aria-label="Send message">
              <Send size={17} />
            </button>
          </form>
        </>
      ) : (
        <div className="sk-people-list">
          {(room?.participants ?? []).map((participant) => (
            <div className="sk-person-row" key={participant.id}>
              <div className="sk-person-avatar">{participant.displayName.slice(0, 1).toUpperCase()}</div>
              <div className="sk-person-copy">
                <strong>{participant.displayName}{participant.id === localParticipantId ? " (You)" : ""}</strong>
                <span>{participant.isOnline ? "Connected" : "Reconnecting"}</span>
              </div>
              <span className={`sk-presence-dot ${participant.isOnline ? "is-online" : ""}`} />
              {participant.id === room?.hostParticipantId && <small className="sk-host-tag">Host</small>}
            </div>
          ))}
          {(!room || room.participants.length === 0) && <p className="sk-chat-empty">Waiting for participants…</p>}
        </div>
      )}
    </section>
  );
}
