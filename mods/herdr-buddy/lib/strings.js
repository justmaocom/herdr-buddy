export const TITLE = "Herdr Buddy";
export const SETTINGS_GLYPH = "⚙";

export const NEED_LABELS = { fullness: "Fullness", happiness: "Happiness", energy: "Energy" };

export const ACTION_LABELS = { pet: "Pet", feed: "Feed", play: "Play", sleep: "Sleep", wake: "Wake" };

export const MOOD_LABELS = {
  asleep: "Asleep",
  reacting: "Reacting",
  hungry: "Hungry",
  tired: "Tired",
  sad: "Sad",
  curious: "Curious",
  celebrating: "Celebrating",
  busy: "Busy",
  content: "Content",
};

export const REACTIONS = {
  pet: (name) => `${name} purrs ♥`,
  feed: (name) => `${name} is eating`,
  play: (name) => `${name} is playing`,
};

export const REJECTIONS = {
  asleep: (name) => `${name} is asleep`,
  full: (name) => `${name} is full`,
  tooTired: (name) => `${name} is too tired`,
  cooldown: (_name, { secondsLeft }) => `Ready in ${secondsLeft}s`,
  alreadyAwake: (name) => `${name} is already awake`,
  alreadyAsleep: (name) => `${name} is already asleep`,
};

export const levelText = (level) => `Level ${level}`;
export const levelUpText = (level) => `Level ${level}!`;
export const xpText = (level, xp) => `Lv ${level} · ${xp} XP`;
