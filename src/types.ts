export interface CompanyProfile {
  name: string;
  description: string;
  valueProposition: string;
  targetICP: string;
  caseStudies: string[];
  services: string[];
}

export interface Lookalike {
  name: string;
  domain: string;
  description: string;
}

export interface Prospect {
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string;
  company: string;
  domain: string;
  linkedinUrl: string;
}

export interface ProspectResearch {
  companyName: string;
  whatTheyDo: string;
  targetCustomer: string;
  currentGrowthSignal: string | null;
  mainChallenge: string;
  bestAngle: string;
}

export interface ProspectResult {
  prospect: Prospect;
  research: ProspectResearch | null;
  email1: string;
  email2: string;
  skipped?: boolean;
  skipReason?: string;
}
