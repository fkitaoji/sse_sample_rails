import { apiClient } from "./client";
import type { Message } from "../types/sseEvent";

export const getMessages = async (roomId: number): Promise<Message[]> => {
  const res = await apiClient.get<Message[]>(`/rooms/${roomId}/messages`);
  return res.data;
};

export const postMessage = async (params: {
  roomId: number;
  userId: number;
  body: string;
}): Promise<void> => {
  await apiClient.post(`/rooms/${params.roomId}/messages`, {
    user_id: params.userId,
    body: params.body,
  });
};
