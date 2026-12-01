# FestiBot

FestiBot runs seasonal games on Discord. A theme can define a keyword hunt, a counting channel, scheduled messages, and optional role rewards. One theme is active at a time.

## Run the bot

1. Install Node.js 24 or newer.
2. Create an app in the [Discord Developer Portal](https://discord.com/developers/applications). Enable **Message Content Intent** and **Server Members Intent** on the **Bot** page. Install the app in a test server with the `bot` and `applications.commands` scopes.
3. Give the bot **View Channels**, **Send Messages**, **Read Message History**, and **Add Reactions** where it plays. **Manage Roles** is needed only for role rewards. The bot's highest role must sit above any reward role.
4. Run these commands in the repository:

   ```sh
   npm ci
   cp .env.example .env
   cp config/config.example.json config/config.json
   ```

5. Set `DISCORD_TOKEN` in `.env`. In `config/config.json`, set `bot.guildId` to your test server ID as a string to register commands in that server. With a null guild ID, commands register globally. Using Discord's Developer Mode, you can copy server, channel, and role IDs from their context menus.
6. Run `npm start`. Try `/festi theme` once the bot is ready. Use a dedicated Discord application because command registration replaces that application's commands in the selected scope.

## Configure a game

Copy the bundled themes locally with `mkdir -p plugins-local && cp plugins/*.json plugins-local/`. Set `runtime.pluginsPath` to `./plugins-local` in your config. Edit the desired theme in that directory.

- For a keyword hunt, set `games.keywordHunt.watchedChannelIds` and the event dates, then turn on `games.keywordHunt.enabled`. Reward role IDs are optional.
- For counting, set `games.countingGame.channelId` and `games.countingGame.enabled`.
- Enable `games.ruckus` to post occasional messages in the keyword hunt channels.
- Optionally set `logs.activityChannelId` and `logs.errorChannelId` to channels the bot can write to. Keep those channels restricted to the people who need the logs.

Server moderators can activate a theme with `/festi activate`, reload edited plugins with `/festi reload`, or schedule theme changes. Run `npm run plugin:new -- --id spring-festival` to scaffold a theme. Move the generated JSON into `plugins-local/` before adding your server settings. See the [plugin format](docs/PLUGIN_FORMAT.md) for the full schema.

For Docker, complete the same `.env`, config, and local plugin steps, then run `docker compose up --build`. Local runs store progress in `data/`; Compose stores it in the `festibot-data` volume.

## Development

Run `npm run check` for syntax checks and tests. Keep your token, configured plugins, and runtime data out of Git.

## License

[MIT](LICENSE)
