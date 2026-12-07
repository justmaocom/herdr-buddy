import { NAME_MAX_CODE_POINTS } from "./constants.js";

export const TITLE = "Herdr Buddy";
export const SETTINGS_GLYPH = "⚙";
export const SETTINGS_TITLE = "Settings";

export const NEED_LABELS = { fullness: "Fullness", hydration: "Hydration", happiness: "Happiness", energy: "Energy", cleanliness: "Cleanliness" };

export const ACTION_LABELS = { pet: "Pet", feed: "Feed", water: "Water", play: "Play", clean: "Clean", sleep: "Sleep", wake: "Wake" };

export const MOOD_LABELS = {
  asleep: "Asleep",
  reacting: "Reacting",
  hungry: "Hungry",
  thirsty: "Thirsty",
  tired: "Tired",
  sad: "Sad",
  dirty: "Dirty",
  curious: "Curious",
  celebrating: "Celebrating",
  busy: "Busy",
  content: "Content",
};

// Keyed by the space status Herdr reports, with "none" for no status.
export const AGENT_STATUS_LINES = {
  working: "A coding agent is working",
  blocked: "A coding agent needs you",
  done: "A coding agent is done",
  idle: "Coding agents are idle",
  none: "No coding agents here",
};

export const REACTIONS = {
  pet: (name) => `${name} purrs ♥`,
  feed: (name) => `${name} is eating`,
  water: (name) => `${name} is drinking`,
  play: (name) => `${name} is playing`,
  clean: (name) => `${name}'s litter box is clean`,
};

export const REJECTIONS = {
  asleep: (name) => `${name} is asleep`,
  full: (name) => `${name} is full`,
  quenched: (name) => `${name} isn't thirsty`,
  tooTired: (name) => `${name} is too tired`,
  clean: (name) => `${name}'s litter box is already clean`,
  cooldown: (_name, { secondsLeft }) => `Ready in ${secondsLeft}s`,
  alreadyAwake: (name) => `${name} is already awake`,
  alreadyAsleep: (name) => `${name} is already asleep`,
};

export const levelUpText = (level) => `Level ${level}!`;
export const xpText = (level, xp) => `Lv ${level} · ${xp} XP`;

export const NAME_LABEL = "Name";
export const NAME_SAVED = "Name saved";
export const SAVE_NAME_GLYPH = "✓";
export const SAVE_NAME = "Save name";
export const DISCARD_NAME_GLYPH = "✕";
export const DISCARD_NAME = "Discard changes";
export const NAME_REJECTIONS = {
  empty: "Enter a name",
  control: "No control characters",
  tooLong: `${NAME_MAX_CODE_POINTS} characters at most`,
};

export const SETTING_LABELS = { agentSync: "Agent sync", freezeTime: "Freeze time", reducedMotion: "Reduced motion" };
export const onOffText = (on) => (on ? "On" : "Off");

export const RESET = "Reset";
export const CONFIRM_RESET = "Confirm reset";
export const CANCEL = "Cancel";
export const resetPrompt = (name) => `Reset ${name}? Everything starts over.`;
export const DONE = "Done";
