import { apiClient } from "./client";
import type { User } from "../types/sseEvent";

export const createUser = async (name: string): Promise<User> => {
  const res = await apiClient.post<User>("/users", { name });
  return res.data;
};
