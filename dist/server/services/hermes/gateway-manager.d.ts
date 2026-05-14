/**
 * GatewayManager — 多 Profile 网关生命周期管理
 *
 * 核心职责：
 *   1. 启动时检测所有 profile 的网关运行状态（PID、端口、健康检查）
 *   2. 自动发现端口冲突并重新分配
 *   3. 启动/停止网关进程
 *
 * 启动检测流程（detectStatus）：
 *   ① 读取 gateway.pid → 获取 PID
 *   ② 读取 config.yaml (platforms.api_server.extra.port/host) → 获取配置端口
 *   ③ PID 存活？
 *      - 否 → 标记为 stopped
 *      - 是 → 继续
 *   ④ 对配置端口做 health check？
 *      - 通过 → 配置与运行状态匹配，注册网关
 *      - 失败 → 用 lsof 查 PID 实际监听端口
 *   ⑤ 实际端口 ≠ 配置端口？
 *      - 是 → 更新 config.yaml 到实际端口，重新 health check，通过则注册
 *      - 否 → 标记为 stopped
 *
 * 端口分配流程（resolvePort，启动前调用）：
 *   ① 读取配置端口
 *   ② 检查是否被已管理的网关占用
 *   ③ 检查是否被外部系统进程占用（TCP bind 测试）
 *   ④ 冲突则从 base+1 递增找空闲端口，并写入 config.yaml
 *
 * 启动模式：
 *   - 正常系统（macOS/Linux）：hermes gateway start/stop（系统服务管理）
 *   - WSL / Docker：hermes gateway run（detached 子进程，手动 kill）
 */
export interface GatewayStatus {
    profile: string;
    port: number;
    host: string;
    url: string;
    running: boolean;
    pid?: number;
}
export declare class GatewayManager {
    /** 已注册的网关：profile name → { pid, port, host, url } */
    private gateways;
    /** 本次启动过程中已分配的端口集合（防止并发分配到相同端口） */
    private allocatedPorts;
    /** 当前活跃的 profile（用于代理路由的默认上游） */
    private activeProfile;
    constructor(activeProfile: string);
    /** 获取 profile 的 home 目录路径 */
    private profileDir;
    /**
     * 从 profile 的 config.yaml 读取 api_server 端口和主机
     * 读取路径：platforms.api_server.extra.port / extra.host
     */
    private readProfilePort;
    /** 从 profile 的 gateway.pid 文件读取 PID（JSON 格式 { "pid": 12345 }） */
    private readPidFile;
    /** 检查进程是否存活（发送信号 0，不实际杀死进程） */
    private isProcessAlive;
    /** 请求 /health 端点，判断网关是否真正就绪 */
    private checkHealth;
    /** 尝试绑定端口，检测端口是否被系统级进程占用 */
    private checkPortAvailable;
    /** 从 base 端口开始递增查找空闲端口（上限 65535） */
    private findFreePort;
    /**
     * 将端口和主机写入 profile 的 config.yaml
     * 写入完整结构：
     *   platforms:
     *     api_server:
     *       enabled: true
     *       key: ''
     *       cors_origins: '*'
     *       extra:
     *         port: <port>
     *         host: <host>
     * 同时清理旧的顶层 port/host（避免 Hermes 读取错误）
     */
    private writeProfilePort;
    /**
     * 为 profile 分配可用端口（启动前调用）
     *
     * 检测顺序：
     *   1. 已管理的网关 + 已分配的端口 → 内存级检查（快）
     *   2. 系统 TCP bind 测试 → 检测外部进程占用
     *   3. 冲突则从 base+1 递增找空闲端口，写入 config.yaml
     */
    private resolvePort;
    /** 获取指定 profile 的网关 URL（代理路由使用） */
    getUpstream(profileName?: string): string;
    /** 读取 profile 的 API_SERVER_KEY（从 .env 文件） */
    getApiKey(profileName?: string): string | null;
    getActiveProfile(): string;
    setActiveProfile(name: string): void;
    /** 列出所有已知 profile 名称（通过 hermes CLI 或文件系统扫描） */
    listProfiles(): Promise<string[]>;
    /**
     * 检测单个 profile 的网关状态（只读，不修改任何进程或配置）
     *
     * 流程：
     *   ① 读 PID 文件 → 检查进程是否存活
     *   ② 读配置端口 → health check
     *   ③ 两者都通过 → 匹配，注册
     *   ④ 否则 → 标记为未运行（不杀进程，由 startAll 处理）
     */
    detectStatus(name: string): Promise<GatewayStatus>;
    /** 检测所有 profile 的网关状态 */
    listAll(): Promise<GatewayStatus[]>;
    /**
     * 启动单个 profile 的网关
     * 启动前自动调用 resolvePort() 确保端口可用且配置完整
     */
    start(name: string): Promise<GatewayStatus>;
    /** 等待网关健康检查通过，最多 15 秒 */
    private waitForReady;
    /**
     * 停止单个 profile 的网关
     * 正常系统用 "gateway stop"，WSL/Docker 直接 kill 进程组
     * 返回前等待 health check 确认网关已真正停止
     */
    stop(name: string, timeoutMs?: number): Promise<void>;
    /** 停止所有已管理的网关（并行执行） */
    stopAll(): Promise<void>;
    /** 扫描所有 profile，检测网关运行状态并注册 */
    detectAllOnStartup(): Promise<void>;
    /**
     * 启动所有未运行的网关
     *
     * 两阶段执行：
     *   Phase 1 — 顺序处理：检查状态、清理旧进程、分配端口
     *   Phase 2 — 并行启动网关进程
     */
    startAll(): Promise<void>;
}
