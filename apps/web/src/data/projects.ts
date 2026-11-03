export interface ProjectTech {
  name: string;
  icon: string; // key matching SVG icon
}

export interface ProjectItem {
  id: string;
  slug: string;
  title: string;
  status: "Live" | "Building" | "Active";
  statusType: "live" | "building" | "active";
  hasPin: boolean;
  description: string;
  image: string;
  lightImage: string;
  backgroundImage: string;
  hasPlayButton?: boolean;
  link: string;
  tech: ProjectTech[];
}

export const projectsData: ProjectItem[] = [
  {
    id: "debezium-host-provisioner",
    slug: "debezium-host-deployment",
    title: "Debezium Host Provisioner",
    status: "Live",
    statusType: "live",
    hasPin: true,
    description: "Host discovery, Ansible provisioning, and Quarkus deployment-mode selection for Debezium CDC pipelines on Linux hosts and virtual machines.",
    image: "/projects/debezium-host-provisioner.svg",
    lightImage: "/projects/debezium-host-provisioner-light.svg",
    backgroundImage: "/projects/card-bg-debezium.svg",
    link: "/work/debezium-host-deployment",
    tech: [
      { name: "Java", icon: "java" },
      { name: "Quarkus", icon: "quarkus" },
      { name: "PostgreSQL", icon: "postgres" },
      { name: "Docker", icon: "docker" },
      { name: "Ansible", icon: "ansible" },
      { name: "Linux", icon: "linux" },
    ],
  },
  {
    id: "mit-app-inventor-touch",
    slug: "mit-app-inventor",
    title: "MIT App Inventor Mobile",
    status: "Live",
    statusType: "live",
    hasPin: true,
    description: "Responsive GWT UiBinder layouts and touch interaction work for the Project Dashboard, Designer, and Blockly editor in MIT App Inventor.",
    image: "/projects/mit-app-inventor-touch.svg",
    lightImage: "/projects/mit-app-inventor-touch-light.svg",
    backgroundImage: "/projects/card-bg-appinventor.svg",
    link: "/work/mit-app-inventor",
    tech: [
      { name: "Java", icon: "java" },
      { name: "Blockly", icon: "blockly" },
      { name: "JavaScript", icon: "javascript" },
      { name: "HTML5", icon: "html5" },
      { name: "CSS3", icon: "css3" },
      { name: "Git", icon: "git" },
    ],
  },
  {
    id: "ecommerce-microservices-kafka",
    slug: "ecommerce-microservices",
    title: "Event-Driven Microservices",
    status: "Building",
    statusType: "building",
    hasPin: false,
    description: "Decoupled cloud-native microservices cluster powered by Apache Kafka Avro event sourcing, Keycloak 24 OAuth2 gateway, and Resilience4j circuit breaking.",
    image: "/projects/ecommerce-microservices-kafka.svg",
    lightImage: "/projects/ecommerce-microservices-kafka-light.svg",
    backgroundImage: "/projects/card-bg-microservices.svg",
    link: "/work/ecommerce-microservices",
    tech: [
      { name: "Spring Boot", icon: "spring" },
      { name: "Apache Kafka", icon: "kafka" },
      { name: "Keycloak", icon: "keycloak" },
      { name: "PostgreSQL", icon: "postgres" },
      { name: "Docker", icon: "docker" },
      { name: "Kubernetes", icon: "kubernetes" },
    ],
  },
  {
    id: "go-rest-storage-engine",
    slug: "go-rest-api",
    title: "Go Production REST Engine",
    status: "Active",
    statusType: "active",
    hasPin: false,
    description: "Go REST API project structured around clean architecture, database migrations, JWT authentication, validation, and persistent storage.",
    image: "/projects/go-rest-storage-engine.svg",
    lightImage: "/projects/go-rest-storage-engine-light.svg",
    backgroundImage: "/projects/card-bg-go-engine.svg",
    hasPlayButton: false,
    link: "https://github.com/d1vyanshu-kumar/Go_REST_API-project",
    tech: [
      { name: "Go", icon: "go" },
      { name: "PostgreSQL", icon: "postgres" },
      { name: "SQLite", icon: "sqlite" },
      { name: "Docker", icon: "docker" },
      { name: "Redis", icon: "redis" },
      { name: "Linux", icon: "linux" },
    ],
  },
];
