async function reactWithFallback(message, emojis) {
  if (!message || !Array.isArray(emojis) || emojis.length === 0) return false;
  const queue = shuffle([...emojis]);
  for (const emoji of queue) {
    try {
      await message.react(emoji);
      return true;
    } catch (err) {
      if (err?.code === 10014 || err?.code === 30010) {
        continue;
      }
      return false;
    }
  }
  return false;
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

module.exports = { reactWithFallback };
