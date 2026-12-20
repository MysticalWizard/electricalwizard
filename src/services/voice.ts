import {
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus,
} from '@discordjs/voice';
import type { Guild, VoiceBasedChannel } from 'discord.js';

const READY_TIMEOUT = 15_000;

/**
 * The channel the bot is connected to. Discord can briefly list the bot in a
 * channel after a restart although its connection is gone, so this goes by the
 * connection and not by the member's voice state.
 */
export function getVoiceChannelId(guildId: string): string | null {
  return getVoiceConnection(guildId)?.joinConfig.channelId ?? null;
}

/**
 * Join a voice channel, or move to it if the bot is already in another one in
 * the same server. Rejects if the connection isn't ready in time.
 */
export async function joinVoice(channel: VoiceBasedChannel): Promise<void> {
  const existing = getVoiceConnection(channel.guild.id);
  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: true,
    // Moving to another channel keeps the bot muted if it was.
    selfMute: existing?.joinConfig.selfMute ?? false,
  });

  if (connection !== existing) {
    // An 'error' event without a listener would end the process.
    connection.on('error', (error) => {
      console.error(`Voice error in guild ${channel.guild.id}:`, error);
    });
  }

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, READY_TIMEOUT);
  } catch (error) {
    // It may already be gone, e.g. everyone left while it was connecting.
    if (connection.state.status !== VoiceConnectionStatus.Destroyed) {
      connection.destroy();
    }
    throw error;
  }
}

/** Leave voice in a server. Returns false if the bot wasn't connected. */
export function leaveVoice(guildId: string): boolean {
  const connection = getVoiceConnection(guildId);
  if (!connection) return false;
  connection.destroy();
  return true;
}

/**
 * Toggle the bot's own mute. Returns whether it is now muted, or null if the
 * bot isn't connected.
 */
export function toggleVoiceMute(guildId: string): boolean | null {
  const connection = getVoiceConnection(guildId);
  // Updating a connection that is still being set up would stall it.
  if (connection?.state.status !== VoiceConnectionStatus.Ready) return null;

  const { channelId, selfDeaf, selfMute } = connection.joinConfig;
  connection.rejoin({ channelId, selfDeaf, selfMute: !selfMute });
  return !selfMute;
}

/**
 * Leave once no people share the bot's channel (other bots don't count), and
 * clean up the connection if the bot was disconnected by someone else.
 */
export function leaveVoiceIfAlone(guild: Guild): void {
  const channelId = guild.members.me?.voice.channelId;
  const hasPeople =
    !!channelId &&
    guild.voiceStates.cache.some(
      (state) => state.channelId === channelId && !state.member?.user.bot,
    );
  if (!hasPeople) leaveVoice(guild.id);
}
