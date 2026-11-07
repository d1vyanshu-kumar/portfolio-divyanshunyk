import React from "react";
import {
  SiReact,
  SiNextdotjs,
  SiExpo,
  SiDjango,
  SiExpress,
  SiNodedotjs,
  SiBun,
  SiPostgresql,
  SiMongodb,
  SiRedis,
  SiPrisma,
  SiReactquery,
  SiPostman,
  SiTailwindcss,
  SiShadcnui,
  SiFramer,
  SiGreensock,
  SiJavascript,
  SiTypescript,
  SiPython,
  SiCplusplus,
  SiDatabricks,
  SiGit,
  SiGithub,
  SiFigma,
  SiDocker,
  SiLinux,
  SiSpringboot,
  SiQuarkus,
  SiApachekafka,
  SiKubernetes,
  SiRedhat,
} from "react-icons/si";
import { FaJava, FaGolang } from "react-icons/fa6";
import { LuCircleDot } from "react-icons/lu";

interface SkillItem {
  name: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
}

const skills: SkillItem[] = [
  { name: "Java", icon: FaJava },
  { name: "Go", icon: FaGolang },
  { name: "Spring Boot", icon: SiSpringboot },
  { name: "Quarkus", icon: SiQuarkus },
  { name: "Apache Kafka", icon: SiApachekafka },
  { name: "Debezium", icon: SiRedhat },
  { name: "Kubernetes", icon: SiKubernetes },
  { name: "Docker", icon: SiDocker },
  { name: "PostgreSQL", icon: SiPostgresql },
  { name: "Redis", icon: SiRedis },
  { name: "MongoDB", icon: SiMongodb },
  { name: "SQL", icon: SiDatabricks },
  { name: "React", icon: SiReact },
  { name: "Next", icon: SiNextdotjs },
  { name: "TypeScript", icon: SiTypescript },
  { name: "JavaScript", icon: SiJavascript },
  { name: "Node", icon: SiNodedotjs },
  { name: "Bun", icon: SiBun },
  { name: "Python", icon: SiPython },
  { name: "Django", icon: SiDjango },
  { name: "Express", icon: SiExpress },
  { name: "Prisma", icon: SiPrisma },
  { name: "Zustand", icon: LuCircleDot },
  { name: "Tanstack Query", icon: SiReactquery },
  { name: "Tailwind", icon: SiTailwindcss },
  { name: "shadcn", icon: SiShadcnui },
  { name: "Motion", icon: SiFramer },
  { name: "GSAP", icon: SiGreensock },
  { name: "Expo", icon: SiExpo },
  { name: "Postman", icon: SiPostman },
  { name: "C/C++", icon: SiCplusplus },
  { name: "Git", icon: SiGit },
  { name: "Github", icon: SiGithub },
  { name: "Linux", icon: SiLinux },
  { name: "Figma", icon: SiFigma },
];

export default function SkillsGrid() {
  return (
    <div className="skills-grid-wrapper">
      {skills.map((skill) => {
        const IconComponent = skill.icon;
        return (
          <div key={skill.name} className="skill-pill-item" title={skill.name}>
            <IconComponent aria-hidden={true} className="skill-brand-icon" />
            <span className="skill-label-text">{skill.name}</span>
          </div>
        );
      })}
    </div>
  );
}
