export interface HighlightItem {
  id: string;
  badge: string;
  title: string;
  org: string;
  period: string;
  image: string;
  imageWidth?: number;
  imageHeight?: number;
  imageFit?: "cover" | "contain";
  link?: string;
  type: "award" | "ship" | "contrib" | "writing" | "cert" | "keynote" | "focus";
  summary: string;
  category: "certificate" | "mentorship" | "keynote" | "milestone";
}

export const highlightsData: HighlightItem[] = [
  {
    id: "gsoc-dual-scholar-dashboard",
    badge: "Dual Scholar",
    title: "Google Summer of Code Dual Scholar Dashboard (Passed / Passed)",
    org: "Google Summer of Code Official Dashboard",
    period: "2025 : 2026",
    image: "/highlights/gsoc-dual-scholar-dashboard.jpg",
    imageWidth: 1024,
    imageHeight: 662,
    imageFit: "cover",
    link: "https://summerofcode.withgoogle.com/",
    type: "award",
    category: "certificate",
    summary: "Official Google contributor dashboard verification certifying successful completion with straight Passed / Passed evaluations across consecutive years: MIT App Inventor (2025) and JBoss Community Debezium (2026)."
  },
  {
    id: "gsoc-2026-final-evaluation-debezium",
    badge: "Mentor Review",
    title: "GSoC 2026 Final Evaluation by Debezium Mentors (Red Hat)",
    org: "JBoss Community / Red Hat Debezium",
    period: "Sep 2026",
    image: "/highlights/gsoc-2026-final-evaluation-debezium.jpg",
    imageWidth: 1024,
    imageHeight: 677,
    imageFit: "cover",
    link: "https://github.com/debezium/debezium-design-documents/pull/45",
    type: "award",
    category: "mentorship",
    summary: "Final evaluation by maintainers Mario Fiore Vitale and Giovanni Panice: 'Kumar did a good job. He was willing to follow feedback and learn from them. He also wrote blog posts about his progress, demoed in our community meetings, and progressed with good autonomy.'"
  },
  {
    id: "gsoc-2025-final-evaluation-evan",
    badge: "Mentor Review",
    title: "GSoC 2025 Final Evaluation by Mentor Evan Patton (MIT)",
    org: "MIT App Inventor Lead Mentorship",
    period: "Sep 2025",
    image: "/highlights/gsoc-2025-final-evaluation-evan.jpg",
    imageWidth: 1024,
    imageHeight: 643,
    imageFit: "cover",
    link: "https://github.com/mit-cml/appinventor-sources",
    type: "award",
    category: "mentorship",
    summary: "Official evaluation by Evan Patton (Director of MIT App Inventor): 'Divyanshu has been one of my best contributors in the years I've been mentoring with GSoC. He was motivated and taught himself our less common tools like GWT and UiBinder while working on the project. Working with Divyanshu was a delight.'"
  },
  {
    id: "gsoc-2026-acceptance-letter-google",
    badge: "Google Verification",
    title: "Official GSoC 2026 Verification Letter from Google Headquarters",
    org: "Google LLC / Mountain View, CA",
    period: "Apr 30, 2026",
    image: "/highlights/gsoc-2026-acceptance-letter-google.jpg",
    imageWidth: 791,
    imageHeight: 1024,
    imageFit: "cover",
    link: "https://summerofcode.withgoogle.com/",
    type: "cert",
    category: "certificate",
    summary: "Formal letter issued by Stephanie Taylor, Google Summer of Code Program Lead at Google Headquarters in Mountain View, CA, verifying acceptance for 350 hours of open source systems engineering under JBoss Community."
  },
  {
    id: "gsoc-2026-acceptance-email",
    badge: "GSoC Acceptance",
    title: "GSoC 2026 Proposal Acceptance Announcement",
    org: "Google Summer of Code Team",
    period: "2026",
    image: "/highlights/gsoc-2026-acceptance-email.jpg",
    imageWidth: 1024,
    imageHeight: 783,
    imageFit: "cover",
    link: "https://summerofcode.withgoogle.com/",
    type: "award",
    category: "mentorship",
    summary: "Official Google Summer of Code announcement notifying acceptance of my proposal 'Host-Based Pipeline Deployment for the Debezium Platform' under JBoss Community, initiating bare-metal orchestration and Quarkus native integration."
  },
  {
    id: "gsoc-2026-midterm-evaluation-debezium",
    badge: "Mentor Review",
    title: "GSoC 2026 Midterm Evaluation by Debezium Mentors",
    org: "JBoss Community / Red Hat",
    period: "Jul 2026",
    image: "/highlights/gsoc-2026-midterm-evaluation-debezium.jpg",
    imageWidth: 1024,
    imageHeight: 645,
    imageFit: "cover",
    link: "https://github.com/debezium/debezium-design-documents/pull/45",
    type: "ship",
    category: "mentorship",
    summary: "Midterm feedback from Debezium maintainers Mario Fiore Vitale and Giovanni Panice highlighting passion for learning, positive collaboration, consistent progress sharing, and immediate contributions to core repositories."
  },
  {
    id: "gsoc-2025-midterm-evaluation-evan",
    badge: "Mentor Review",
    title: "GSoC 2025 Midterm Evaluation by Mentor Evan Patton (MIT)",
    org: "MIT Center for Mobile Learning",
    period: "Jul 2025",
    image: "/highlights/gsoc-2025-midterm-evaluation-evan.jpg",
    imageWidth: 1024,
    imageHeight: 672,
    imageFit: "cover",
    link: "https://github.com/mit-cml/appinventor-sources",
    type: "writing",
    category: "mentorship",
    summary: "Midterm feedback from Evan Patton noting proactive communication: 'Divyanshu has been dedicated and eager to learn. He volunteered status information on a regular basis rather than being asked, and collaborated effectively across forums.'"
  },
  {
    id: "gsoc-2026-certificate",
    badge: "GSoC 2026",
    title: "Google Summer of Code 2026 Completion Certificate",
    org: "Google / JBoss Community",
    period: "May 25 : Sep 7, 2026",
    image: "/highlights/gsoc-2026-certificate.png",
    imageWidth: 1600,
    imageHeight: 1236,
    imageFit: "cover",
    link: "https://summerofcode.withgoogle.com/",
    type: "award",
    category: "certificate",
    summary: "Certified by Stephanie Taylor, Google Program Manager, for completing GSoC 2026 with JBoss Community. Architected bare-metal host pipeline orchestration for Debezium without Kubernetes runtime dependencies."
  },
  {
    id: "gsoc-2025-certificate",
    badge: "GSoC 2025",
    title: "Google Summer of Code 2025 Completion Certificate",
    org: "Google / MIT Center for Mobile Learning",
    period: "Jun 2 : Sep 1, 2025",
    image: "/highlights/gsoc-2025-certificate.jpg",
    imageWidth: 1650,
    imageHeight: 1275,
    imageFit: "cover",
    link: "https://gist.github.com/d1vyanshu-kumar/2328d9bdf1b4aeca6e1d93c6123163d2",
    type: "ship",
    category: "certificate",
    summary: "Certified by Google for authoring 6,492 lines of production code across 59 files in MIT App Inventor, delivering responsive touch-friendly programming workspaces for over 10M+ mobile developers worldwide."
  },
  {
    id: "google-developer-gsoc-badge",
    badge: "Google Dev Badge",
    title: "Google Summer of Code Contributor Badge",
    org: "Google Developers Profile",
    period: "Earned Jun 12, 2026",
    image: "/highlights/google-developer-gsoc-badge.png",
    imageWidth: 1024,
    imageHeight: 1006,
    imageFit: "cover",
    link: "https://me.developers.google.com/badges/community/gsoc/finisher",
    type: "cert",
    category: "certificate",
    summary: "Official Google Developers community badge awarded for successfully completing Google Summer of Code as an active contributor, verifying open source systems development and community milestone achievement."
  },

  {
    id: "mit-presentation-evan",
    badge: "Keynote",
    title: "Mobile UI Project Showcased on Stage by Mentor Evan Patton",
    org: "MIT App Inventor Auditorium Keynote",
    period: "2025",
    image: "/highlights/mit-presentation-evan.jpg",
    imageWidth: 1024,
    imageHeight: 768,
    imageFit: "cover",
    link: "https://github.com/mit-cml/appinventor-sources",
    type: "keynote",
    category: "keynote",
    summary: "Director and mentor Evan Patton demoing the mobile responsive interface I built during GSoC live on the auditorium main screen at MIT, previewing mobile-first programming features to educators and researchers worldwide."
  },
  {
    id: "debezium-project-forum-demo",
    badge: "Community Demo",
    title: "Live Host Provisioning Demo at Global Debezium Project Forum",
    org: "Debezium Core Team / Red Hat",
    period: "Aug 4, 2026",
    image: "/highlights/debezium-project-forum-demo.png",
    imageWidth: 1024,
    imageHeight: 546,
    imageFit: "cover",
    link: "https://github.com/debezium/debezium-design-documents/pull/45",
    type: "keynote",
    category: "milestone",
    summary: "Delivered live engineering demo of Debezium Platform host provisioning to project lead Jiri Pechanec and the international maintainer team during the official Debezium Project Forum community meeting."
  },
  {
    id: "debezium-mentors-weekly-sync",
    badge: "Mentorship Sync",
    title: "GSoC 2026 Host Deployment Architecture Review with Mentors",
    org: "JBoss Community / Red Hat Mentors",
    period: "Summer 2026",
    image: "/highlights/debezium-mentors-weekly-sync.png",
    imageWidth: 1024,
    imageHeight: 554,
    imageFit: "cover",
    link: "https://github.com/debezium/debezium-design-documents/pull/45",
    type: "contrib",
    category: "mentorship",
    summary: "Weekly architecture sync call with Debezium core maintainers Mario Fiore Vitale and Giovanni Panice, reviewing distributed conductor state machines, bare-metal deployment mechanics, and native Quarkus integration."
  },

  {
    id: "c4gt-selection-email",
    badge: "C4GT Selection",
    title: "Selected for Code for GovTech Dedicated Mentorship Program",
    org: "Samagra / Samanway Foundation",
    period: "May 2024",
    image: "/highlights/c4gt-selection-email.png",
    imageWidth: 1130,
    imageHeight: 1600,
    imageFit: "cover",
    link: "https://github.com/avniproject/avni-server",
    type: "award",
    category: "mentorship",
    summary: "Selected in the elite cohort from over 2,600+ candidates nationwide for Avni under Samanway Foundation. Engineered backend data sync workflows, API payload contracts, and offline queue resilience for public healthcare."
  },
  {
    id: "debezium-platform-arch",
    badge: "Debezium Core",
    title: "Debezium Platform Design Discussion #45 & Maintainer Feedback",
    org: "Red Hat / Debezium Ecosystem",
    period: "2026",
    image: "/highlights/debezium-platform-arch.png",
    imageWidth: 1400,
    imageHeight: 1247,
    imageFit: "cover",
    link: "https://github.com/debezium/debezium-design-documents/pull/45",
    type: "ship",
    category: "milestone",
    summary: "Authored the public design discussion for host-based deployment. Maintainer review informed the implementation, which was delivered through merged Platform, examples, container-image, and documentation pull requests."
  },
  {
    id: "linux-foundation-certificate",
    badge: "Linux Foundation",
    title: "The Linux Foundation: Inclusive Open Source Community (LFC102)",
    org: "The Linux Foundation Education",
    period: "Aug 15, 2026",
    image: "/highlights/linux-foundation-certificate.png",
    imageWidth: 1600,
    imageHeight: 1239,
    imageFit: "cover",
    link: "https://www.linuxfoundation.org/",
    type: "cert",
    category: "certificate",
    summary: "Verified Linux Foundation credential (ID LF-y3qsba2zsw) recognized by Kara Pritchard, VP of Global Skills, for mastering collaborative open source governance, community onboarding, and distributed systems leadership."
  }
];
