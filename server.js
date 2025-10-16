import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { Client, GatewayIntentBits } from "discord.js";

const TOKEN = process.env.DISCORD_TOKEN;
const USER_ID = process.env.USER_ID;
const PORT = process.env.PORT || 3000;

if (!TOKEN || !USER_ID) {
  console.error("❌ Missing DISCORD_TOKEN or USER_ID in .env file");
  process.exit(1);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.static(__dirname));

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMembers,
  ],
});

let cachedMember = null;

let currentPresence = {
  status: "offline",
  username: "Loading...",
  displayName: "Loading...",
  avatarURL: "https://cdn.discordapp.com/embed/avatars/0.png",
  activities: {
    playing: [],
    listening: [],
    watching: [],
    streaming: [],
    custom: [],
  },
  lastUpdated: new Date().toISOString(),
};

// Cache member on bot ready
client.once("ready", async () => {
  console.log(`✅ Bot logged in as ${client.user.tag}`);

  for (const guild of client.guilds.cache.values()) {
    try {
      const member = await guild.members.fetch(USER_ID);
      if (member) {
        cachedMember = member;
        console.log("✅ Cached member with displayName:", member.displayName);
        break;
      }
    } catch {}
  }

  try {
    const user = await client.users.fetch(USER_ID, { force: true });
    currentPresence.username = user.username;
    currentPresence.displayName = cachedMember?.displayName || user.username;
    currentPresence.avatarURL = user.displayAvatarURL({
      format: "png",
      size: 128,
    });
  } catch (err) {
    console.error("❌ Failed to fetch user:", err);
  }

  app.listen(PORT, () =>
    console.log(`🌐 Server running on http://localhost:${PORT}`),
  );
});

// Update presence
client.on("presenceUpdate", async (oldPresence, newPresence) => {
  if (!newPresence || newPresence.userId !== USER_ID) return;

  const member = newPresence.member || cachedMember;
  const user =
    member?.user || (await client.users.fetch(USER_ID, { force: true }));

  const categories = {
    playing: [],
    listening: [],
    watching: [],
    streaming: [],
    custom: [],
  };
  (newPresence.activities || []).forEach((a) => {
    switch (a.type) {
      case 0:
        categories.playing.push({
          name: a.name,
          details: a.details || "",
          state: a.state || "",
        });
        break;
      case 1:
        categories.streaming.push({
          name: a.name,
          details: a.details || "",
          state: a.state || "",
        });
        break;
      case 2:
        categories.listening.push({
          name: a.name,
          details: a.details || "",
          state: a.state || "",
        });
        break;
      case 3:
        categories.watching.push({
          name: a.name,
          details: a.details || "",
          state: a.state || "",
        });
        break;
      case 4:
        categories.custom.push({
          name: a.name,
          details: a.details || "",
          state: a.state || "",
        });
        break;
    }
  });

  currentPresence = {
    username: user.username,
    displayName: member?.displayName || user.username,
    avatarURL: user.displayAvatarURL({ format: "png", size: 128 }),
    status: newPresence.status || "offline",
    activities: categories,
    lastUpdated: new Date().toISOString(),
  };

  console.log("🎮 Presence updated:", currentPresence);
});

// API endpoint
app.get("/presence", (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.json(currentPresence);
});

// Serve index.html
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

client.login(TOKEN).catch((err) => console.error("❌ Failed to log in:", err));
