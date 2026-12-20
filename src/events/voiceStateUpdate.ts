import { Events } from 'discord.js';
import type { Event } from '#/types.js';
import { leaveVoiceIfAlone } from '#/services/voice.js';

export const event: Event<Events.VoiceStateUpdate> = {
  name: Events.VoiceStateUpdate,
  once: false,
  execute(oldState, newState) {
    const botId = newState.client.user.id;
    // Until the bot's own join arrives, it would look like it has no channel.
    if (newState.id !== botId && !newState.guild.members.me?.voice.channelId) {
      return;
    }
    // Muting, streaming and the like don't change who is in the channel.
    if (oldState.channelId === newState.channelId) return;

    leaveVoiceIfAlone(newState.guild);
  },
};
