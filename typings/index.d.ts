import { EventEmitter } from 'events';

export type Snowflake = string;

export interface ClientHeaders {
  [header: string]: string;
}

export interface GatewayOptions {
  capabilities?: number;
}

export interface VoiceOptions {
  connectTimeout?: number;
  debug?: boolean;
  daveDebug?: boolean;
  forceRawPayload?: boolean;
}

export interface ClientOptions {
  os?: string;
  browser?: string;
  device?: string;
  system_locale?: string;
  browser_user_agent?: string;
  browser_version?: string;
  os_version?: string;
  release_channel?: string;
  client_build_number?: number;
  proxy?: string | null;
  headers?: ClientHeaders;
  ws?: GatewayOptions;
  voice?: VoiceOptions;
}

export interface MessageReference {
  message_id: Snowflake;
}

export interface MessageReplyOptions {
  embeds?: unknown[];
  attachments?: unknown[];
  components?: unknown[];
  flags?: number;
}

export interface ThreadOptions {
  name: string;
  autoArchiveDuration?: number;
  rateLimitPerUser?: number;
}

export class DiscordAPIError extends Error {
  public name: 'DiscordAPIError';
  public status: number;
  public method: string;
  public endpoint: string;
  public code?: number;
  public data: any;
  constructor(data: any, status: number, method: string, endpoint: string);
}

export class Collection<K, V> extends Map<K, V> {
  first(): V | undefined;
  first(amount: number): V[];
  last(): V | undefined;
  last(amount: number): V[];
  find(fn: (value: V, key: K, collection: Collection<K, V>) => boolean): V | undefined;
  filter(fn: (value: V, key: K, collection: Collection<K, V>) => boolean): Collection<K, V>;
  map<T>(fn: (value: V, key: K, collection: Collection<K, V>) => T): T[];
  some(fn: (value: V, key: K, collection: Collection<K, V>) => boolean): boolean;
  every(fn: (value: V, key: K, collection: Collection<K, V>) => boolean): boolean;
  reduce<T>(fn: (acc: T, value: V, key: K, collection: Collection<K, V>) => T, initialValue: T): T;
  sweep(fn: (value: V, key: K, collection: Collection<K, V>) => boolean): number;
}

export class RESTManager extends EventEmitter {
  public client: Client;
  public baseURL: string;

  constructor(client: Client);
  raw(method: string, endpoint: string, options?: { body?: unknown; headers?: Record<string, string> }): Promise<any>;
  get(endpoint: string, options?: { headers?: Record<string, string> }): Promise<any>;
  post(endpoint: string, options?: { body?: unknown; headers?: Record<string, string> }): Promise<any>;
  patch(endpoint: string, options?: { body?: unknown; headers?: Record<string, string> }): Promise<any>;
  delete(endpoint: string, options?: { headers?: Record<string, string> }): Promise<any>;
  put(endpoint: string, options?: { body?: unknown; headers?: Record<string, string> }): Promise<any>;
}

export class BaseClient extends EventEmitter {
  public token: string | null;
  public options: ClientOptions;
  public rest: RESTManager;

  constructor(options?: ClientOptions);
  destroy(): void;
}

export class Base {
  public readonly client: Client;
  public id?: Snowflake;

  constructor(client: Client);
  _patch(data: unknown): unknown;
  _update(data: unknown): this;
  toJSON(): Record<string, unknown>;
  valueOf(): Snowflake | undefined;
}

export class User extends Base {
  public username: string;
  public discriminator: string;
  public avatar: string | null;
  public bot: boolean;
  public system: boolean;

  constructor(client: Client, data: any);
  readonly tag: string;
  toString(): string;
}

export class ClientUser extends User {
  public mfaEnabled?: boolean;
  public email?: string | null;
  public phone?: string | null;

  setPresence(presence: { since?: number | null; activities?: unknown[]; status?: string; afk?: boolean }): void;
  setStatus(status: string): void;
  setActivity(activity: unknown): void;
}

export class Guild extends Base {
  public name: string;
  public icon: string | null;
  public ownerId: Snowflake;
  public memberCount?: number;

  constructor(client: Client, data: any);
  toString(): string;
}

export class TextChannel extends Base {
  public name: string | null;
  public guildId?: Snowflake;
  public type?: number;
  public lastMessageId: Snowflake | null;

  constructor(client: Client, data: any);
  send(content: string | Record<string, unknown>, options?: MessageReplyOptions): Promise<Message | null>;
  toString(): string;
}

export class Message extends Base {
  public channelId: Snowflake;
  public guildId?: Snowflake;
  public content?: string;
  public author: User;
  public applicationId: Snowflake | null;
  public timestamp: Date | null;
  public components: unknown[];
  public embeds: unknown[];
  public attachments: unknown[];
  public mentions: unknown[];
  public reactions: unknown[];
  public pinned: boolean;
  public type: number;
  public flags: number;

  constructor(client: Client, data: any);
  readonly channel: TextChannel | null;
  readonly guild: Guild | null;

