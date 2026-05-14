import type { GatewayManager } from '../gateway-manager';
interface AgentConfig {
    profile: string;
    name: string;
    description: string;
    invited: number;
}
interface MessageData {
    id: string;
    roomId: string;
    senderId: string;
    senderName: string;
    content: string;
    timestamp: number;
}
interface MemberData {
    id: string;
    name: string;
    joinedAt: number;
}
interface JoinResult {
    roomId: string;
    roomName: string;
    members: MemberData[];
    messages: MessageData[];
    rooms: string[];
}
export interface AgentEventHandler {
    onMessage?: (data: {
        roomId: string;
        msg: MessageData;
    }) => void;
    onTyping?: (data: {
        roomId: string;
        userId: string;
        userName: string;
    }) => void;
    onStopTyping?: (data: {
        roomId: string;
        userId: string;
        userName: string;
    }) => void;
    onMemberJoined?: (data: {
        roomId: string;
        memberId: string;
        memberName: string;
        members: MemberData[];
    }) => void;
    onMemberLeft?: (data: {
        roomId: string;
        memberId: string;
        memberName: string;
        members: MemberData[];
    }) => void;
}
declare class AgentClient {
    readonly agentId: string;
    readonly profile: string;
    readonly name: string;
    private socket;
    private joinedRooms;
    private handlers;
    private port;
    private _reconnecting;
    private gatewayManager;
    constructor(config: AgentConfig, handlers?: AgentEventHandler);
    get connected(): boolean;
    get id(): string | undefined;
    setGatewayManager(manager: GatewayManager): void;
    connect(port?: number): Promise<void>;
    disconnect(): void;
    joinRoom(roomId: string): Promise<JoinResult>;
    sendMessage(roomId: string, content: string): Promise<string>;
    startTyping(roomId: string): void;
    stopTyping(roomId: string): void;
    getJoinedRooms(): string[];
    private deleteSession;
    private ensureConnected;
    /**
     * Forward a user message to Hermes gateway and stream the reply back to the room.
     */
    private handleUserMessage;
    private bindEvents;
}
export declare class AgentClients {
    private rooms;
    /**
     * Create an agent client and connect it to the server.
     * The agent will NOT auto-join any room — call addAgentToRoom separately.
     */
    createAgent(config: AgentConfig, handlers?: AgentEventHandler, port?: number): Promise<AgentClient>;
    /**
     * Connect an agent to a room.
     */
    addAgentToRoom(roomId: string, client: AgentClient): Promise<JoinResult>;
    /**
     * Remove an agent from a room and disconnect it.
     */
    removeAgentFromRoom(roomId: string, agentId: string): void;
    /**
     * Get all agents in a room.
     */
    getAgents(roomId: string): AgentClient[];
    /**
     * Get a specific agent in a room.
     */
    getAgent(roomId: string, agentId: string): AgentClient | undefined;
    /**
     * Get all room IDs that have agents.
     */
    getRoomIds(): string[];
    /**
     * Send a message from a specific agent in a room.
     */
    sendMessage(roomId: string, agentId: string, content: string): Promise<string>;
    /**
     * Broadcast a message from all agents in a room.
     */
    broadcastFromRoom(roomId: string, content: string): Promise<string[]>;
    /**
     * Disconnect all agents in a room.
     */
    disconnectRoom(roomId: string): void;
    /**
     * Disconnect all agents in all rooms.
     */
    disconnectAll(): void;
    /**
     * Set gateway manager for all existing and future agents.
     */
    setGatewayManager(manager: GatewayManager): void;
}
export {};
