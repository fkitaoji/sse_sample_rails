import { useState, useEffect } from "react";
import { getRooms, createRoom, deleteRoom } from "../api/rooms";
import type { Room } from "../api/rooms";

type Props = {
  onSelectRoom: (room: Room) => void;
};

export function RoomList({ onSelectRoom }: Props) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [newRoomName, setNewRoomName] = useState("");

  useEffect(() => {
    getRooms().then(setRooms);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    const room = await createRoom(newRoomName.trim());
    setRooms((prev) => [...prev, room]);
    setNewRoomName("");
  };

  const handleDelete = async (e: React.MouseEvent, room: Room) => {
    e.stopPropagation();
    await deleteRoom(room.id);
    setRooms((prev) => prev.filter((r) => r.id !== room.id));
  };

  return (
    <div style={styles.container}>
      <h3>ルーム一覧</h3>
      <ul style={styles.list}>
        {rooms.map((room) => (
          <li key={room.id} style={styles.item} onClick={() => onSelectRoom(room)}>
            <span># {room.name}</span>
            <button
              onClick={(e) => handleDelete(e, room)}
              style={styles.deleteBtn}
            >
              削除
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={handleCreate} style={styles.form}>
        <input
          type="text"
          placeholder="新しいルーム名"
          value={newRoomName}
          onChange={(e) => setNewRoomName(e.target.value)}
          style={styles.input}
        />
        <button type="submit" disabled={!newRoomName.trim()}>作成</button>
      </form>
    </div>
  );
}

const styles = {
  container: { padding: 24 },
  list: { listStyle: "none", padding: 0 },
  item: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "8px 12px",
    cursor: "pointer",
    borderRadius: 4,
    marginBottom: 4,
    background: "#f0f0f0",
  },
  deleteBtn: {
    padding: "2px 8px",
    cursor: "pointer",
    background: "#e74c3c",
    color: "#fff",
    border: "none",
    borderRadius: 3,
    fontSize: 12,
  },
  form: { display: "flex", gap: 8, marginTop: 16 },
  input: { padding: "6px 10px", flex: 1 },
};
