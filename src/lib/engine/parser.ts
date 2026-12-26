import type { EnergyLevel, ParsedCapture } from '../types';

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const WEEKDAYS: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

interface ParsedTime {
  hours: number;
  minutes: number;
}

function parseTimeFragment(fragment: string): ParsedTime | null {
  const lower = fragment.trim().toLowerCase();
  if (lower === 'noon') return { hours: 12, minutes: 0 };
  if (lower === 'midnight') return { hours: 23, minutes: 59 };
  if (lower === 'eod' || lower === 'end of day') return { hours: 17, minutes: 0 };

  const ampmMatch = lower.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0;
    const meridiem = ampmMatch[3];
    if (hours < 1 || hours > 12 || minutes > 59) return null;
    if (meridiem === 'pm' && hours !== 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    return { hours, minutes };
  }

  const militaryMatch = lower.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (militaryMatch) {
    return {
      hours: parseInt(militaryMatch[1], 10),
      minutes: parseInt(militaryMatch[2], 10),
    };
  }

  return null;
}

export function formatAnchorTimestamp(isoString: string, now: Date = new Date()): string {
  const target = new Date(isoString);
  if (Number.isNaN(target.getTime())) return '';

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const dayDiff = Math.round((startOfTarget.getTime() - startOfToday.getTime()) / 86400000);

  const timeStr = target.toLocaleTimeString([], {
    hour: 'numeric',
    minute: target.getMinutes() === 0 ? undefined : '2-digit',
  });

  if (dayDiff === 0) return `Today, ${timeStr}`;
  if (dayDiff === 1) return `Tomorrow, ${timeStr}`;
  if (dayDiff === -1) return `Yesterday, ${timeStr}`;
  if (dayDiff > 1 && dayDiff <= 6) {
    const weekday = target.toLocaleDateString([], { weekday: 'short' });
    return `${weekday}, ${timeStr}`;
  }

  const datePart = target.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `${datePart}, ${timeStr}`;
}

