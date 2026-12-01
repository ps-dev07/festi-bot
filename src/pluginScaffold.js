const { DEFAULT_COMMAND_DEFINITIONS, DEFAULT_GAME_MESSAGES, DEFAULT_MESSAGES } = require("./constants");

function createPluginScaffold({
  id,
  themeName,
  themeEmoji = "🎉",
  startIso,
  endIso,
  unlockIso,
  schemaRef = "../docs/plugin.schema.json"
}) {
  const normalizedId = String(id || "").trim();
  const normalizedThemeName = String(themeName || "").trim() || deriveThemeNameFromId(normalizedId);

  return {
    $schema: schemaRef,
    id: normalizedId,
    version: 1,
    theme: {
      name: normalizedThemeName,
      emoji: String(themeEmoji || "🎉"),
      description: `${normalizedThemeName} plugin for FestiBot.`
    },
    branding: {
      displayName: "FestiBot",
      avatarUrl: "",
      bannerUrl: ""
    },
    commands: buildDefaultCommands(normalizedThemeName),
    messages: {
      ...DEFAULT_MESSAGES,
      reloadDone: `${normalizedThemeName} plugin data reloaded.`
    },
    logs: {
      awardTemplate: `[${normalizedThemeName}] {USER} found {ITEM} ({COUNT}/{TOTAL})`,
      adminTemplate: `[${normalizedThemeName}] admin action={ACTION} by {USER}`,
      scheduleTemplate: `[${normalizedThemeName}] schedule changed: {DETAILS}`
    },
    games: {
      keywordHunt: {
        enabled: false,
        eventWindow: {
          start: startIso,
          end: endIso
        },
        watchedChannelIds: [],
        cooldown: {
          minMinutes: 2,
          maxMinutes: 8,
          tauntDuringCooldown: true,
          tauntMode: "time",
          tauntMinSeconds: 120,
          tauntEveryAttempts: 5,
          emojiDuringCooldown: {
            enabled: true,
            emojis: ["🚫", "⏳", "❄️"]
          }
        },
        rewards: {
          unlockAt: unlockIso,
          tierOneThreshold: 5,
          roleIds: {}
        },
        messages: {
          ...DEFAULT_GAME_MESSAGES,
          found: `{USER} found **{ITEM}** for ${normalizedThemeName}. ({COUNT}/{TOTAL})`
        },
        keywordGroups: [
          {
            itemName: `${normalizedThemeName} Token`,
            keywords: ["token", normalizedId.replace(/-/g, "")],
            responses: ["{USER} discovered **{ITEM}**. ({COUNT}/{TOTAL})"]
          },
          {
            itemName: `${normalizedThemeName} Charm`,
            keywords: ["charm", "keepsake"],
            responses: ["{USER} discovered **{ITEM}**. ({COUNT}/{TOTAL})"]
          }
        ]
      },
      countingGame: {
        enabled: false,
        channelId: "",
        intervalMinutes: 60,
        mistakeEmojis: ["🤔"]
      },
      ruckus: {
        enabled: false,
        minHours: 2,
        maxHours: 4,
        messages: [`${normalizedThemeName} ruckus message goes here.`]
      }
    }
  };
}

function deriveThemeNameFromId(id) {
  return String(id || "")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function defaultWindowForYear(year) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 1970 || y > 3000) {
    throw new Error(`Invalid year: ${year}`);
  }

  return {
    startIso: new Date(Date.UTC(y, 11, 1, 0, 0, 0, 0)).toISOString(),
    endIso: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999)).toISOString(),
    unlockIso: new Date(Date.UTC(y, 11, 24, 0, 0, 0, 0)).toISOString()
  };
}

function buildDefaultCommands(themeName) {
  return {
    rootDescription: `${themeName} commands for FestiBot.`,
    player: {
      progress: { ...DEFAULT_COMMAND_DEFINITIONS.player.progress },
      guesses: { ...DEFAULT_COMMAND_DEFINITIONS.player.guesses },
      leaderboard: { ...DEFAULT_COMMAND_DEFINITIONS.player.leaderboard },
      theme: { ...DEFAULT_COMMAND_DEFINITIONS.player.theme }
    },
    admin: {
      activate: { ...DEFAULT_COMMAND_DEFINITIONS.admin.activate },
      scheduleAdd: { ...DEFAULT_COMMAND_DEFINITIONS.admin.scheduleAdd },
      scheduleList: { ...DEFAULT_COMMAND_DEFINITIONS.admin.scheduleList },
      scheduleRemove: { ...DEFAULT_COMMAND_DEFINITIONS.admin.scheduleRemove },
      scheduleClear: { ...DEFAULT_COMMAND_DEFINITIONS.admin.scheduleClear },
      reload: { ...DEFAULT_COMMAND_DEFINITIONS.admin.reload },
      branding: { ...DEFAULT_COMMAND_DEFINITIONS.admin.branding },
      resetUser: { ...DEFAULT_COMMAND_DEFINITIONS.admin.resetUser },
      resetPlugin: { ...DEFAULT_COMMAND_DEFINITIONS.admin.resetPlugin },
      status: { ...DEFAULT_COMMAND_DEFINITIONS.admin.status }
    }
  };
}

module.exports = {
  createPluginScaffold,
  defaultWindowForYear,
  deriveThemeNameFromId
};
