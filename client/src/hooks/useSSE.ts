import { useEffect, useRef } from "react";
import type { Message, User } from "../types/sseEvent";

type SSEHandlers = {
  onMessage?: (data: Message) => void;
  onJoined?: (data: { user: User }) => void;
  onLeft?: (data: { user: User }) => void;
  onMembers?: (data: User[]) => void;
  onRoomDeleted?: () => void;
};

/**
 * ブラウザの EventSource API を使って SSE 接続を管理するフック。
 *
 * EventSource の動作:
 *   - GET リクエストを text/event-stream として開く
 *   - ネットワーク切断時に自動再接続する（ブラウザ組み込み）
 *   - "event: <type>\ndata: <json>\n\n" 形式を解析して各リスナーに届ける
 *   - コンポーネントアンマウント時に close() → Rails 側の ensure を発火させる
 */
export function useSSE(
  roomId: number | null,
  userId: number | null,
  handlers: SSEHandlers,
) {
  const handlersRef = useRef(handlers);

  // handlers オブジェクトが毎レンダーで新しくなっても effect を再実行しない
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (roomId === null || userId === null) return;

    const url = `/api/v1/rooms/${roomId}/events?user_id=${userId}`;
    const es = new EventSource(url);

    // named event: "event: message\n" に対応
    es.addEventListener("message", (e: MessageEvent<string>) => {
      handlersRef.current.onMessage?.(JSON.parse(e.data) as Message);
    });

    es.addEventListener("joined", (e: MessageEvent<string>) => {
      handlersRef.current.onJoined?.(
        JSON.parse(e.data) as { user: User },
      );
    });

    es.addEventListener("left", (e: MessageEvent<string>) => {
      handlersRef.current.onLeft?.(
        JSON.parse(e.data) as { user: User },
      );
    });

    es.addEventListener("members", (e: MessageEvent<string>) => {
      handlersRef.current.onMembers?.(JSON.parse(e.data) as User[]);
    });

    es.addEventListener("room_deleted", () => {
      handlersRef.current.onRoomDeleted?.();
    });

    es.onerror = () => {
      // EventSource はエラー後に自動再接続するので手動リトライは不要
      console.error("[SSE] connection error, will retry automatically");
    };

    // クリーンアップ: コンポーネントアンマウント or roomId/userId 変化時
    // es.close() → Rails の sse.write が IOError を raise → ensure 実行
    return () => {
      es.close();
    };
  }, [roomId, userId]);
}
