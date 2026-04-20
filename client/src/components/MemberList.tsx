import type { User } from "../types/sseEvent";

type Props = {
  members: User[];
};

export function MemberList({ members }: Props) {
  return (
    <div style={styles.container}>
      <h4 style={styles.title}>メンバー ({members.length})</h4>
      <ul style={styles.list}>
        {members.map((m) => (
          <li key={m.id} style={styles.item}>
            🟢 {m.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

const styles = {
  container: {
    width: 180,
    borderLeft: "1px solid #ddd",
    padding: "0 16px",
    overflowY: "auto" as const,
  },
  title: { margin: "16px 0 8px" },
  list: { listStyle: "none", padding: 0 },
  item: { padding: "4px 0", fontSize: 14 },
};
