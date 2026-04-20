import { useState } from "react";
import { createUser } from "../api/users";
import type { User } from "../types/sseEvent";

type Props = {
  onLogin: (user: User) => void;
};

export function UsernameSetup({ onLogin }: Props) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const user = await createUser(name.trim());
      onLogin(user);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <h2>SSE チャット</h2>
      <form onSubmit={handleSubmit} style={styles.form}>
        <input
          type="text"
          placeholder="ユーザー名を入力"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={styles.input}
          maxLength={50}
        />
        <button type="submit" disabled={loading || !name.trim()} style={styles.button}>
          {loading ? "..." : "入室する"}
        </button>
      </form>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    gap: 16,
  },
  form: { display: "flex", gap: 8 },
  input: { padding: "8px 12px", fontSize: 16, width: 240 },
  button: { padding: "8px 16px", fontSize: 16, cursor: "pointer" },
};
