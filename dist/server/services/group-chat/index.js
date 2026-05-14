"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupGroupChatSocketIO = setupGroupChatSocketIO;
exports.getGroupChatIO = getGroupChatIO;
exports.disconnectGroupChatIO = disconnectGroupChatIO;
const socket_io_1 = require("socket.io");
const auth_1 = require("../auth");
const roomsDb = __importStar(require("./rooms-db"));
const coordinator = __importStar(require("./coordinator"));
let io = null;
function setupGroupChatSocketIO(httpServer) {
    io = new socket_io_1.Server(httpServer, {
        path: '/socket.io/group-chat',
        cors: { origin: '*' },
    });
    // Auth middleware
    io.use(async (socket, next) => {
        const authToken = await (0, auth_1.getToken)();
        if (authToken) {
            const token = socket.handshake.auth.token || socket.handshake.query.token;
            if (token !== authToken) {
                return next(new Error('Unauthorized'));
            }
        }
        next();
    });
    io.on('connection', (socket) => {
        let currentRoom = null;
        socket.on('room:join', async (roomId) => {
            if (currentRoom) {
                socket.leave(currentRoom);
            }
            currentRoom = roomId;
            socket.join(roomId);
            const messages = roomsDb.getRoomMessages(roomId, 100);
            const agents = roomsDb.getRoomAgents(roomId);
            socket.emit('room:history', { roomId, messages, agents });
        });
        socket.on('room:leave', (roomId) => {
            socket.leave(roomId);
            if (currentRoom === roomId)
                currentRoom = null;
        });
        socket.on('room:message', async (data) => {
            if (!currentRoom || currentRoom !== data.roomId)
                return;
            if (!data.content?.trim())
                return;
            const { roomId, content } = data;
            // Process via coordinator (stores user message internally)
            await coordinator.processMessage(roomId, content, {
                onDelta(rId, agentName, text) {
                    io.to(rId).emit('message:delta', { roomId: rId, agentName, text });
                },
                onAgentStatus(rId, agentName, status) {
                    io.to(rId).emit('agent:status', { roomId: rId, agentName, status });
                },
                onAgentComplete(rId, agentName, message) {
                    io.to(rId).emit('room:message', { roomId: rId, message });
                },
                onAgentError(rId, agentName, error) {
                    io.to(rId).emit('agent:status', { roomId: rId, agentName, status: 'error', error });
                },
            });
        });
        socket.on('disconnect', () => {
            if (currentRoom) {
                socket.leave(currentRoom);
            }
        });
    });
    return io;
}
function getGroupChatIO() {
    return io;
}
function disconnectGroupChatIO() {
    if (io) {
        io.disconnectSockets();
        io = null;
    }
}
