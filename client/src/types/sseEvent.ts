export type User = {
  id: number;
  name: string;
};

export type Message = {
  id: number;
  body: string;
  user: User;
  created_at: string;
};

export type SSEMessageEvent = {
  event: "message";
  data: Message;
};

export type SSEJoinedEvent = {
  event: "joined";
  data: { user: User };
};

export type SSELeftEvent = {
  event: "left";
  data: { user: User };
};

export type SSEMembersEvent = {
  event: "members";
  data: User[];
};

export type SSERoomDeletedEvent = {
  event: "room_deleted";
  data: { room: { id: number; name: string } };
};

export type SSEEvent =
  | SSEMessageEvent
  | SSEJoinedEvent
  | SSELeftEvent
  | SSEMembersEvent
  | SSERoomDeletedEvent;
