import { useState } from "react";

type Props = {
  onSend: (body: string) => Promise<void>;
};

export function MessageInput({ onSend }: Props) {
  const [body, setBody] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    await onSend(body.trim());
    setBody("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit(e as unknown as React.FormEvent);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={styles.form}>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="メッセージを入力 (Enter で送信)"
        style={styles.textarea}
        rows={2}
      />
      <button type="submit" disabled={!body.trim()} style={styles.button}>
        送信
      </button>
    </form>
  );
}

const styles = {
  form: { display: "flex", gap: 8, padding: "8px 16px", borderTop: "1px solid #ddd" },
  textarea: { flex: 1, resize: "none" as const, padding: "6px 10px", fontSize: 14 },
  button: { padding: "6px 16px", cursor: "pointer" },
};
