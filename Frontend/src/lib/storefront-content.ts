/**
 * Home page text for businesses whose profile has no fields for it, keyed by website slug.
 * Edit the wording here. A section with no content is not shown.
 */

export type ServiceIcon = 'web' | 'api' | 'database' | 'mobile' | 'cloud' | 'ai' | 'design' | 'support';

export interface StorefrontContent {
  about: { heading: string; paragraphs: string[]; highlights: string[] };
  services: Array<{ icon: ServiceIcon; title: string; text: string }>;
  whyChooseUs: Array<{ title: string; description: string }>;
  process: Array<{ title: string; text: string }>;
  technologies: Array<{ group: string; items: string[] }>;
  faq: Array<{ question: string; answer: string }>;
  /** Extra figures, e.g. { value: '5+', label: 'Years in business' }. Add only real numbers. */
  stats: Array<{ value: string; label: string }>;
  /** Add only real client quotes, with their permission. */
  testimonials: Array<{ quote: string; name: string; role: string }>;
}

const CONTENT: Record<string, StorefrontContent> = {
  'huptech-private-ltd': {
    about: {
      heading: 'Your partner for web and software development',
      paragraphs: [
        'Huptech is an IT services company based in Nadiad, Gujarat. We design, build and maintain websites and web applications for startups, growing companies and established businesses.',
        'Whether you need ongoing support for an existing site or a custom application built from the ground up, you can choose a monthly plan that fits your stage.',
      ],
      highlights: [
        'Full-stack web development',
        'Ongoing maintenance and bug fixing',
        'Third-party and payment integrations',
        'Monthly progress reports',
      ],
    },
    services: [
      { icon: 'web', title: 'Web Development', text: 'Websites and web applications built with React.js, Next.js and Node.js.' },
      { icon: 'api', title: 'API Development & Integration', text: 'REST APIs, payment gateways, CRM/ERP and other third-party connections.' },
      { icon: 'database', title: 'Database Design', text: 'Database architecture, management and optimisation.' },
      { icon: 'mobile', title: 'Mobile App Support', text: 'Development support for your mobile application.' },
      { icon: 'cloud', title: 'Cloud & DevOps', text: 'Cloud deployment, DevOps assistance and application monitoring.' },
      { icon: 'ai', title: 'AI & Automation', text: 'AI integration and automation for repetitive work.' },
      { icon: 'design', title: 'UI/UX Improvements', text: 'Clearer, easier interfaces for your users.' },
      { icon: 'support', title: 'Maintenance & Support', text: 'Troubleshooting, performance, security improvements and basic SEO.' },
    ],
    whyChooseUs: [
      { title: 'Try before you pay', description: 'Start with a 14-day trial that includes an IT consultation and website analysis.' },
      { title: 'Clear monthly pricing', description: 'Every plan lists its price and what is included.' },
      { title: 'Regular progress reports', description: 'Monthly reports show what was done and what comes next.' },
      { title: 'One team, full stack', description: 'Frontend, backend, database and deployment handled together.' },
    ],
    process: [
      { title: 'Consultation', text: 'Tell us about your business and what you need.' },
      { title: 'Plan', text: 'We agree the scope and pick a suitable plan.' },
      { title: 'Build', text: 'We develop, review progress with you and refine.' },
      { title: 'Launch & Support', text: 'We deploy and keep your application maintained.' },
    ],
    technologies: [
      { group: 'Frontend', items: ['React.js', 'Next.js'] },
      { group: 'Backend', items: ['Node.js', 'Express.js', 'REST APIs'] },
      { group: 'Integrations', items: ['Payment gateways', 'CRM / ERP', 'AI services'] },
      { group: 'Operations', items: ['Cloud deployment', 'DevOps', 'Monitoring'] },
    ],
    faq: [
      { question: 'What does the 14-day free trial include?', answer: 'A free IT consultation, a website analysis and a basic UI/UX consultation.' },
      { question: 'Which plan should I choose?', answer: 'Basic suits startups and small businesses, Pro suits growing businesses, and Professional suits established ones. Contact us if you are unsure.' },
      { question: 'How are plans billed?', answer: 'The plans shown here are priced per month. Open a plan to see everything included.' },
      { question: 'Can you take on a one-off project?', answer: 'Send us the details through the contact page and we will reply with what we can offer.' },
      { question: 'How do I get started?', answer: 'Pick a plan or the free trial and follow the steps, or message us from the contact page.' },
    ],
    stats: [],
    testimonials: [],
  },
};

export function getStorefrontContent(slug: string): StorefrontContent | null {
  return CONTENT[slug] ?? null;
}