  reply(content: string | Record<string, unknown>, options?: MessageReplyOptions): Promise<Message | null>;
  delete(): Promise<any>;
  edit(content: string | Record<string, unknown>, options?: MessageReplyOptions): Promise<Message | null>;
  clickButton(customId: string): Promise<any>;
  selectMenu(customId: string, values?: string[]): Promise<any>;
  react(emoji: string): Promise<any>;
  removeReaction(emoji: string, userId?: Snowflake | '@me'): Promise<any>;
  getReactions(emoji: string): Promise<any[]>;
  clearReactions(): Promise<any>;
  pin(): Promise<void>;
  unpin(): Promise<void>;
  crosspost(): Promise<Message | null>;
  startThread(options: ThreadOptions): Promise<any>;
  fetch(): Promise<this>;

  static bulkDelete(channelId: Snowflake, messageIds: Snowflake[], client: Client): Promise<any>;
}

export class BaseManager {
  public readonly client: Client;
  constructor(client: Client);
}

export class DataManager<K extends string, V extends Base> extends BaseManager {
  public readonly holds: new (client: Client, data: any) => V;
  resolve(data: K | V | { id?: K } | null): V | { id?: K } | null;
  resolveId(data: K | V | { id?: K } | null): K | null;
}

export class CachedManager<K extends string, V extends Base> extends DataManager<K, V> {
  public cache: Collection<K, V>;

  constructor(client: Client, holds: new (client: Client, data: any) => V, iterable?: Iterable<[K, V]>);
  _add(data: any, cache?: boolean): V | null;
  _remove(id: K | { id?: K }): V | null;
}

export class GuildManager extends CachedManager<Snowflake, Guild> {
  constructor(client: Client);

  join(inviteCode: string, options?: { bypassScreening?: boolean; bypassVerification?: boolean }): Promise<Guild | null>;
  leave(guildId: Snowflake): Promise<void>;
  fetch(guildId: Snowflake): Promise<Guild | null>;
  getPreview(guildId: Snowflake): Promise<any>;
  createInvite(channelId: Snowflake, options?: { maxAge?: number; maxUses?: number; temporary?: boolean; unique?: boolean }): Promise<any>;
  getInvites(guildId: Snowflake): Promise<any[]>;
  getChannels(guildId: Snowflake): Promise<any[]>;
  getMembers(guildId: Snowflake, options?: { limit?: number; after?: Snowflake }): Promise<any[]>;
  getBans(guildId: Snowflake): Promise<any[]>;
  getRoles(guildId: Snowflake): Promise<any[]>;
  search(query: string, options?: { limit?: number }): Promise<any[]>;
}

export class ChannelManager extends CachedManager<Snowflake, TextChannel> {
  constructor(client: Client);
  fetch(channelId: Snowflake, options?: { force?: boolean; cache?: boolean }): Promise<TextChannel | null>;
  send(channelId: Snowflake, content: string | Record<string, unknown>, options?: MessageReplyOptions): Promise<Message | null>;
}

export class UserManager extends CachedManager<Snowflake, User> {
  constructor(client: Client);
  fetch(userId: Snowflake, options?: { force?: boolean; cache?: boolean }): Promise<User | null>;

  get(id: Snowflake): User | undefined;
  set(id: Snowflake, value: User): Collection<Snowflake, User>;
  has(id: Snowflake): boolean;
  delete(id: Snowflake): boolean;
}

// ── Voice Types ──────────────────────────────────────────────────

export interface AudioQueueInfo {
  current: { source: string; options: Record<string, unknown> } | null;
  queue: Array<{ source: string; options: Record<string, unknown> }>;
  isPlaying: boolean;
  isPaused: boolean;
  volume: number;
}

export interface VoiceDiagnosticInfo {
  guildId: Snowflake;
  channelId: Snowflake;
  state: string;
  isPlaying: boolean;
  isPaused: boolean;
  volume: number;
  queueLength: number;
  destroyed: boolean;
  lastDisconnect: Record<string, unknown> | null;
  lastError: Record<string, unknown> | null;
  stateHistory: Array<Record<string, unknown>>;
}

export interface DisconnectInfo {
  guildId: Snowflake;
  channelId: Snowflake;
  code?: number;
  reason?: string;
  recoverable: boolean;
  moved: boolean;
}

/**
 * GuildVoiceBackend - Single @discordjs/voice-based backend for guild voice connections.
 */
export class GuildVoiceBackend extends EventEmitter {
  public manager: VoiceManager;
  public guildId: Snowflake;
  public channelId: Snowflake;
  public isDm: boolean;
  public isPlaying: boolean;
  public isPaused: boolean;

  constructor(manager: VoiceManager, guildId: Snowflake, channelId: Snowflake);

  join(timeoutMs?: number): Promise<this>;
  leave(): void;
  moveTo(newChannelId: Snowflake): Promise<this>;
  destroy(): void;

  play(fileOrStream: string | import('stream').Readable, options?: { volume?: number }): void;
  stop(): void;
  pause(): boolean;
  resume(): boolean;
  queue(fileOrStream: string | import('stream').Readable, options?: { volume?: number }): void;
  skip(): void;
  clearQueue(): void;
  getQueueInfo(): AudioQueueInfo;
  setVolume(volumePercent: number): void;

