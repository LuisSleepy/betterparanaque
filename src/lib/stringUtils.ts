export function formatGovName(text: string, _type: 'department' | 'barangay') {
  if (!text) return '';

  // 1. Remove the "Noisy" prefixes
  const cleanText =
    _type === 'department'
      ? text.replace(/DEPARTMENT OF /gi, '').trim()
      : text.replace(/BARANGAY /gi, '').trim();

  // 2. Title-case with the shared rules (acronyms, minor words, punctuation)
  return toTitleCase(cleanText);
}

export function toTitleCase(text: string) {
  if (!text) return '';

  // Words that should stay lowercase
  const minorWords = ['of', 'and', 'the', 'in', 'for', 'on', 'with'];
  // Acronyms that should stay uppercase
  const acronyms = [
    'GAD',
    'BPLO',
    'MDRRMO',
    'ICT',
    'MSWDO',
    'MPDC',
    'HR',
    'BFP',
    'PNP',
    'RHU',
    'CENRO',
    'CSWDO',
    'PESO',
    'SSO',
    'DRRMO',
    'PWD',
    // Place names, e.g. "BF Homes"
    'BF',
    // Professional credentials after names, e.g. "Vivian A. Gabriel, RSW, MSSW"
    'RSW',
    'MSSW',
  ];
  // Generational suffixes, e.g. "Florencio Bernabe III"
  const romanNumerals = ['II', 'III', 'IV', 'V', 'VI'];

  return text
    .toLowerCase()
    .split(' ')
    .map((word, index) => {
      // Compare without surrounding punctuation, so "RSW," and "(BPLO)" match
      const bare = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      const upperBare = bare.toUpperCase();

      // If it's an acronym or Roman numeral, keep it all caps
      if (acronyms.includes(upperBare) || romanNumerals.includes(upperBare)) {
        return word.replace(bare, upperBare);
      }

      // If it's a minor word and not the first word, keep it lowercase
      if (minorWords.includes(word) && index !== 0) return word;

      // Capitalize the first letter, even after leading punctuation ("benjo" -> "Benjo"),
      // and after each hyphen ("soriano-malaya" -> "Soriano-Malaya")
      return word.replace(
        /(^|-)([^\p{L}]*)(\p{L})/gu,
        (_, sep, lead, letter) => sep + lead + letter.toUpperCase()
      );
    })
    .join(' ');
}
