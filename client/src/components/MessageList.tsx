import { useEffect, useRef } from "react";
import type { Message } from "../types/sseEvent";

type Props = {
  messages: Message[];
  currentUserId: number;
};

export function MessageList({ messages, currentUserId }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div style={styles.container}>
      {messages.map((msg) => {
        const isMine = msg.user.id === currentUserId;
        return (
          <div key={msg.id} style={{ ...styles.row, justifyContent: isMine ? "flex-end" : "flex-start" }}>
            {!isMine && <span style={styles.username}>{msg.user.name}</span>}
            <div style={{ ...styles.bubble, background: isMine ? "#0b93f6" : "#e5e5ea", color: isMine ? "#fff" : "#000" }}>
              {msg.body}
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}

const styles = {
  container: { flex: 1, overflowY: "auto" as const, padding: 16, display: "flex", flexDirection: "column" as const, gap: 8 },
  row: { display: "flex", alignItems: "flex-end", gap: 6 },
  username: { fontSize: 11, color: "#888", marginBottom: 2 },
  bubble: { maxWidth: 320, padding: "8px 12px", borderRadius: 16, fontSize: 14, wordBreak: "break-word" as const },
};
