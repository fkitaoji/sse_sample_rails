import { useState, useCallback, useEffect } from "react";
import { useSSE } from "../hooks/useSSE";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { MemberList } from "./MemberList";
import { getMessages, postMessage } from "../api/messages";
import { leaveRoom } from "../api/rooms";
import type { Message, User } from "../types/sseEvent";
import type { Room } from "../api/rooms";

type Props = {
  room: Room;
  user: User;
  onLeave: () => void;
};

export function RoomView({ room, user, onLeave }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [members, setMembers] = useState<User[]>([]);

  // 過去メッセージを取得
  useEffect(() => {
    getMessages(room.id).then(setMessages);
  }, [room.id]);

  // SSE 接続: ルーム入退室と新着メッセージをリアルタイム受信
  useSSE(room.id, user.id, {
    onMessage: useCallback((data: Message) => {
      setMessages((prev) => [...prev, data]);
    }, []),
    onMembers: useCallback((data: User[]) => {
      setMembers(data);
    }, []),
    onJoined: useCallback((data: { user: User }) => {
      setMembers((prev) =>
        prev.find((m) => m.id === data.user.id) ? prev : [...prev, data.user],
      );
    }, []),
    onLeft: useCallback((data: { user: User }) => {
      setMembers((prev) => prev.filter((m) => m.id !== data.user.id));
    }, []),
    // ルームが削除されたら leaveRoom を呼ばずにそのまま退室
    onRoomDeleted: useCallback(() => {
      onLeave();
    }, [onLeave]),
  });

  const handleSend = async (body: string) => {
    await postMessage({ roomId: room.id, userId: user.id, body });
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.roomName}># {room.name}</span>
        <button
          onClick={async () => {
            await leaveRoom(room.id, user.id);
            onLeave();
          }}
          style={styles.leaveBtn}
        >退室</button>
      </div>
      <div style={styles.body}>
        <div style={styles.chat}>
          <MessageList messages={messages} currentUserId={user.id} />
          <MessageInput onSend={handleSend} />
        </div>
        <MemberList members={members} />
      </div>
    </div>
  );
}

const styles = {
  container: { display: "flex", flexDirection: "column" as const, height: "100vh" },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "8px 16px",
    borderBottom: "1px solid #ddd",
    background: "#f8f8f8",
  },
  roomName: { fontWeight: "bold", fontSize: 16 },
  leaveBtn: { padding: "4px 12px", cursor: "pointer" },
  body: { display: "flex", flex: 1, overflow: "hidden" },
  chat: { display: "flex", flexDirection: "column" as const, flex: 1, overflow: "hidden" },
};
