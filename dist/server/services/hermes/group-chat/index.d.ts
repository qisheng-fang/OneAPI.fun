import { Server } from 'socket.io';
import type { Server as HttpServer } from 'http';
import { AgentClients } from './agent-clients';
interface ChatMessage {
    id: string;
    roomId: string;
    senderId: string;
    senderName: string;
    content: string;
    timestamp: number;
}
interface RoomAgent {
    id: string;
    roomId: string;
    agentId: string;
    profile: string;
    name: string;
    description: string;
    invited: number;
}
declare class ChatStorage {
    private db;
    constructor(dbPath: string);
    getRoom(roomId: string): {
        id: string;
        name: string;
        inviteCode: string | null;
    } | undefined;
    getRoomByInviteCode(code: string): {
        id: string;
        name: string;
        inviteCode: string | null;
    } | undefined;
    getAllRooms(): {
        id: string;
        name: string;
        inviteCode: string | null;
    }[];
    saveRoom(id: string, name: string, inviteCode?: string): void;
    updateRoomInviteCode(roomId: string, inviteCode: string): void;
    getMessages(roomId: string, limit?: number): ChatMessage[];
    addMessage(msg: ChatMessage): void;
    pruneMessages(roomId: string, keep?: number): void;
    getRoomAgents(roomId: string): RoomAgent[];
    addRoomAgent(roomId: string, agentId: string, profile: string, name: string, description: string, invited: number): RoomAgent;
    removeRoomAgent(agentId: string): void;
    close(): void;
}
export declare class GroupChatServer {
    private io;
    private storage;
    private rooms;
    private userNames;
    readonly agentClients: AgentClients;
    private gatewayManager;
    setGatewayManager(manager: any): void;
    constructor(httpServer: HttpServer);
    getIO(): Server;
    getStorage(): ChatStorage;
    getRoomIds(): string[];
    private restoreAgents;
    private authMiddleware;
    private onConnection;
    private handleJoin;
    private handleMessage;
    private handleTyping;
    private handleStopTyping;
    private handleDisconnect;
    private leaveAllRooms;
    private generateId;
}
export {};
