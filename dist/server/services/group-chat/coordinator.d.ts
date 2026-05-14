import * as roomsDb from './rooms-db';
export type AgentStatus = 'thinking' | 'responding' | 'done' | 'error';
export interface CoordinatorCallbacks {
    onDelta: (roomId: string, agentName: string, text: string) => void;
    onAgentStatus: (roomId: string, agentName: string, status: AgentStatus) => void;
    onAgentComplete: (roomId: string, agentName: string, message: roomsDb.RoomMessage) => void;
    onAgentError: (roomId: string, agentName: string, error: string) => void;
}
export declare function parseMentions(text: string): string[];
export declare function buildAgentContext(roomId: string, agentName: string, agents: roomsDb.RoomAgent[], maxMessages?: number): Array<{
    role: string;
    content: string;
}>;
export declare function processMessage(roomId: string, content: string, callbacks: CoordinatorCallbacks): Promise<void>;
