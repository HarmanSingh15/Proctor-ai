import type { InterviewProfile } from '../types';

export const PROFILES: InterviewProfile[] = [
  {
    id: 'data-science',
    icon: 'BarChart3',
    title: 'Data Science',
    description: 'Machine learning, statistics, data analysis',
    topics: ['Machine Learning', 'Statistics', 'Data Analysis', 'Python', 'SQL'],
  },
  {
    id: 'generative-ai',
    icon: 'Bot',
    title: 'Generative AI',
    description: 'LLMs, RAG, prompt engineering',
    topics: ['LLMs', 'RAG', 'Prompt Engineering', 'Transformers', 'Fine-tuning'],
  },
  {
    id: 'software-development',
    icon: 'Code2',
    title: 'Software Development',
    description: 'Algorithms, data structures, system design',
    topics: ['Algorithms', 'Data Structures', 'System Design', 'OOP', 'Design Patterns'],
  },
  {
    id: 'web-development',
    icon: 'Globe',
    title: 'Web Development',
    description: 'Frontend, backend, databases',
    topics: ['Frontend', 'Backend', 'Databases', 'APIs', 'Security'],
  },
  {
    id: 'cybersecurity',
    icon: 'Shield',
    title: 'Cybersecurity',
    description: 'Network security, penetration testing',
    topics: ['Network Security', 'Penetration Testing', 'Cryptography', 'Compliance', 'Incident Response'],
  },
];

export const DIFFICULTIES = [
  { value: 'easy' as const, label: 'Easy', color: 'emerald' },
  { value: 'medium' as const, label: 'Medium', color: 'amber' },
  { value: 'hard' as const, label: 'Hard', color: 'rose' },
];

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const TOTAL_QUESTIONS = 10;
