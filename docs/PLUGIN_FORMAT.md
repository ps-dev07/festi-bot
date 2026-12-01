# Plugin Format (JSON)

Each JSON file in the configured plugin directory defines one holiday theme.
Use `"$schema": "../docs/plugin.schema.json"` at the top of each plugin for IDE validation/autocomplete.

Required top-level keys:
- `id`: unique plugin id (`[a-z0-9-_]`, 2-64 chars)
- `version`: numeric version
- `theme`: `{ name, emoji, description? }`
- `commands`: command names/descriptions for player/admin command capabilities
- `games`: game configuration for keyword hunt/counting/ruckus

## Minimal Skeleton

```json
{
  "$schema": "../docs/plugin.schema.json",
  "id": "my-holiday-plugin",
  "version": 1,
  "theme": {
    "name": "My Holiday",
    "emoji": "🎉"
  },
  "commands": {
    "rootDescription": "Commands for My Holiday",
    "player": {
      "progress": { "name": "progress", "description": "Show progress" },
      "guesses": { "name": "guesses", "description": "Show guesses" },
      "leaderboard": { "name": "leaderboard", "description": "Show top collectors" },
      "theme": { "name": "theme", "description": "Show active theme" }
    },
    "admin": {
      "activate": { "name": "activate", "description": "Activate plugin" },
      "scheduleAdd": { "name": "schedule-add", "description": "Add schedule" },
      "scheduleList": { "name": "schedule-list", "description": "List schedules" },
      "scheduleRemove": { "name": "schedule-remove", "description": "Remove schedule" },
      "scheduleClear": { "name": "schedule-clear", "description": "Clear schedules" },
      "reload": { "name": "reload", "description": "Reload plugins" },
      "branding": { "name": "branding", "description": "Branding override" },
      "resetUser": { "name": "reset-user", "description": "Reset one user's progress" },
      "resetPlugin": { "name": "reset-plugin", "description": "Reset all progress for the active plugin" },
      "status": { "name": "status", "description": "Status" }
    }
  },
  "games": {
    "keywordHunt": {
      "enabled": false,
      "eventWindow": {
        "start": "2027-01-01T00:00:00.000Z",
        "end": "2027-01-31T23:59:59.999Z"
      },
      "watchedChannelIds": [],
      "cooldown": {
        "minMinutes": 1,
        "maxMinutes": 5,
        "tauntDuringCooldown": true,
        "tauntMode": "time",
        "tauntMinSeconds": 60,
        "tauntEveryAttempts": 3,
        "emojiDuringCooldown": {
          "enabled": false,
          "emojis": ["🚫"]
        }
      },
      "rewards": {
        "unlockAt": "2027-01-20T00:00:00.000Z",
        "tierOneThreshold": 5,
        "roleIds": {}
      },
      "messages": {
        "found": "{USER} found **{ITEM}** ({COUNT}/{TOTAL})",
        "duplicate": "{USER}, you already found **{ITEM}**",
        "cooldown": "{USER}, that item is still on cooldown",
        "completionDm": "You completed this collection.",
        "obfuscation": "Obfuscation detected and ignored."
      },
      "keywordGroups": [
        {
          "itemName": "Sample Item",
          "keywords": ["sample", "demo"],
          "responses": ["{USER} found **{ITEM}**"]
        }
      ]
    },
    "countingGame": {
      "enabled": false,
      "channelId": "",
      "intervalMinutes": 60,
      "mistakeEmojis": ["🤔"]
    },
    "ruckus": {
      "enabled": false,
      "minHours": 2,
      "maxHours": 4,
      "messages": ["Sample ruckus message"]
    }
  }
}
```

## Notes

- Subcommand names must be unique within a plugin.
- Add your own channel IDs as strings before enabling a game. Reward roles are optional.
- Keep server-specific plugin files in the ignored `plugins-local/` directory.
- Exactly one theme is active at runtime.
- You can activate plugins permanently, until a timestamp, or via schedules.
- Scaffold a new plugin with `npm run plugin:new -- --id <plugin-id>`.
