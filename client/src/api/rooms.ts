import { apiClient } from "./client";

export type Room = { id: number; name: string };

export const getRooms = async (): Promise<Room[]> => {
  const res = await apiClient.get<Room[]>("/rooms");
  return res.data;
};

export const createRoom = async (name: string): Promise<Room> => {
  const res = await apiClient.post<Room>("/rooms", { name });
  return res.data;
};

export const leaveRoom = async (roomId: number, userId: number): Promise<void> => {
  await apiClient.post(`/rooms/${roomId}/leave`, { user_id: userId });
};

export const deleteRoom = async (roomId: number): Promise<void> => {
  await apiClient.delete(`/rooms/${roomId}`);
};
