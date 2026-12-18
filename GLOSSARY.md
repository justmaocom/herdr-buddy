# Herdr Buddy

A virtual cat that lives in a Herdr panel: people care for it, it grows through that care, and it glances at what the coding agents in the current space are doing.

## The Buddy

**Buddy**:
The one cat that lives in the panel (named Mochi until renamed). There is exactly one per Herdr app home.
_Avoid_: pet (as a noun), cat, companion, agent

**Needs**:
Fullness, Hydration, Happiness, Energy and Cleanliness: the five 0–100 values that drift with time and that care restores. Hydration is how much water the Buddy has had, so higher is better. Cleanliness is how clean the Buddy's litter box is.
_Avoid_: stats, attributes

**Sleep**:
What the Buddy does by itself when its Energy is down to 20: it falls asleep, Energy comes back, and it wakes when Energy is back up to 100 or when a person Pets, Feeds, Waters or Plays with it. Woken at 20 Energy or below, it goes back to sleep a minute later. No care action puts it to sleep.
_Avoid_: rest

**XP**:
The ever-growing count of rewarded care; it never goes down.
_Avoid_: points, score

**Level**:
How far the Buddy has grown, read from XP (one level per 100 XP).
_Avoid_: rank, stage

## Care

**Care action**:
One of Pet, Feed, Water, Play or Clean, done by a person for the Buddy.
_Avoid_: command, interaction

**Pet**:
The care action of stroking the Buddy, done by clicking the Buddy itself. In the yard, a press let go without dragging is a click.
_Avoid_: pat, cuddle

**Water**:
The care action of giving the Buddy water, which restores Hydration.
_Avoid_: drink (that is the Visit it starts), hydrate

**Clean**:
The care action of cleaning the Buddy's litter box, which restores Cleanliness. It works while the Buddy sleeps, since the person does it, and it does not wake the Buddy.
_Avoid_: scoop, wash, bathe

**Cooldown**:
The wait after an accepted Pet, Feed, Water or Play before that same action is accepted again.

**Reaction**:
The brief response the Buddy shows to an accepted care action.
_Avoid_: feedback, animation

## Time

**Away time**:
A stretch when Herdr is closed or its window isn't visible; only its first 8 hours count toward Needs.
_Avoid_: offline, idle

**Freeze time**:
The setting that stops time from changing the Needs at all, including Energy recovered by sleeping. While it is on, the Buddy neither falls asleep nor wakes by itself, but an accepted Pet, Feed, Water or Play still wakes it.
_Avoid_: pause decay

## Showing

**Mood**:
How the Buddy feels right now, read from sleep, its Needs and the Agent status; never stored. The Moods are Asleep, Reacting, Hungry, Thirsty, Tired, Dirty, Sad, Curious, Celebrating, Busy and Content.
_Avoid_: visual state, emotion

**Content**:
The Mood when nothing else applies.
_Avoid_: idle (that is an Agent status)

**Pose**:
The drawing of the Buddy that is shown: an animated drawing that loops through its frames. The four Mood Poses (idle, happy, sleep and sad) each also have a still of their first frame, shown while Reduced motion is on. So does the held Pose, the Buddy hanging long and limp from its scruff while a person holds it up. The walk and groom Poses, and the eat, drink and perch Poses of its Visits, show only while the Buddy moves in the yard and have no still.
_Avoid_: sprite, frame (one picture inside a Pose), art state

**Badge**:
The small mark beside the Pose that names the specific Reaction, Need or Agent status behind it.
_Avoid_: icon, emoji

**Wide panel**:
A panel wider than it is tall, such as the strip Herdr docks along the bottom of the window. It lays out as one row. The Buddy roams only in a wide panel.
_Avoid_: horizontal, landscape

**Tall panel**:
A panel at least as tall as it is wide, such as a dock on the right. It lays out as one column under a title.
_Avoid_: vertical, sidebar

## Roaming

**Roaming**:
What a Content or Busy Buddy does by itself in a wide panel: it runs to another spot in the yard, then pauses to sit or groom, again and again, and now and then makes a Visit instead of a run. Each copy of the panel roams on its own, and nothing about it is stored.
_Avoid_: wandering, walking (alone), idle animation

**Visit**:
A trip to a thing in the yard and what the Buddy does there: it perches on the cat tree, scratches the scratching board or uses the litter box by itself, eats beside the food bowl when fed, drinks beside the water bowl when given water, and lies on the bed while asleep. Its Pose is drawn up onto the thing. Nothing about it is stored.
_Avoid_: errand, activity, task

**Pick up**:
What a person does by pressing on the Buddy in the yard and dragging it: the Buddy hangs long and limp by its scruff from the pointer in the held Pose and follows it along the yard, and it does not roam. Letting go drops it onto the nearest spot, where it falls to the floor and roams on. A press let go without dragging is a click, so Pet. Nothing about it is stored.
_Avoid_: drag (alone), carry, lift (that is how far a Visit draws the Pose up)

**Yard**:
The part of a wide panel's row that holds the Pose and takes all the width the other blocks leave. It fills the strip's height up to its left edge, with a thin line between it and the rest of the row. It is furnished as a room behind the Buddy: a warm wall and a wooden floor that follow the theme, and up to nine things, one per spot. The Buddy uses the first five: the window over the food and water bowls, the litter box, the cat tree, the bed and the scratching board. The rest, such as cardboard boxes, are for show.
_Avoid_: lane, ground

**Spot**:
A place in the yard where the Buddy can stand. Spots are as wide as the largest multiple of 32 px that fits the yard's height, the size of each thing in the room, and numbered from 0 at the yard's left edge. The Buddy is drawn smaller than its spot.
_Avoid_: slot, tile

## Coding agents

**Coding agent**:
A program in a Herdr terminal that reports a status (Claude Code, Codex, …). The Buddy only watches them, never drives them.
_Avoid_: agent (alone), bot

**Agent status**:
The most urgent status among the coding agents in the shown space: blocked, done, working, idle, or none.
_Avoid_: agent state, activity
