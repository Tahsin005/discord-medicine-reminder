// src/bot.js
import "dotenv/config";
import { Client, GatewayIntentBits, ChannelType } from "discord.js";

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once("clientReady", () => {
  console.log(`✅ Discord bot ready — logged in as ${client.user.tag}`);
});

export async function sendVoiceReminder(label) {
  const channelId = process.env.TEXT_CHANNEL;
  const momUserId = process.env.MOM_USER_ID;

  if (!channelId || !momUserId) {
    console.error("❌ TEXT_CHANNEL or MOM_USER_ID env variable is not set");
    return;
  }

  let channel;
  try {
    channel = await client.channels.fetch(channelId);
  } catch (err) {
    console.error("❌ Could not fetch channel:", err.message);
    return;
  }

  if (!channel || channel.type !== ChannelType.GuildText) {
    console.error("❌ Channel is not a text channel or not found");
    return;
  }

  await channel.send(
    `🔔 <@${momUserId}> **Time to take your medicine!**\n💊 Reminder: **${label}**`
  );

  console.log(`✅ Reminder sent for: ${label}`);
}

export async function initBot() {
  await client.login(process.env.DISCORD_TOKEN);
}