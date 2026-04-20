module SseBroadcaster
  CHANNEL_PREFIX = "room"

  def self.channel_for(room_id)
    "#{CHANNEL_PREFIX}:#{room_id}"
  end

  # Publish an SSE event to all subscribers of the room's Redis channel.
  # event_type: 'message' | 'joined' | 'left'
  # data: Hash serialized as JSON in the SSE data field
  def self.publish(room_id:, event_type:, data:)
    payload = { event: event_type, data: data }.to_json
    REDIS.publish(channel_for(room_id), payload)
  end
end
