const blockedPatterns = [
  /\byou have (eczema|dermatitis|an infection|infection|psoriasis|a rash)\b/i,
  /\bthis is (eczema|dermatitis|an infection|infection|psoriasis|a rash)\b/i,
  /\bdiagnos(e|ed|es|ing) (you|this|the area|the rash|the photo)\b/i,
  /\btake .* (twice|once|daily|per day)\b/i,
  /\buse .* (twice|once|daily|per day)\b/i,
  /\bstop (using|taking)\b/i,
  /\binfected\b/i,
  /\bcure\b/i,
  /\btreats?\b/i
];

export function sanitizeMedicalCopy(input: string) {
  let output = input.trim();
  for (const pattern of blockedPatterns) {
    output = output.replace(pattern, "may be worth discussing with your clinician");
  }

  return output;
}

export function isUnsafeMedicalCopy(input: string) {
  return blockedPatterns.some((pattern) => pattern.test(input));
}

export function clinicianFollowUpSummary(daysPersisted?: number) {
  if (daysPersisted && daysPersisted >= 7) {
    return `You have logged this for ${daysPersisted} days. This may be worth discussing with a clinician.`;
  }

  return "Based on what you logged, this may be worth discussing with a clinician if it persists or worsens.";
}
