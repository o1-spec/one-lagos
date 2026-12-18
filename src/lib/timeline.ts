export const START_MINUTES = 6 * 60; // 6:00 AM (360)
export const END_MINUTES = 22 * 60; // 10:00 PM (1320)
export const SPAN_MINUTES = END_MINUTES - START_MINUTES; // 960 minutes (16 hours)

export type StopId = "dawn" | "midday" | "dusk" | "night";

export interface TimelineStop {
  id: StopId;
  minutes: number;
  timeLabel: string;
  shortTime: string;
  label: string;
  positionPercent: number;
}

export const TIMELINE_STOPS: readonly TimelineStop[] = [
  {
    id: "dawn",
    minutes: 360, // 6:00 AM
    timeLabel: "6:00 AM",
    shortTime: "6 AM",
    label: "Dawn",
    positionPercent: 0,
  },
  {
    id: "midday",
    minutes: 720, // 12:00 PM
    timeLabel: "12:00 PM",
    shortTime: "12 PM",
    label: "Midday",
    positionPercent: ((720 - START_MINUTES) / SPAN_MINUTES) * 100, // 37.5%
  },
  {
    id: "dusk",
    minutes: 1110, // 6:30 PM
    timeLabel: "6:30 PM",
    shortTime: "6:30 PM",
    label: "Dusk",
    positionPercent: ((1110 - START_MINUTES) / SPAN_MINUTES) * 100, // 78.125%
  },
  {
    id: "night",
    minutes: 1320, // 10:00 PM
    timeLabel: "10:00 PM",
    shortTime: "10 PM",
    label: "Night",
    positionPercent: 100,
  },
] as const;

export function clampMinutes(minutes: number): number {
  return Math.max(START_MINUTES, Math.min(END_MINUTES, minutes));
}

export function minutesToProgress(minutes: number): number {
  return (clampMinutes(minutes) - START_MINUTES) / SPAN_MINUTES;
}

export function minutesToHoursSinceDawn(minutes: number): number {
  return (clampMinutes(minutes) - START_MINUTES) / 60;
}

export function formatMinutes(minutes: number): string {
  const rounded = Math.round(clampMinutes(minutes));
  const totalHours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  const period = totalHours >= 12 ? "PM" : "AM";
  const hour12 = totalHours % 12 === 0 ? 12 : totalHours % 12;
  const minsPadded = mins.toString().padStart(2, "0");
  return `${hour12}:${minsPadded} ${period}`;
}

export function getPeriodLabel(minutes: number): string {
  const m = clampMinutes(minutes);
  if (m < 510) return "Dawn"; // 6:00 AM – 8:29 AM
  if (m < 660) return "Morning"; // 8:30 AM – 10:59 AM
  if (m < 870) return "Midday"; // 11:00 AM – 2:29 PM
  if (m < 1035) return "Afternoon"; // 2:30 PM – 5:14 PM
  if (m < 1185) return "Dusk"; // 5:15 PM – 7:44 PM
  return "Night"; // 7:45 PM – 10:00 PM
}

export function getActiveStopId(minutes: number): StopId | null {
  for (const stop of TIMELINE_STOPS) {
    if (Math.abs(minutes - stop.minutes) <= 20) {
      return stop.id;
    }
  }
  return null;
}
