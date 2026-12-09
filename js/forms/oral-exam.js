// PNA Adult Neurology Specialty Board — Assessment Tool for ORAL EXAMINATION Version 2.
// Keep the keys and scores in step with ORAL in apps-script/Code.gs.

export const ORAL_EXAM = {
  key: 'oral',
  title: 'Oral Examination Score Sheet',
  short: 'Oral Examination',
  paperTitle: 'Assessment Tool for ORAL EXAMINATION Version 2',
  credit: '© 2025 CWR Turalde for PNA Adult Neurology Specialty Board. All rights reserved.',
  instructions: 'In each row, assess the trainee’s level of proficiency according to the specified standards. ' +
    'Enter the corresponding score in the last column. After adding up the scores, provide qualitative feedback. ' +
    'Please sign at the bottom of this form.',
  levels: ['Unsatisfactory', 'Needs Improvement', 'Satisfactory', 'Good', 'Exceptional'],
  max: 100,
  criteria: [
    {
      key: 'history', name: 'Data gathering: Clinical history', ppo: 'PPO 1',
      scores: [3.125, 6.25, 9.375, 11, 12.5],
      text: ['Lacks majority of the pertinent details', 'Lacks some pertinent details; needs constant prompting',
        'Relevant details are presented when hinted',
        'Relevant details are presented; just enough to arrive at a sound localization',
        'Exhaustive clinical history; goes beyond basic details'],
    },
    {
      key: 'exam', name: 'Data gathering: Physical examination', ppo: 'PPO 1',
      scores: [3.125, 6.25, 9.375, 11, 12.5],
      text: ['Lacks majority of the pertinent details', 'Lacks some pertinent details; needs constant prompting',
        'Relevant details are presented when hinted',
        'Relevant details are presented; just enough to arrive at a sound localization',
        'Exhaustive physical examination'],
    },
    {
      key: 'summary', name: 'Case summary', ppo: 'PPO 1',
      scores: [2.5, 5, 7.5, 8.75, 10],
      text: ['Fails to outline relevant details in the case summary',
        'Needs constant prompting in outlining relevant details in the case summary',
        'Shows basic integration of relevant details when hinted',
        'Able to integrate relevant details in the case summary',
        'Demonstrates mastery in justifying relevant details in the case summary'],
    },
    {
      key: 'localization', name: 'Localization', ppo: 'PPO 1',
      scores: [2.5, 5, 7.5, 8.75, 10],
      text: ['Erroneous or inadequate correlation of clinical findings and localization',
        'Needs constant prompting to arrive at correct correlation and localization',
        'Shows basic correlation between symptoms and localization when hinted',
        'Appropriate correlation of clinical findings and localization',
        'There is mastery in correlating clinical findings and localization'],
    },
    {
      key: 'ddx', name: 'Differential diagnoses', ppo: 'PPO 1, PPO 5',
      scores: [2.5, 5, 7.5, 8.75, 10],
      text: ['Fails to outline plausible differential diagnoses',
        'Needs constant prompting to outline plausible differential diagnoses',
        'Presents basic outline of differential diagnosis when hinted',
        'Able to outline plausible differential diagnoses',
        'Demonstrates mastery in differentiating plausible and improbable differentials; cites relevant evidence on clinical presentations'],
    },
    {
      key: 'impression', name: 'Primary working impression', ppo: 'PPO 1, PPO 5',
      scores: [2.5, 5, 7.5, 8.75, 10],
      text: ['Fails to identify the logical primary diagnosis',
        'Able to identify the logical primary diagnosis but fails to give adequate justification',
        'Presents basic justification of the primary diagnosis when hinted',
        'Able to identify and justify the logical primary diagnosis',
        'Able to identify logical primary diagnosis using relevant evidence from literature'],
    },
    {
      key: 'management', name: 'Management plan and collaborative practice', ppo: 'PPO 1, PPO 4, PPO 5, PPO 9',
      scores: [2.5, 5, 7.5, 8.75, 10],
      text: ['Fails to outline logical pharmacologic and non-pharmacologic management plan',
        'Needs constant prompting in outlining logical pharmacologic and non-pharmacologic plan',
        'Presents basic justification of essential pharmacologic and non-pharmacologic plan when hinted',
        'Able to identify and justify all pharmacologic and non-pharmacologic plan; able to identify appropriate referrals and indicate prognosis',
        'Goes beyond basic justification; cites relevant evidence from the literature to support the plan; cites local context in justifying therapeutic plan'],
    },
    {
      key: 'diagnostics', name: 'Interpretation of diagnostics and laboratory results', ppo: 'PPO 1, PPO 5',
      scores: [1.25, 2.5, 3.75, 4.375, 5],
      text: ['Fails to provide the correct interpretation of the given laboratory results',
        'Needs constant prompting to arrive at the correct interpretation of the given laboratory results',
        'Presents basic interpretations of diagnostic studies results when hinted',
        'Able to provide correct interpretations of the given laboratory results; somehow familiar with sensitivity and specificity of the given tests',
        'Demonstrates mastery in interpreting laboratory results; erudite about the specificity and sensitivity of the given tests'],
    },
    {
      key: 'knowledge', name: 'Fund of knowledge and clinical reasoning', ppo: 'PPO 1, PPO 5',
      scores: [2.5, 5, 7.5, 8.75, 10],
      text: ['Fails to provide correct answers to theoretical questions',
        'Needs constant prompting to arrive at correct answers to theoretical questions',
        'Shows basic knowledge related to theoretical questions but could not go deeper',
        'Able to provide logical answers to theoretical questions',
        'Demonstrates mastery in answering theoretical questions'],
    },
    {
      key: 'professionalism', name: 'Professionalism: bedside etiquette, presentation', ppo: 'PPO 8',
      scores: [2.5, 5, 7.5, 8.75, 10],
      text: ['Fails to demonstrate empathetic and sensitive behavior towards the patient and tribunal',
        'Needs constant prompting to be able to demonstrate professional etiquette',
        'Generally presentable; exerts demonstrable extra effort when communicating with the patient and tribunal',
        'Conducts the interview, physical examination, and presentation with professional attitude and etiquette',
        'Empathetic and sensitive to the needs of the patient; professionally conducts self towards the patient and the tribunal'],
    },
  ],
};

export function totalOf(scores) {
  let t = 0;
  for (const c of ORAL_EXAM.criteria) t += Number(scores?.[c.key]) || 0;
  return Math.round(t * 1000) / 1000;
}

export function countDone(scores) {
  return ORAL_EXAM.criteria.filter(c => c.scores.includes(Number(scores?.[c.key]))).length;
}

/** 87.875 → "87.875", 90 → "90", 9.375 → "9.375" */
export function fmt(n) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return '';
  return String(Math.round(Number(n) * 1000) / 1000);
}
