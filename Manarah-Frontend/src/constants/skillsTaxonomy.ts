export interface SkillTaxonomyTrack {
  id:
    | 'LANGUAGES'
    | 'SOFTWARE'
    | 'AI_DATA'
    | 'CYBER_NET'
    | 'EMBEDDED_IOT'
    | 'DATABASES_CLOUD'
    | 'SOFT'
  name: string
  badge: string
  icon: string
  desc: string
  skills: string[]
}

/**
 * القاموس الأكاديمي الموحد للمهارات (Controlled Vocabulary - الفقرة 11.2.2)
 * مشترك بين ملف الخريج (SkillsPortfolioPage) ونشر الوظائف (JobPostPage) لمنع تباين التسميات.
 */
export const TAXONOMY_TRACKS: SkillTaxonomyTrack[] = [
  {
    id: 'LANGUAGES',
    name: 'لغات البرمجة والأنظمة',
    badge: '22 لغة',
    icon: '💻',
    desc: 'لغات البرمجة المعتمدة في كليات الحاسبات والهندسة للأنظمة والخوارزميات والتطبيقات',
    skills: [
      'Python', 'Java', 'C', 'C++', 'C# (.NET)', 'JavaScript', 'TypeScript', 'Go (Golang)', 'Rust',
      'PHP', 'Kotlin', 'Swift', 'Dart', 'Ruby', 'R Language', 'MATLAB', 'Scala',
      'Shell Scripting (Bash / PowerShell)', 'Assembly (x86 / ARM)', 'VHDL & Verilog (Hardware Description)',
      'SQL (Structured Query Language)', 'HTML5 & CSS3',
    ],
  },
  {
    id: 'SOFTWARE',
    name: 'هندسة البرمجيات والويب',
    badge: '23 تقنية',
    icon: '🌐',
    desc: 'أطر العمل وتطوير النظم وبنيات المايكروسيرفس وضمان الجودة واختبار البرمجيات',
    skills: [
      'React.js', 'Next.js', 'Vue.js', 'Angular', 'Node.js & Express', 'Django & DRF',
      'FastAPI', 'Flask', 'ASP.NET Core', 'Spring Boot', 'Laravel (PHP)', 'Tailwind CSS',
      'Bootstrap', 'GraphQL', 'RESTful APIs', 'WebSockets', 'Microservices Architecture',
      'Design Patterns & SOLID Principles', 'Clean Code & Software Architecture',
      'Software Testing & QA (Unit/Integration)', 'Automated Testing (Selenium / Cypress)',
      'Agile & Scrum Methodologies', 'Git & GitHub Version Control',
    ],
  },
  {
    id: 'AI_DATA',
    name: 'الذكاء الاصطناعي وعلم البيانات',
    badge: '12 مجال',
    icon: '🤖',
    desc: 'تعلم الآلة والتعلم العميق وتحليل البيانات الضخمة والرؤية الحاسوبية ونماذج LLM',
    skills: [
      'Machine Learning (ML)', 'Deep Learning (DL)', 'Artificial Intelligence (AI)',
      'Natural Language Processing (NLP)', 'Computer Vision (OpenCV)', 'TensorFlow & PyTorch',
      'Scikit-Learn', 'Data Analysis (Pandas & NumPy)', 'Big Data Analytics (Spark & Hadoop)',
      'Business Intelligence & Power BI', 'Data Mining & Warehousing', 'Large Language Models (LLMs) & Prompting',
    ],
  },
  {
    id: 'CYBER_NET',
    name: 'الأمن السيبراني والشبكات',
    badge: '14 تخصص',
    icon: '🛡️',
    desc: 'اختبار الاختراق والتحقيق الجنائي وأمن السيرفرات وشبكات سيسكو والبروتوكولات الأمنية',
    skills: [
      'Cybersecurity & InfoSec', 'Penetration Testing & Ethical Hacking', 'Network Security & Firewalls',
      'Web Application Security (OWASP Top 10)', 'Cryptography & Encryption Protocols',
      'SOC & Incident Response', 'Vulnerability Assessment & Nessus', 'Digital Forensics',
      'Kali Linux & Penetration Tools', 'Computer Networking (TCP/IP & OSI)',
      'Cisco Networking (CCNA / CCNP Routing & Switching)', 'Network Administration & Wireshark',
      'VPN & Remote Access Technologies', 'VoIP & Telecommunication Systems',
    ],
  },
  {
    id: 'EMBEDDED_IOT',
    name: 'هندسة الحاسوب والأنظمة المدمجة و IoT',
    badge: '11 مجال',
    icon: '⚙️',
    desc: 'المتحكمات الدقيقة وإنترنت الأشياء وتصميم الدوائر الرقمية ومعمارية الحاسوب والروبوتات والتحكم الصناعي',
    skills: [
      'Embedded Systems & Embedded C/C++', 'Internet of Things (IoT & Protocols MQTT/CoAP)',
      'Microcontrollers (Arduino, STM32, PIC, ESP32)', 'Single-Board Computers (Raspberry Pi)',
      'RTOS (Real-Time Operating Systems)', 'Digital Logic Design & Circuits',
      'Computer Organization & Architecture', 'FPGA & Digital Systems Design',
      'Robotics & Control Systems (ROS)', 'Industrial Automation (PLC & SCADA)',
      'Sensors, Actuators & Signal Processing',
    ],
  },
  {
    id: 'DATABASES_CLOUD',
    name: 'قواعد البيانات والحوسبة السحابية و DevOps',
    badge: '24 أداة',
    icon: '☁️',
    desc: 'إدارة قواعد البيانات ونظم الكاش والحاويات والحوسبة السحابية وأتمتة النشر والتطبيقات الهجينة',
    skills: [
      'PostgreSQL', 'MySQL', 'Microsoft SQL Server', 'Oracle Database', 'SQLite',
      'MongoDB (NoSQL)', 'Redis (In-Memory Cache)', 'Firebase & Supabase',
      'Database Design & Normalization', 'DevOps & Automation', 'Docker & Containerization',
      'Kubernetes (K8s)', 'CI/CD Pipelines (GitHub Actions / GitLab CI)', 'Linux System Administration',
      'AWS Cloud Services', 'Microsoft Azure', 'Google Cloud Platform (GCP)',
      'Infrastructure as Code (Terraform)', 'Nginx & Reverse Proxy Architecture', 'Flutter & Dart',
      'React Native', 'Android Native (Kotlin)', 'iOS Native (Swift)', 'Mobile UI/UX Design & Figma',
    ],
  },
  {
    id: 'SOFT',
    name: 'المهارات الشخصية والهندسية القيادية',
    badge: '10 مهارات',
    icon: '🌟',
    desc: 'القدرات القيادية والهندسية وإدارة المشاريع الرشيقة وحل المشكلات المعقدة والتواصل الفني',
    skills: [
      'حل المشكلات والخوارزميات (Problem Solving)', 'العمل الجماعي والتعاون البرمجي (Teamwork)',
      'إدارة المشاريع الهندسية والتقنية (Project Management)', 'التفكير التحليلي والمنطقي (Analytical Thinking)',
      'التواصل الفعال وعرض المشاريع (Effective Communication)', 'القيادة وتحمل المسؤولية (Leadership & Initiative)',
      'كتابة التوثيق والتقارير الفنية (Technical Writing)', 'إدارة الوقت والمهام (Time Management)',
      'التفكير النقدي واتخاذ القرار (Critical Thinking)', 'أخلاقيات مهنة الهندسة والحاسوب (Engineering Ethics)',
    ],
  },
]

export const TOTAL_TAXONOMY_SKILLS: number = TAXONOMY_TRACKS.reduce(
  (sum, track) => sum + track.skills.length,
  0
)

export function findExactSkillByName<T extends { name: string }>(
  skills: readonly T[],
  targetName: string
): T | undefined {
  const normalized = targetName.trim().toLowerCase()
  if (!normalized) return undefined
  return skills.find((s) => s.name.trim().toLowerCase() === normalized)
}

export const DEFAULT_CANONICAL_MAJORS: string[] = [
  'علوم الحاسوب',
  'هندسة البرمجيات',
  'تقنية المعلومات',
  'نظم المعلومات',
  'الأمن السيبراني',
  'الذكاء الاصطناعي وعلوم البيانات',
  'هندسة الحاسوب',
  'هندسة الشبكات والاتصالات',
]
