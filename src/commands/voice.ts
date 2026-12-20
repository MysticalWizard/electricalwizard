import {
  MessageFlags,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from 'discord.js';
import type { SlashCommand } from '#/types.js';
import { requireGuild } from '#/utils/guards.js';
import {
  getVoiceChannelId,
  joinVoice,
  leaveVoice,
  toggleVoiceMute,
} from '#/services/voice.js';

export const command: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('voice')
    .setDescription('Control the bot in voice channels')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('join')
        .setDescription('Join the voice channel you are in'),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName('leave').setDescription('Leave the voice channel'),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName('mute').setDescription('Mute or unmute the bot'),
    ) as SlashCommandBuilder,

  async execute(interaction: ChatInputCommandInteraction) {
    if (!(await requireGuild(interaction))) return;

    switch (interaction.options.getSubcommand()) {
      case 'join':
        await handleJoin(interaction);
        break;
      case 'leave':
        await handleLeave(interaction);
        break;
      case 'mute':
        await handleMute(interaction);
        break;
    }
  },
};

async function handleJoin(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const guild = interaction.guild!;
  const channel = guild.voiceStates.cache.get(interaction.user.id)?.channel;

  if (!channel) {
    await interaction.reply({
      content: 'You need to be in a voice channel first.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (getVoiceChannelId(guild.id) === channel.id) {
    await interaction.reply({
      content: `I'm already in ${channel}.`,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  if (!channel.joinable) {
    await interaction.reply({
      content: `I can't join ${channel}. It may be full, or I may be missing permissions.`,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  // Connecting can take longer than the 3 seconds Discord allows for a reply
  await interaction.deferReply();

  try {
    await joinVoice(channel);
  } catch (error) {
    console.error(`Failed to join voice channel ${channel.id}:`, error);
    await interaction.editReply(`I couldn't connect to ${channel}.`);
    return;
  }

  await interaction.editReply(`Joined ${channel}.`);
}

async function handleLeave(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  if (!leaveVoice(interaction.guild!.id)) {
    await interaction.reply({
      content: "I'm not in a voice channel.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.reply('Left the voice channel.');
}

async function handleMute(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const muted = toggleVoiceMute(interaction.guild!.id);

  if (muted === null) {
    await interaction.reply({
      content: "I'm not connected to a voice channel.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await interaction.reply(muted ? "I'm now muted." : "I'm now unmuted.");
}
