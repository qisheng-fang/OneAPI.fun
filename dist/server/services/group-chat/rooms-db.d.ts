export interface Room {
    id: string;
    name: string;
    settings: string;
    created_at: number;
    updated_at: number;
}
export interface RoomAgent {
    room_id: string;
    agent_name: string;
    profile: string;
    session_id: string;
    role_prompt: string;
}
export interface RoomMessage {
    id: string;
    room_id: string;
    role: 'user' | 'assistant' | 'system';
    agent_name: string;
    content: string;
    mentions: string;
    round: number;
    created_at: number;
}
export interface NewRoomMessage {
    room_id: string;
    role: string;
    agent_name?: string;
    content: string;
    mentions?: string[];
    round?: number;
}
export declare function createRoom(name: string): Room;
export declare function listRooms(): Room[];
export declare function getRoom(roomId: string): Room | null;
export declare function updateRoom(roomId: string, updates: Partial<Pick<Room, 'name' | 'settings'>>): boolean;
export declare function deleteRoom(roomId: string): boolean;
export declare function addRoomAgent(roomId: string, agent: {
    agent_name: string;
    profile: string;
    role_prompt?: string;
}): RoomAgent | null;
export declare function removeRoomAgent(roomId: string, agentName: string): boolean;
export declare function getRoomAgents(roomId: string): RoomAgent[];
export declare function updateRoomAgentSession(roomId: string, agentName: string, sessionId: string): void;
export declare function addMessage(msg: NewRoomMessage): RoomMessage;
export declare function getRoomMessages(roomId: string, limit?: number, offset?: number): RoomMessage[];
export declare function getLatestRound(roomId: string): number;
/**
 * Get recent context messages relevant to a specific agent.
 * Returns messages where:
 *   - mentions is empty (public message, no @mentions)
 *   - mentions includes agentName
 *   - message is FROM this agent
 */
export declare function getRecentContext(roomId: string, agentName: string, limit?: number): RoomMessage[];
