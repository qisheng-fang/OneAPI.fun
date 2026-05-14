import { Server as SocketIOServer } from 'socket.io';
import type { Server as HttpServer } from 'http';
export declare function setupGroupChatSocketIO(httpServer: HttpServer): SocketIOServer;
export declare function getGroupChatIO(): SocketIOServer | null;
export declare function disconnectGroupChatIO(): void;
