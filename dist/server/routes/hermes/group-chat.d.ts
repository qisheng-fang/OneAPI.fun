import Router from '@koa/router';
import type { GroupChatServer } from '../../services/hermes/group-chat';
export declare const groupChatRoutes: Router<import("koa").DefaultState, import("koa").DefaultContext>;
export declare function setGroupChatServer(server: GroupChatServer): void;
