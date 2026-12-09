// Every grading sheet CNS knows about. "ready: false" ones show as "Awaiting criteria".
export const SHEETS = [
  { key: 'oral', title: 'Oral Examination', note: 'PNA Assessment Tool v2 · 10 criteria · 100 points', ready: true, icon: 'mic' },
  { key: 'grand-rounds', title: 'Grand Rounds', note: 'Awaiting grading criteria', ready: false, icon: 'podium' },
  { key: 'ward', title: 'Ward Rotations', note: 'Awaiting grading criteria', ready: false, icon: 'bed' },
  { key: 'subspecialty', title: 'Subspecialty Rotations', note: 'Awaiting grading criteria', ready: false, icon: 'layers' },
  { key: 'reporting', title: 'Reporting', note: 'Awaiting grading criteria', ready: false, icon: 'doc' },
  { key: 'self', title: 'Self-evaluation', note: 'Awaiting grading criteria', ready: false, icon: 'user' },
];

export const YEAR_LEVELS = ['1st year', '2nd year', '3rd year', '4th year'];
