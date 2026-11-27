# Herdr Buddy

A virtual cat that lives in a Herdr panel: people care for it, it grows through that care, and it glances at what the coding agents in the current space are doing.

## The Buddy

**Buddy**:
The one cat that lives in the panel (named Mochi until renamed). There is exactly one per Herdr app home.
_Avoid_: pet (as a noun), cat, companion, agent

**Needs**:
Fullness, Happiness and Energy: the three 0–100 values that drift with time and that care restores.
_Avoid_: stats, attributes

**XP**:
The ever-growing count of rewarded care; it never goes down.
_Avoid_: points, score

**Level**:
How far the Buddy has grown, read from XP (one level per 100 XP).
_Avoid_: rank, stage

## Care

**Care action**:
One of Pet, Feed, Play, Sleep or Wake, done by a person to the Buddy.
_Avoid_: command, interaction

**Pet**:
The care action of stroking the Buddy; clicking the Buddy does the same.
_Avoid_: pat, cuddle

**Sleep**:
The care action that puts the Buddy to bed; it stays asleep until Wake.
_Avoid_: rest

**Cooldown**:
The wait after an accepted Pet, Feed or Play before that same action is accepted again.

**Reaction**:
The brief response the Buddy shows to an accepted care action.
_Avoid_: feedback, animation

## Time

**Away time**:
A stretch when Herdr is closed or its window isn't visible; only its first 8 hours count toward Needs.
_Avoid_: offline, idle

**Freeze time**:
The setting that stops time from changing the Needs at all, including Energy recovered by sleeping.
_Avoid_: pause decay

## Showing

**Mood**:
How the Buddy feels right now, read from sleep, its Needs and the Agent status; never stored. The Moods are Asleep, Reacting, Hungry, Tired, Sad, Curious, Celebrating, Busy and Content.
_Avoid_: visual state, emotion

**Content**:
The Mood when nothing else applies.
_Avoid_: idle (that is an Agent status)

**Pose**:
The drawing of the Buddy that is shown.
_Avoid_: sprite, frame, art state

**Badge**:
The small mark beside the Pose that names the specific Reaction, Need or Agent status behind it.
_Avoid_: icon, emoji

## Coding agents

**Coding agent**:
A program in a Herdr terminal that reports a status (Claude Code, Codex, …). The Buddy only watches them, never drives them.
_Avoid_: agent (alone), bot

**Agent status**:
The most urgent status among the coding agents in the shown space: blocked, done, working, idle, or none.
_Avoid_: agent state, activity
