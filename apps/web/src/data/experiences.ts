// Shared Experience Data for Divyanshu "Nayak" Kumar
export interface ExperienceData {
  id: string;
  title: string;
  role: string;
  dates: string;
  location: string;
  icon: string;
  iconFit?: "contain" | "cover";
  iconScale?: number;
  timelineLabel: string;
  timelineShort: string;
  timelineStart: number;
  timelineEnd: number;
  barColorClass: string;
  metrics: { label: string; value: string }[];
  bullets: string[];
  tech: string[];
  link?: string;
  linkLabel?: string;
}

export const experiencesData: ExperienceData[] = [
  {
    id: "gsoc-2026",
    title: "Google Summer of Code 2026",
    role: "GSoC Contributor, Debezium (Red Hat)",
    dates: "May 2026 - Sep 2026",
    location: "Remote / Gurugram",
    icon: "/experience/gsoc-logo.png",
    iconFit: "contain",
    iconScale: 0.95,
    timelineLabel: "GSoC 2026",
    timelineShort: "GSoC '26",
    timelineStart: 76,
    timelineEnd: 100,
    barColorClass: "bar-amber",
    metrics: [
      { label: "Recorded Provisioning Run", value: "10m 43s" },
      { label: "Host Deployment PRs", value: "13 Merged" },
      { label: "Scoped Issues", value: "7" },
      { label: "Parser Tests", value: "24" },
    ],
    bullets: [
      "Completed GSoC 2026 with Debezium, delivering a host-based deployment path for CDC pipelines on Linux hosts and virtual machines.",
      "Implemented Quarkus deployment-mode selection, custom OpenSSH configuration parsing, file watching, and host reconciliation.",
      "Built idempotent Ansible provisioning on an isolated executor and concurrency-safe host allocation with sorted pessimistic locks.",
      "Added a systemd-managed Quarkus Host Agent with six bearer-authenticated REST endpoints; long-running operations return 202 Accepted.",
      "Published the final report, demonstrated the work to the Debezium community, and continued the implementation through merged follow-up PRs.",
    ],
    tech: ["Java 21", "Quarkus", "Kafka", "Debezium", "Ansible", "PostgreSQL", "Docker", "Concurrency"],
    link: "https://github.com/debezium/debezium-design-documents/pull/71",
    linkLabel: "View Final Submission PR #71",
  },
  {
    id: "gsoc-2025",
    title: "Google Summer Of Code",
    role: "Open Source Contributor, MIT App Inventor",
    dates: "May 2025 - Sep 2025",
    location: "Remote",
    icon: "/experience/gsoc-logo.png",
    iconFit: "contain",
    iconScale: 0.95,
    timelineLabel: "GSoC 2025",
    timelineShort: "GSoC '25",
    timelineStart: 38,
    timelineEnd: 62,
    barColorClass: "bar-orange",
    metrics: [
      { label: "Lines of Code", value: "6,492" },
      { label: "Files Touched", value: "59" },
      { label: "Follow-up PRs", value: "6 Merged" },
      { label: "Release", value: "Winter Release" },
    ],
    bullets: [
      "Completed GSoC 2025 by rebuilding the project dashboard, Designer canvas, and Blockly editor as responsive GWT UiBinder layouts for phones.",
      "Authored 6,492 lines across 59 files for the platform's winter release.",
      "Prototyped the mobile touch interaction model in Figma: bottom shelf, block drag/drop, pinch-to-zoom, and pan.",
      "Resolved keyboard-aware viewport resizing and touch coordinate offsets across mobile browsers.",
      "Shipped 6 subsequent merged pull requests for UI stability, explorer tree, and extension handling.",
    ],
    tech: ["Java", "GWT", "UiBinder", "Blockly", "JavaScript", "CSS3", "Figma"],
    link: "https://gist.github.com/d1vyanshu-kumar/2328d9bdf1b4aeca6e1d93c6123163d2",
    linkLabel: "View Final Report",
  },
  {
    id: "c4gt-avni",
    title: "C4GT",
    role: "Open Source Contributor, Avni (Samanway Foundation)",
    dates: "May 2024 - August 2024",
    location: "Remote",
    icon: "/experience/c4gt-logo.png",
    iconFit: "contain",
    iconScale: 1.1,
    timelineLabel: "C4GT",
    timelineShort: "C4GT",
    timelineStart: 10,
    timelineEnd: 32,
    barColorClass: "bar-crimson",
    metrics: [
      { label: "Pull Requests", value: "5" },
      { label: "Merged PRs", value: "3" },
      { label: "Stack", value: "Java / Spring" },
      { label: "Mission", value: "Field Health" },
    ],
    bullets: [
      "Engineered core backend data synchronization features for Avni open-source community health platform.",
      "Hardened offline-first queue reliability for field health workers operating in low-connectivity areas.",
      "Collaborated with Samanway Foundation maintainers to streamline API payloads and contract validation.",
    ],
    tech: ["Java", "Spring Boot", "PostgreSQL", "REST APIs", "Offline Sync"],
    link: "https://github.com/avniproject/avni-server",
    linkLabel: "View Avni Server Repository",
  },
  {
    id: "oss-ecosystem",
    title: "Open Source Contributor",
    role: "Debezium, MIT App Inventor, CNCF projects, and more",
    dates: "2024 - Present",
    location: "Remote",
    icon: "/experience/github-logo.png",
    iconFit: "contain",
    iconScale: 1.25,
    timelineLabel: "Open Source Contributor",
    timelineShort: "OSS",
    timelineStart: 5,
    timelineEnd: 98,
    barColorClass: "bar-blue",
    metrics: [
      { label: "Authored PRs", value: "64" },
      { label: "Merged PRs", value: "44" },
      { label: "Repositories", value: "31" },
      { label: "Organizations", value: "14" },
    ],
    bullets: [
      "Current public GitHub history: 64 authored pull requests, 44 merged, across 31 repositories and 14 organizations.",
      "Debezium: delivered host deployment work across Platform, examples, container images, documentation, and core connector fixes.",
      "Kubernetes SIGs Headlamp and nostream: contributed a responsive interface fix and relay test coverage under maintainer review.",
      "Contributions span Java, TypeScript, JavaScript, Python, and Go in established public codebases.",
    ],
    tech: ["Java", "Go", "TypeScript", "Kubernetes", "Docker", "Nostr", "Linux"],
    link: "https://github.com/d1vyanshu-kumar",
    linkLabel: "View GitHub Profile",
  },
];
