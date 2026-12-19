/** Works out ages, free places and roll numbers. Plain functions, no AI. */

/** Age in whole years on a day. Null when the date is missing or impossible. */
export function ageOn(birth: string | null, today: string) {
  const [year, month, day] = (birth ?? "").slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  const [thisYear, thisMonth, thisDay] = today.split("-").map(Number);
  const hadBirthday = thisMonth > month || (thisMonth === month && thisDay >= day);
  const age = thisYear - year - (hadBirthday ? 0 : 1);
  return age >= 0 && age < 100 ? age : null;
}

const KINDS: [RegExp, string][] = [
  [/birth|b[-_ ]?form|\bdob\b/i, "birth certificate"],
  [/leaving|transfer|\bslc\b/i, "school leaving certificate"],
  [/report|result|mark|grade|transcript/i, "school report"],
  [/photo|picture|portrait/i, "photo"],
  [/cnic|passport|\bid\b|identity/i, "identity document"],
];

/** The kind of a document. Its real name may hold the name of the child. */
export function documentKind(fileName: string) {
  const name = fileName.replace(/[_-]+/g, " ");
  return KINDS.find(([pattern]) => pattern.test(name))?.[1] ?? "other document";
}

export type SectionPlaces = {
  id: string;
  name: string;
  capacity: number | null;
  /** Active students in it now. */
  students: number;
  rollNumbers: string[];
};

/** Adds one to the last number in a roll number, keeping its form: 8-009 → 8-010. */
function next(roll: string) {
  const [, before, digits, after] = roll.match(/^(.*?)(\d+)(\D*)$/) ?? [];
  if (!digits) return null;
  return `${before}${String(Number(digits) + 1).padStart(digits.length, "0")}${after}`;
}

/**
 * Hands out places one after another, so that a group of new students never
 * gets more places than there are, or the same roll number twice.
 */
export function createPlacer(sections: SectionPlaces[], taken: Iterable<string>) {
  const used = new Set(taken);
  const state = sections.map((section) => ({ ...section }));

  return function place(): { section_id: string; roll_number: string } | null {
    const free = state
      .filter((section) => section.capacity === null || section.students < section.capacity)
      .sort((a, b) => a.students - b.students || a.name.localeCompare(b.name));
    const section = free[0];
    if (!section) return null;

    // A section without students continues the numbers of the class.
    const known = section.rollNumbers.length
      ? section.rollNumbers
      : state.flatMap((other) => other.rollNumbers);
    const last = [...known]
      .filter((roll) => /\d/.test(roll))
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
      .at(-1);
    let roll = (last && next(last)) || "1";
    while (used.has(roll)) roll = next(roll)!;

    used.add(roll);
    section.students += 1;
    section.rollNumbers = [...section.rollNumbers, roll];
    return { section_id: section.id, roll_number: roll };
  };
}