  getDiagnosticInfo(): VoiceDiagnosticInfo;

  // Events
  on(event: 'ready', listener: () => void): this;
  on(event: 'disconnect', listener: (info: DisconnectInfo) => void): this;
  on(event: 'error', listener: (error: Error) => void): this;
  on(event: 'destroyed', listener: () => void): this;
  on(event: 'play', listener: () => void): this;
  on(event: 'finish', listener: () => void): this;
  on(event: 'pause', listener: () => void): this;
  on(event: 'resume', listener: () => void): this;
}

export class GuildVoiceBackend extends EventEmitter {
  public manager: VoiceManager;
  public guildId: Snowflake;
  public channelId: Snowflake;
  public isDm: false;
  public isPlaying: boolean;
  public isPaused: boolean;
  public volume: number;
  public playbackQueue: any[];

  join(timeoutMs?: number): Promise<this>;
  leave(): void;
  destroy(): void;
  moveTo(newChannelId: Snowflake): Promise<this>;
  play(fileOrStream: string | import('stream').Readable, options?: { volume?: number; inputType?: any; metadata?: any }): void;
  stop(): void;
  pause(): boolean;
  resume(): boolean;
  queue(fileOrStream: string | import('stream').Readable, options?: { volume?: number }): void;
  skip(): void;
  clearQueue(): void;
  getQueueInfo(): any;
  setVolume(volumePercent: number): void;
  getDiagnosticInfo(): any;
}

export class DmVoiceConnection extends EventEmitter {
  public manager: VoiceManager;
  public channelId: Snowflake;
  public isDm: true;
  public session_id: string | null;
  public token: string | null;
  public endpoint: string | null;
  public player: any;
  public vws: any;
  public udp: any;

  _connectIfReady(): void;
  destroy(): void;
}

/**
 * VoiceManager - Manages both guild voice (via GuildVoiceBackend) and DM voice calls.
 */
export class VoiceManager extends EventEmitter {
  public client: Client;
  public connections: Collection<Snowflake, GuildVoiceBackend>;
  public dmConnections: Collection<Snowflake, DmVoiceConnection>;
  readonly cache: Collection<Snowflake, GuildVoiceBackend>;

  constructor(client: Client);

  // Guild Voice
  joinChannel(guildId: Snowflake, channelId: Snowflake): Promise<GuildVoiceBackend>;
  leaveChannel(guildId: Snowflake): void;

  // DM Voice
  joinDmChannel(channelId: Snowflake): Promise<DmVoiceConnection>;
  leaveDmChannel(channelId: Snowflake): void;
  playDmAudio(channelId: Snowflake, fileOrStream: string | import('stream').Readable, options?: { volume?: number }): Promise<void>;
  streamInDm(channelId: Snowflake, streamType?: string): Promise<void>;
  stopStreamInDm(channelId: Snowflake): Promise<void>;
  setDmVolume(channelId: Snowflake, volumePercent: number): void;
}

export class WebSocketManager extends EventEmitter {
  public client: Client;
  public ws: any;
  public gatewayURL: string;
  public sequence: number | null;
  public sessionID: string | null;

  constructor(client: Client);
  connect(): void;
  send(packet: unknown): void;
  disconnect(): void;
}

export class CustomStatus {
  public type: number;
  public name: string;
  public state: string | null;
  public emoji: { name: string; id: string | null; animated: boolean } | null;

  setState(state: string): this;
  setEmoji(emojiName: string, emojiId?: string | null, animated?: boolean): this;
  toJSON(): any;
}

export class RichPresence {
  public name: string | null;
  public type: number;
  public url: string | null;
  public details: string | null;
  public state: string | null;
  public application_id: string | null;
  public timestamps: Record<string, number> | null;
  public assets: Record<string, string> | null;

  setName(name: string): this;
  setType(type: number): this;
  setURL(url: string): this;
  setDetails(details: string): this;
  setState(state: string): this;
  setApplicationId(id: string): this;
  setStartTimestamp(timestamp: number): this;
  setEndTimestamp(timestamp: number): this;
  setAssets(largeImage?: string, largeText?: string, smallImage?: string, smallText?: string): this;
  toJSON(): any;
}

export const Constants: {
  GatewayOpcodes: Record<string, number>;
  GatewayEvents: Record<string, string>;
  ChannelTypes: Record<string, number>;
  MessageFlags: Record<string, number>;
  PresenceStatus: Record<string, string>;
  Defaults: Record<string, string | number>;
};

export class Options {
  static createDefault(provided?: ClientOptions): ClientOptions;
  static validate(options: ClientOptions): void;
}

export class Client extends BaseClient {
  public uniqueId: string;
  public deviceFingerprint: string;
  public ws: WebSocketManager;
  public guilds: GuildManager;
  public channels: ChannelManager;
  public users: UserManager;
  public voice: VoiceManager;
  public user: ClientUser | null;

  constructor(options?: ClientOptions);
  login(token: string): Promise<string>;
}
