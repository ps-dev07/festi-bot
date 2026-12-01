const DEFAULT_BOT_NAME = "FestiBot";
const DEFAULT_COMMAND_ROOT = "festi";

const DEFAULT_COMMAND_DEFINITIONS = {
  rootDescription: "FestiBot commands.",
  player: {
    progress: { name: "progress", description: "View your collection progress." },
    guesses: { name: "guesses", description: "View the keywords you have guessed." },
    leaderboard: { name: "leaderboard", description: "Show the top collectors in this server." },
    theme: { name: "theme", description: "Show the currently active holiday theme." }
  },
  admin: {
    activate: { name: "activate", description: "Activate a plugin permanently or until a time." },
    scheduleAdd: { name: "schedule-add", description: "Schedule a plugin activation window." },
    scheduleList: { name: "schedule-list", description: "Show plugin schedules." },
    scheduleRemove: { name: "schedule-remove", description: "Remove a schedule by id." },
    scheduleClear: { name: "schedule-clear", description: "Clear all schedules." },
    reload: { name: "reload", description: "Reload plugins and base config from disk." },
    branding: { name: "branding", description: "Set or clear global avatar/banner overrides." },
    resetUser: { name: "reset-user", description: "Reset one user's progress for the active plugin." },
    resetPlugin: { name: "reset-plugin", description: "Reset all progress for the active plugin." },
    status: { name: "status", description: "Show plugin and game status details." }
  }
};

const DEFAULT_MESSAGES = {
  deniedModOnly: "Only server admins/mods can run this command.",
  noGuild: "This command can only be used in a server.",
  notConfiguredGuild: "This bot is not configured for this server.",
  reloadDone: "Configuration and plugins reloaded.",
  activationDone: "Plugin activation updated.",
  scheduleAdded: "Schedule added.",
  scheduleRemoved: "Schedule removed.",
  scheduleCleared: "All schedules cleared.",
  brandingUpdated: "Branding override updated.",
  brandingCleared: "Branding override cleared.",
  errorGeneric: "Something went wrong. Check the error log channel."
};

const DEFAULT_GAME_MESSAGES = {
  found: "{USER} found **{ITEM}**.",
  duplicate: "{USER}, you already found **{ITEM}**.",
  cooldown: "{USER}, that one is on cooldown right now.",
  completionDm: "You completed the holiday collection. Nice work.",
  obfuscation: "Invisible-character obfuscation detected and ignored.",
  countingMistakeReaction: "🤔"
};

module.exports = {
  DEFAULT_BOT_NAME,
  DEFAULT_COMMAND_DEFINITIONS,
  DEFAULT_COMMAND_ROOT,
  DEFAULT_GAME_MESSAGES,
  DEFAULT_MESSAGES
};