function detectDateOrTime(text: string, now: Date): ParsedCapture['detectedAnchor'] {
  const timePattern =
    '(?:(?:at\\s+)?(?:\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)|(?:[01]?\\d|2[0-3]):[0-5]\\d|noon|eod|end of day))';

  // 1. Relative durations: "in 2 hours", "in 45 mins", "in 3 days"
  const relativeMatch = text.match(/\bin\s+(\d+)\s*(min|mins|minute|minutes|hr|hrs|hour|hours|day|days)\b/i);
  if (relativeMatch) {
    const amount = parseInt(relativeMatch[1], 10);
    const unit = relativeMatch[2].toLowerCase();
    const target = new Date(now.getTime());
    if (unit.startsWith('min')) target.setMinutes(target.getMinutes() + amount);
    else if (unit.startsWith('h')) target.setHours(target.getHours() + amount);
    else target.setDate(target.getDate() + amount);
    return {
      deadlineAt: target.toISOString(),
      matchedPhrase: relativeMatch[0],
      displayLabel: formatAnchorTimestamp(target.toISOString(), now),
    };
  }

  // 2. ISO date: YYYY-MM-DD [time]
  const isoRegex = new RegExp(`\\b(\\d{4})-(\\d{2})-(\\d{2})(?:\\s+${timePattern})?\\b`, 'i');
  const isoMatch = text.match(isoRegex);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    const timeFrag = isoMatch[0].replace(/^\d{4}-\d{2}-\d{2}\s*/, '').replace(/^at\s+/i, '');
    const parsedTime = timeFrag ? parseTimeFragment(timeFrag) : null;
    const target = new Date(year, month, day, parsedTime?.hours ?? 17, parsedTime?.minutes ?? 0, 0, 0);
    if (!Number.isNaN(target.getTime())) {
      return {
        deadlineAt: target.toISOString(),
        matchedPhrase: isoMatch[0],
        displayLabel: formatAnchorTimestamp(target.toISOString(), now),
      };
    }
  }

  // 3. Named month & day: "Dec 30 5pm", "January 5 at 10:30am"
  const monthNames = Object.keys(MONTHS).join('|');
  const monthRegex = new RegExp(
    `\\b(?:by\\s+|on\\s+)?(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:(?:,|\\s+at)?\\s+${timePattern})?\\b`,
    'i'
  );
  const monthMatch = text.match(monthRegex);
  if (monthMatch) {
    const monthIndex = MONTHS[monthMatch[1].toLowerCase()];
    const day = parseInt(monthMatch[2], 10);
    if (day >= 1 && day <= 31) {
      const rest = monthMatch[0]
        .replace(new RegExp(`^(?:by\\s+|on\\s+)?${monthMatch[1]}\\s+${monthMatch[2]}(?:st|nd|rd|th)?(?:,|\\s+at)?\\s*`, 'i'), '')
        .replace(/^at\s+/i, '');
      const parsedTime = rest ? parseTimeFragment(rest) : null;
      let year = now.getFullYear();
      let target = new Date(year, monthIndex, day, parsedTime?.hours ?? 17, parsedTime?.minutes ?? 0, 0, 0);
      // If date has already passed by more than a day, assume next year
      if (target.getTime() < now.getTime() - 86400000) {
        year += 1;
        target = new Date(year, monthIndex, day, parsedTime?.hours ?? 17, parsedTime?.minutes ?? 0, 0, 0);
      }
      return {
        deadlineAt: target.toISOString(),
        matchedPhrase: monthMatch[0],
        displayLabel: formatAnchorTimestamp(target.toISOString(), now),
      };
    }
  }

  // 4. Today / Tonight / Tomorrow [+ optional time]
  const dayWordRegex = new RegExp(
    `\\b(?:by\\s+)?(today|tonight|tomorrow)(?:\\s+${timePattern})?\\b`,
    'i'
  );
  const dayWordMatch = text.match(dayWordRegex);
  if (dayWordMatch) {
    const word = dayWordMatch[1].toLowerCase();
    const rest = dayWordMatch[0]
      .replace(/^(?:by\s+)?(?:today|tonight|tomorrow)\s*/i, '')
      .replace(/^at\s+/i, '');
    const parsedTime = rest ? parseTimeFragment(rest) : null;
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 17, 0, 0, 0);
    if (word === 'tomorrow') {
      target.setDate(target.getDate() + 1);
      target.setHours(parsedTime?.hours ?? 10, parsedTime?.minutes ?? 0, 0, 0);
    } else if (word === 'tonight') {
      target.setHours(parsedTime?.hours ?? 20, parsedTime?.minutes ?? 0, 0, 0);
    } else {
      target.setHours(parsedTime?.hours ?? 17, parsedTime?.minutes ?? 0, 0, 0);
    }
    return {
      deadlineAt: target.toISOString(),
      matchedPhrase: dayWordMatch[0],
      displayLabel: formatAnchorTimestamp(target.toISOString(), now),
    };
  }

  // 5. Weekdays: "Friday 5pm", "next Tuesday at 2pm", "by Thu EOD"
  const weekdayNames = Object.keys(WEEKDAYS).join('|');
  const weekdayRegex = new RegExp(
    `\\b(?:(?:by|on)\\s+)?(?:(this|next)\\s+)?(${weekdayNames})(?:\\s+${timePattern})?\\b`,
    'i'
  );
  const weekdayMatch = text.match(weekdayRegex);
  if (weekdayMatch) {
    const qualifier = weekdayMatch[1]?.toLowerCase();
    const targetWeekday = WEEKDAYS[weekdayMatch[2].toLowerCase()];
    const rest = weekdayMatch[0]
      .replace(new RegExp(`^(?:(?:by|on)\\s+)?(?:(?:this|next)\\s+)?${weekdayMatch[2]}\\s*`, 'i'), '')
      .replace(/^at\s+/i, '');
    const parsedTime = rest ? parseTimeFragment(rest) : null;

    const currentWeekday = now.getDay();
    let delta = (targetWeekday - currentWeekday + 7) % 7;
    if (delta === 0) {
      // If same weekday and no future time today, or explicitly "next"
      if (qualifier === 'next') {
        delta = 7;
      } else {
        const candidate = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          parsedTime?.hours ?? 17,
          parsedTime?.minutes ?? 0
        );
        if (candidate.getTime() <= now.getTime()) {
          delta = 7;
        }
      }
    } else if (qualifier === 'next' && delta <= 2) {
      delta += 7;
    }

    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + delta,
      parsedTime?.hours ?? 17,
      parsedTime?.minutes ?? 0,
      0,
      0
    );
    return {
      deadlineAt: target.toISOString(),
      matchedPhrase: weekdayMatch[0],
      displayLabel: formatAnchorTimestamp(target.toISOString(), now),
    };
  }

  // 6. Slash date: MM/DD [time]
  const slashRegex = new RegExp(`\\b(\\d{1,2})/(\\d{1,2})(?:\\s+${timePattern})?\\b`, 'i');
  const slashMatch = text.match(slashRegex);
  if (slashMatch) {
    const month = parseInt(slashMatch[1], 10) - 1;
    const day = parseInt(slashMatch[2], 10);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      const rest = slashMatch[0].replace(/^\d{1,2}\/\d{1,2}\s*/, '').replace(/^at\s+/i, '');
      const parsedTime = rest ? parseTimeFragment(rest) : null;
      let year = now.getFullYear();
      let target = new Date(year, month, day, parsedTime?.hours ?? 17, parsedTime?.minutes ?? 0, 0, 0);
      if (target.getTime() < now.getTime() - 86400000) {
        year += 1;
        target = new Date(year, month, day, parsedTime?.hours ?? 17, parsedTime?.minutes ?? 0, 0, 0);
      }
      return {
        deadlineAt: target.toISOString(),
        matchedPhrase: slashMatch[0],
        displayLabel: formatAnchorTimestamp(target.toISOString(), now),
      };
    }
  }

  // 7. Standalone explicit clock time: "at 5pm", "3:30pm", "by EOD"
  const standaloneTimeRegex = /\b(?:by\s+|at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)|eod|end of day)\b/i;
  const standaloneMatch = text.match(standaloneTimeRegex);
  if (standaloneMatch) {
    const parsedTime = parseTimeFragment(standaloneMatch[1]);
    if (parsedTime) {
      const target = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        parsedTime.hours,
        parsedTime.minutes,
        0,
        0
      );
      if (target.getTime() <= now.getTime()) {
        target.setDate(target.getDate() + 1);
      }
      return {
        deadlineAt: target.toISOString(),
        matchedPhrase: standaloneMatch[0],
        displayLabel: formatAnchorTimestamp(target.toISOString(), now),
      };
    }
  }

  return null;
}

