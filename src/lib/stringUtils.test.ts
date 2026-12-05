/* eslint-disable @typescript-eslint/no-explicit-any */
// Test code uses any for mock data which is acceptable in test context
import { describe, it, expect } from 'vitest';
import { formatGovName, toTitleCase } from './stringUtils';

describe('formatGovName() - government name formatter', () => {
  describe('department type', () => {
    it('removes "DEPARTMENT OF" prefix', () => {
      const result = formatGovName('DEPARTMENT OF AGRICULTURE', 'department');
      expect(result).toBe('Agriculture');
    });

    it('removes lowercase "department of"', () => {
      const result = formatGovName('department of health', 'department');
      expect(result).toBe('Health');
    });

    it('capitalizes first word', () => {
      const result = formatGovName('MUNICIPAL HEALTH OFFICE', 'department');
      expect(result).toBe('Municipal Health Office');
    });

    it('keeps acronyms uppercase', () => {
      const result = formatGovName('MDRRMO OFFICE', 'department');
      expect(result).toBe('MDRRMO Office');
    });

    it('keeps minor words lowercase', () => {
      const result = formatGovName('DEPARTMENT OF THE INTERIOR', 'department');
      expect(result).toBe('The Interior');
    });

    it('handles multiple acronyms', () => {
      const result = formatGovName('MDRRMO AND MSWDO DEPARTMENT', 'department');
      expect(result).toBe('MDRRMO and MSWDO Department');
    });

    it('handles empty string', () => {
      const result = formatGovName('', 'department');
      expect(result).toBe('');
    });

    it('handles null/undefined', () => {
      const result = formatGovName(null as any, 'department');
      expect(result).toBe('');
    });
  });

  describe('barangay type', () => {
    it('removes "BARANGAY" prefix', () => {
      const result = formatGovName('BARANGAY SAN JOSE', 'barangay');
      expect(result).toBe('San Jose');
    });

    it('removes lowercase "barangay"', () => {
      const result = formatGovName('barangay batong malake', 'barangay');
      expect(result).toBe('Batong Malake');
    });

    it('capitalizes first word after prefix', () => {
      const result = formatGovName('BARANGAY ANONG', 'barangay');
      expect(result).toBe('Anong');
    });

    it('handles barangay with acronyms', () => {
      const result = formatGovName('BARANGAY MDRRMO CENTER', 'barangay');
      expect(result).toBe('MDRRMO Center');
    });
  });
});

describe('toTitleCase() - title case formatter', () => {
  it('capitalizes first letter of each word', () => {
    const result = toTitleCase('hello world');
    expect(result).toBe('Hello World');
  });

  it('keeps acronyms uppercase', () => {
    const result = toTitleCase('GAD OFFICE');
    expect(result).toBe('GAD Office');
  });

  it('handles multiple acronyms', () => {
    const result = toTitleCase('BPLO AND MDRRMO');
    expect(result).toBe('BPLO and MDRRMO');
  });

  it('keeps minor words lowercase except first word', () => {
    const result = toTitleCase('MAYOR OF THE TOWN');
    expect(result).toBe('Mayor of the Town');
  });

  it('capitalizes first word even if minor word', () => {
    const result = toTitleCase('the office of mayor');
    expect(result).toBe('The Office of Mayor');
  });

  it('handles mixed case input', () => {
    const result = toTitleCase('municipal health office');
    expect(result).toBe('Municipal Health Office');
  });

  it('handles empty string', () => {
    const result = toTitleCase('');
    expect(result).toBe('');
  });

  it('handles null/undefined', () => {
    const result = toTitleCase(null as any);
    expect(result).toBe('');
  });

  it('handles single word', () => {
    const result = toTitleCase('mayor');
    expect(result).toBe('Mayor');
  });

  it('handles acronym as first word', () => {
    const result = toTitleCase('ICT DEPARTMENT');
    expect(result).toBe('ICT Department');
  });

  it('handles all minor words', () => {
    const result = toTitleCase('of and the in for on');
    expect(result).toBe('Of and the in for on');
  });

  it('capitalizes nicknames inside quotes', () => {
    const result = toTitleCase('FLORENCIO "BENJO" BERNABE');
    expect(result).toBe('Florencio "Benjo" Bernabe');
  });

  it('capitalizes each part of hyphenated names', () => {
    const result = toTitleCase('MELANIE T. SORIANO-MALAYA');
    expect(result).toBe('Melanie T. Soriano-Malaya');
  });

  it('keeps generational Roman numerals uppercase', () => {
    const result = toTitleCase('FLORENCIO BERNABE III');
    expect(result).toBe('Florencio Bernabe III');
  });

  it('keeps credentials uppercase when followed by punctuation', () => {
    const result = toTitleCase('VIVIAN A. GABRIEL, RSW, MSSW');
    expect(result).toBe('Vivian A. Gabriel, RSW, MSSW');
  });

  it('keeps acronyms in parentheses uppercase', () => {
    const result = toTitleCase('BUSINESS PERMIT OFFICE (BPLO)');
    expect(result).toBe('Business Permit Office (BPLO)');
  });

  it('keeps place-name acronyms uppercase', () => {
    const result = toTitleCase('BF HOMES');
    expect(result).toBe('BF Homes');
  });

  it('capitalizes names with accented letters', () => {
    const result = toTitleCase('STO. NIÑO');
    expect(result).toBe('Sto. Niño');
  });

  it('handles complex string with acronyms and minor words', () => {
    const result = toTitleCase('MUNICIPAL DISASTER MDRRMO OFFICE');
    expect(result).toBe('Municipal Disaster MDRRMO Office');
  });

  it('handles minor word after first word', () => {
    const result = toTitleCase('MAYOR OF MUNICIPALITY');
    expect(result).toBe('Mayor of Municipality');
  });

  it('handles multiple consecutive minor words', () => {
    const result = toTitleCase('HEAD OF THE OFFICE');
    expect(result).toBe('Head of the Office');
  });

  it('handles acronym after minor word', () => {
    const result = toTitleCase('CITY OF BFP');
    expect(result).toBe('City of BFP');
  });
});
