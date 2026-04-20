import { useState } from "react";
import { UsernameSetup } from "./components/UsernameSetup";
import { RoomList } from "./components/RoomList";
import { RoomView } from "./components/RoomView";
import type { User } from "./types/sseEvent";
import type { Room } from "./api/rooms";

type State =
  | { phase: "setup" }
  | { phase: "roomList"; user: User }
  | { phase: "chat"; user: User; room: Room };

export default function App() {
  const [state, setState] = useState<State>({ phase: "setup" });

  if (state.phase === "setup") {
    return (
      <UsernameSetup
        onLogin={(user) => setState({ phase: "roomList", user })}
      />
    );
  }

  if (state.phase === "roomList") {
    return (
      <div>
        <div style={{ padding: "8px 16px", borderBottom: "1px solid #ddd", color: "#555" }}>
          ログイン中: <strong>{state.user.name}</strong>
        </div>
        <RoomList
          onSelectRoom={(room) =>
            setState({ phase: "chat", user: state.user, room })
          }
        />
      </div>
    );
  }

  return (
    <RoomView
      room={state.room}
      user={state.user}
      onLeave={() => setState({ phase: "roomList", user: state.user })}
    />
  );
}
