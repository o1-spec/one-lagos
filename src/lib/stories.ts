import { StopId, TIMELINE_STOPS } from "./timeline";

export type StoryId = "barber" | "suya";

export interface CharacterStory {
  id: StoryId;
  buttonLabel: string;
  placeName: string;
  captions: Record<StopId, string>;
}

export const CHARACTER_STORIES: Record<StoryId, CharacterStory> = {
  barber: {
    id: "barber",
    buttonLabel: "Barber’s shop",
    placeName: "Tunde’s Barber Shop",
    captions: {
      dawn: "A strip of amber leaks beneath the corrugated shutter as Tunde unlocks the brass padlock. He sets his plastic stool by the low wall before the first customer arrives.",
      midday:
        "With the shutter rolled high against the noon heat, a regular leans back in the chair under the hum of the clippers. Outside, the porch holds a narrow strip of shade.",
      dusk: "As the sky turns copper, Tunde sweeps neat arcs of hair toward the gutter while the shop bulb warms the doorway. One last neighbour pauses to check tomorrow’s hours.",
      night:
        "The corrugated shutter is pulled down and latched for the night. Only the hand-painted scissors sign and chalked opening hours catch the amber spill from next door.",
    },
  },
  suya: {
    id: "suya",
    buttonLabel: "Suya stand",
    placeName: "Musa’s Suya Stand",
    captions: {
      dawn: "The pavement beside the barber’s low wall sits empty in the cool blue light, marked only by a faint ring of ash. The iron grill won’t return until the sun drops.",
      midday:
        "The corner slab stays quiet in the midday glare while Musa threads beef onto thin skewers back in the yard and mixes fresh yaji for the evening crowd.",
      dusk: "Charcoal crackles inside the cut-drum grill as thin smoke curls into the amber air. The first commuters slow at the curb, drawn by the smell of roasting spice.",
      night:
        "Coals burn bright orange against the indigo dark, throwing a wide warm pool across the concrete. Musa folds the last hot order into a square of old newspaper.",
    },
  },
};

/**
 * Maps an initial timestamp to the latest named stop reached.
 */
export function getInitialStoryStop(minutes: number): StopId {
  let latest: StopId = "dawn";
  for (const stop of TIMELINE_STOPS) {
    if (minutes >= stop.minutes) {
      latest = stop.id;
    }
  }
  return latest;
}

/**
 * Updates the active story stop only when scrubbing reaches/crosses the next named stop
 * in either direction, keeping the latest caption steady between stops.
 */
export function getNextStoryStop(
  currentStop: StopId,
  prevMinutes: number,
  nextMinutes: number
): StopId {
  // Exact match on a named stop always selects that stop
  for (const stop of TIMELINE_STOPS) {
    if (Math.abs(nextMinutes - stop.minutes) < 0.5) {
      return stop.id;
    }
  }

  if (nextMinutes > prevMinutes) {
    // Moving forward: update to the highest stop crossed
    let reached: StopId | null = null;
    for (const stop of TIMELINE_STOPS) {
      if (prevMinutes < stop.minutes && nextMinutes >= stop.minutes) {
        reached = stop.id;
      }
    }
    return reached ?? currentStop;
  }

  if (nextMinutes < prevMinutes) {
    // Moving backward: update to the lowest stop crossed
    let reached: StopId | null = null;
    for (let i = TIMELINE_STOPS.length - 1; i >= 0; i--) {
      const stop = TIMELINE_STOPS[i];
      if (prevMinutes > stop.minutes && nextMinutes <= stop.minutes) {
        reached = stop.id;
      }
    }
    return reached ?? currentStop;
  }

  return currentStop;
}