/**
 * Parses raw capture bar input, extracting strictly optional inline shorthand
 * (!low, !focus, @work, ~context) and detecting concrete date/time phrases
 * for Smart Anchor confirmation.
 */
export function parseCaptureInput(raw: string, now: Date = new Date()): ParsedCapture {
  let working = raw;
  let energy: EnergyLevel = null;
  let includeInReceipt = false;
  let contextCue: string | null = null;

  // Optional energy shorthand: !low or !focus
  if (/(?:^|\s)!low\b/i.test(working)) {
    energy = 'low';
    working = working.replace(/(?:^|\s)!low\b/gi, ' ');
  } else if (/(?:^|\s)!focus\b/i.test(working)) {
    energy = 'focus';
    working = working.replace(/(?:^|\s)!focus\b/gi, ' ');
  }

  // Optional receipt shorthand: @work
  if (/(?:^|\s)@work\b/i.test(working)) {
    includeInReceipt = true;
    working = working.replace(/(?:^|\s)@work\b/gi, ' ');
  }

  // Optional context cue shorthand: ~"at desk" or ~weekend
  const quotedCue = working.match(/(?:^|\s)~"([^"]+)"/);
  if (quotedCue) {
    contextCue = quotedCue[1].trim();
    working = working.replace(/(?:^|\s)~"([^"]+)"/, ' ');
  } else {
    const simpleCue = working.match(/(?:^|\s)~([a-zA-Z0-9_-]+)/);
    if (simpleCue) {
      contextCue = simpleCue[1].replace(/[-_]/g, ' ').trim();
      working = working.replace(/(?:^|\s)~([a-zA-Z0-9_-]+)/, ' ');
    }
  }

  const cleanText = working.replace(/\s+/g, ' ').trim();
  const detectedAnchor = cleanText.length > 0 ? detectDateOrTime(cleanText, now) : null;

  return {
    cleanText,
    energy,
    includeInReceipt,
    contextCue,
    detectedAnchor,
  };
}
