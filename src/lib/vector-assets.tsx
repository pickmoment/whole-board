import type { ComponentType, ReactNode } from "react";
import {
  Server,
  ServerCog,
  Database,
  DatabaseBackup,
  HardDrive,
  Cloud,
  CloudCog,
  Container,
  Layers,
  Boxes,
  Laptop,
  Monitor,
  Smartphone,
  Router,
  Cable,
  Network,
  Wifi,
  EthernetPort,
  RadioTower,
  Shield,
  ShieldCheck,
  KeyRound,
  LockKeyhole,
  Fingerprint,
  Globe,
  Workflow,
  GitBranch,
  GitMerge,
  GitPullRequest,
  Code2,
  Braces,
  Terminal,
  Bug,
  TestTube2,
  Gauge,
  Activity,
  Timer,
  Waypoints,
  Binary,
  FileJson,
  FileCode2,
  Table2,
  Sheet,
  Search,
  Filter,
  ListOrdered,
  Split,
  Combine,
  CircuitBoard,
  Cpu,
  BrainCircuit,
  Bot,
  ScanSearch,
  Lightbulb,
  Rocket,
  Target,
  Heart,
  Star,
  Zap,
  Leaf,
  Users,
  Coffee,
  Flag,
  Mountain,
  Sun,
  FlaskConical,
  Music,
  HeartHandshake,
  BookOpen,
  Box,
  Sparkles,
  MessageCircle,
  Waves,
  Triangle,
  Circle,
  Diamond,
  type LucideProps,
} from "lucide-react";
export type VectorIcon = ComponentType<LucideProps>;
export type VectorAsset = {
  id: string;
  label: string;
  category: string;
  keywords: string;
  Icon: VectorIcon;
  technical: boolean;
};
const technical: VectorAsset[] = [];
function add(
  id: string,
  label: string,
  category: string,
  keywords: string,
  Icon: VectorIcon,
) {
  technical.push({ id, label, category, keywords, Icon, technical: true });
}
function symbol(
  id: string,
  label: string,
  category: string,
  keywords: string,
  drawing: ReactNode,
) {
  const Icon: VectorIcon = ({ size = 24, strokeWidth = 1.5, ...props }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {drawing}
    </svg>
  );
  add(id, label, category, keywords, Icon);
}
const system = "시스템·클라우드";
add("Server", "서버", system, "server backend 백엔드 호스트 인스턴스", Server);
add(
  "ServerCog",
  "애플리케이션 서버",
  system,
  "application app service 서비스 WAS",
  ServerCog,
);
add("Cloud", "클라우드", system, "cloud infrastructure 인프라", Cloud);
add(
  "CloudCog",
  "클라우드 서비스",
  system,
  "managed service saas paas",
  CloudCog,
);
add(
  "Container",
  "컨테이너",
  system,
  "container docker kubernetes pod 도커 쿠버네티스 파드",
  Container,
);
add(
  "ServiceCluster",
  "서비스 클러스터",
  system,
  "cluster microservice 마이크로서비스 노드 복제",
  Boxes,
);
add(
  "Storage",
  "스토리지",
  system,
  "storage disk volume 볼륨 저장소 디스크",
  HardDrive,
);
add(
  "ClientWeb",
  "웹 클라이언트",
  system,
  "client browser frontend 프론트엔드 브라우저",
  Monitor,
);
add(
  "ClientApp",
  "모바일 앱",
  system,
  "mobile app client ios android",
  Smartphone,
);
add(
  "Workstation",
  "워크스테이션",
  system,
  "workstation desktop 개발 환경 단말",
  Laptop,
);
add(
  "LayerStack",
  "시스템 계층",
  system,
  "layer stack architecture 아키텍처 레이어",
  Layers,
);
const data = "데이터·AI";
add(
  "Database",
  "데이터베이스",
  data,
  "database db sql rdb 데이터 저장",
  Database,
);
add(
  "DatabaseBackup",
  "DB 백업",
  data,
  "backup recovery 복구 스냅샷",
  DatabaseBackup,
);
add(
  "DataTable",
  "데이터 테이블",
  data,
  "table schema 테이블 스키마 관계",
  Table2,
);
add("Dataset", "데이터셋", data, "dataset spreadsheet csv 데이터 시트", Sheet);
add(
  "JsonData",
  "JSON 문서",
  data,
  "json document nosql mongodb 도큐먼트",
  FileJson,
);
add("BinaryData", "바이너리 데이터", data, "binary bit 비트 인코딩", Binary);
add("DataFilter", "데이터 필터", data, "filter query where 조건 정제", Filter);
add(
  "SearchIndex",
  "검색 인덱스",
  data,
  "index search elastic 검색 엔진",
  Search,
);
add(
  "DataPipeline",
  "데이터 파이프라인",
  data,
  "etl elt pipeline workflow 데이터 처리",
  Workflow,
);
add("StreamSplit", "스트림 분리", data, "split fanout stream 분산 분배", Split);
add(
  "StreamMerge",
  "스트림 병합",
  data,
  "merge combine join 집계 결합",
  Combine,
);
add("AiAgent", "AI 에이전트", data, "agent llm assistant 인공지능 챗봇", Bot);
add(
  "ModelInference",
  "모델 추론",
  data,
  "inference model predict 머신러닝 딥러닝",
  BrainCircuit,
);
add(
  "VectorSearch",
  "벡터 검색",
  data,
  "vector embedding rag retrieval 임베딩 검색 증강",
  ScanSearch,
);
const net = "네트워크·보안";
add("Router", "라우터", net, "router gateway 게이트웨이 라우팅", Router);
add(
  "NetworkSwitch",
  "네트워크 스위치",
  net,
  "network switch lan 토폴로지",
  Network,
);
add(
  "Ethernet",
  "이더넷 포트",
  net,
  "ethernet port lan rj45 유선",
  EthernetPort,
);
add(
  "Cable",
  "케이블 연결",
  net,
  "cable link interface 인터페이스 연결선",
  Cable,
);
add("Wireless", "무선 네트워크", net, "wifi wireless 무선", Wifi);
add(
  "RadioTower",
  "통신 기지국",
  net,
  "radio antenna base station 안테나",
  RadioTower,
);
add("Firewall", "방화벽", net, "firewall waf 보안 경계", Shield);
add(
  "AuthVerified",
  "인증 서비스",
  net,
  "auth identity authentication oauth 로그인 인증",
  ShieldCheck,
);
add("ApiKey", "API 키", net, "key secret token 토큰 자격증명", KeyRound);
const dev = "개발·운영";
add(
  "SourceCode",
  "소스 코드",
  dev,
  "source code implementation 소프트웨어 구현",
  Code2,
);
add(
  "ApiEndpoint",
  "API 엔드포인트",
  dev,
  "api rest graphql endpoint 엔드포인트 계약",
  Braces,
);
add("Terminal", "터미널", dev, "terminal cli shell command 명령어", Terminal);
add(
  "ConfigFile",
  "설정 파일",
  dev,
  "config yaml file configuration 환경설정",
  FileCode2,
);
add("GitMerge", "코드 병합", dev, "git merge branch 브랜치 머지", GitMerge);
add(
  "PullRequest",
  "코드 리뷰",
  dev,
  "git pull request pr review 코드 검토",
  GitPullRequest,
);
add("BugReport", "결함", dev, "bug issue defect 오류 버그", Bug);
add(
  "AutomatedTest",
  "자동화 테스트",
  dev,
  "test qa unittest 검증 테스트",
  TestTube2,
);
add(
  "Metrics",
  "성능 지표",
  dev,
  "metrics performance gauge 대시보드 관측",
  Gauge,
);
add(
  "Monitoring",
  "모니터링",
  dev,
  "monitoring observability trace 상태 추적",
  Activity,
);
add("Scheduler", "스케줄러", dev, "schedule cron timer job 배치 작업", Timer);
add(
  "StateMachine",
  "상태 머신",
  dev,
  "state machine transition 상태 전이",
  Waypoints,
);
add(
  "TaskQueue",
  "작업 큐",
  dev,
  "queue fifo task job 대기열 작업 순서",
  ListOrdered,
);
const circuit = "회로·제어";
symbol(
  "Resistor",
  "저항",
  circuit,
  "resistor resistance ohm 수동소자 옴",
  <path d="M2 12H6M18 12H22M6 9H18V15H6Z" />,
);
symbol(
  "Capacitor",
  "커패시터",
  circuit,
  "capacitor capacitance 콘덴서 축전기 정전용량",
  <path d="M2 12H9M9 5V19M15 5V19M15 12H22" />,
);
symbol(
  "Inductor",
  "인덕터",
  circuit,
  "inductor inductance coil 코일 유도성",
  <path d="M1 14H4V11a2 2 0 0 1 4 0v3V11a2 2 0 0 1 4 0v3V11a2 2 0 0 1 4 0v3V11a2 2 0 0 1 4 0v3H23" />,
);
symbol(
  "Diode",
  "다이오드",
  circuit,
  "diode rectifier 정류 반도체",
  <path d="M2 12H7M17 12H22M7 6L17 12L7 18ZM17 6V18" />,
);
symbol(
  "LedDiode",
  "발광 다이오드",
  circuit,
  "led light emitting diode 표시등",
  <>
    <path d="M1 15H6M6 10L14 15L6 20ZM14 10V20M14 15H21M14 6L19 1M17 1H19V3M18 9L23 4M21 4H23V6" />
  </>,
);
symbol(
  "Ground",
  "접지",
  circuit,
  "ground earth gnd 기준 전위",
  <path d="M12 2V12M4 12H20M7 16H17M10 20H14" />,
);
symbol(
  "DcSource",
  "직류 전원",
  circuit,
  "dc voltage source 직류 전압 전원",
  <>
    <circle cx="12" cy="12" r="7" />
    <path d="M1 12H5M19 12H23M8 9H12M10 7V11M13 15H17" />
  </>,
);
symbol(
  "AcSource",
  "교류 전원",
  circuit,
  "ac voltage source 교류 전압 정현파",
  <>
    <circle cx="12" cy="12" r="7" />
    <path d="M1 12H5M19 12H23M7 12C9 6 11 6 12 12S15 18 17 12" />
  </>,
);
symbol(
  "BatteryCell",
  "전지",
  circuit,
  "battery cell supply 전원 배터리",
  <path d="M2 12H7M7 5V19M11 8V16M11 12H15M15 5V19M19 8V16M19 12H22" />,
);
symbol(
  "OpenSwitch",
  "스위치",
  circuit,
  "switch contact relay open 개폐 접점",
  <>
    <path d="M1 15H6M8 14L17 6M18 15H23" />
    <circle cx="7" cy="15" r="1" />
    <circle cx="17" cy="15" r="1" />
  </>,
);
symbol(
  "OpAmp",
  "연산 증폭기",
  circuit,
  "op amp operational amplifier 증폭기 아날로그",
  <>
    <path d="M6 3L20 12L6 21ZM1 8H6M1 16H6M20 12H23M8 8H11M9.5 6.5V9.5M8 16H11" />
  </>,
);
symbol(
  "NpnTransistor",
  "NPN 트랜지스터",
  circuit,
  "npn transistor bjt 베이스 이미터 컬렉터",
  <>
    <circle cx="13" cy="12" r="8" />
    <path d="M1 12H10M10 7V17M10 9L17 5V1M10 15L17 19V23M14 18L17 19L16 16" />
  </>,
);
symbol(
  "Motor",
  "모터",
  circuit,
  "motor actuator dc 구동기 전동기 액추에이터",
  <>
    <circle cx="12" cy="12" r="8" />
    <path d="M1 12H4M20 12H23M8 16V8L12 13L16 8V16" />
  </>,
);
symbol(
  "LogicAnd",
  "AND 게이트",
  circuit,
  "and logic gate 논리 곱 디지털",
  <path d="M1 8H5M1 16H5M5 4H11a8 8 0 0 1 0 16H5ZM19 12H23" />,
);
symbol(
  "LogicOr",
  "OR 게이트",
  circuit,
  "or logic gate 논리 합 디지털",
  <path d="M1 8H6M1 16H6M4 4Q11 12 4 20Q15 21 20 12Q15 3 4 4ZM20 12H23" />,
);
symbol(
  "LogicNot",
  "NOT 게이트",
  circuit,
  "not inverter logic gate 반전 부정",
  <>
    <path d="M1 12H5M5 4L17 12L5 20ZM21 12H23" />
    <circle cx="19" cy="12" r="2" />
  </>,
);
symbol(
  "LogicXor",
  "XOR 게이트",
  circuit,
  "xor exclusive or logic gate 배타적 논리합",
  <path d="M1 8H6M1 16H6M2 4Q9 12 2 20M5 4Q12 12 5 20Q15 21 20 12Q15 3 5 4ZM20 12H23" />,
);
symbol(
  "LogicNand",
  "NAND 게이트",
  circuit,
  "nand logic gate 부정 논리곱",
  <>
    <path d="M1 8H4M1 16H4M4 4H10a8 8 0 0 1 0 16H4ZM22 12H23" />
    <circle cx="20" cy="12" r="2" />
  </>,
);
symbol(
  "Multiplexer",
  "멀티플렉서",
  circuit,
  "mux multiplexer selector 선택기 다중화",
  <path d="M6 3L18 7V17L6 21ZM1 7H6M1 12H6M1 17H6M18 12H23M12 23V19" />,
);
symbol(
  "FlipFlop",
  "플립플롭",
  circuit,
  "flip flop latch register 레지스터 래치 메모리",
  <>
    <path d="M6 3H18V21H6ZM1 7H6M1 17H6L9 19L6 21M18 7H23M18 17H23" />
    <text x="8" y="9" fontSize="5" stroke="none" fill="currentColor">
      D
    </text>
    <text x="12" y="9" fontSize="5" stroke="none" fill="currentColor">
      Q
    </text>
  </>,
);
symbol(
  "SummingJunction",
  "합산점",
  circuit,
  "sum junction summing sigma 가산기 제어 블록",
  <>
    <circle cx="12" cy="12" r="7" />
    <path d="M1 12H5M19 12H23M12 1V5M12 19V23M9 12H15M12 9V15" />
  </>,
);
symbol(
  "GainBlock",
  "이득 블록",
  circuit,
  "gain transfer function amplification 전달 함수",
  <>
    <path d="M5 4L20 12L5 20ZM1 12H5M20 12H23" />
    <text x="8" y="15" fontSize="8" stroke="none" fill="currentColor">
      K
    </text>
  </>,
);
symbol(
  "Integrator",
  "적분기",
  circuit,
  "integrator integral control 적분 제어",
  <>
    <path d="M5 3H19V21H5ZM1 12H5M19 12H23M15 6C9 3 15 21 9 18" />
  </>,
);
symbol(
  "UnitDelay",
  "단위 지연",
  circuit,
  "unit delay z inverse control discrete 이산 지연",
  <>
    <path d="M4 4H20V20H4ZM1 12H4M20 12H23M8 9H13L8 15H13M15 7H18" />
    <text x="17" y="9" fontSize="5" stroke="none" fill="currentColor">
      1
    </text>
  </>,
);
symbol(
  "Adc",
  "아날로그 디지털 변환",
  circuit,
  "adc analog digital converter 변환기 샘플링",
  <>
    <path d="M3 4H17L21 12L17 20H3ZM1 12H3M21 12H23M5 13Q7 7 9 13M13 14V10H15V14H17" />
  </>,
);
symbol(
  "Dac",
  "디지털 아날로그 변환",
  circuit,
  "dac digital analog converter 변환기 복원",
  <>
    <path d="M7 4H21V20H7L3 12ZM1 12H3M21 12H23M7 14V10H9V14H11M14 13Q16 7 18 13" />
  </>,
);
const flow = "프로세스·설계";
symbol(
  "StartEnd",
  "시작·종료",
  flow,
  "flowchart terminator start end 순서도 터미네이터",
  <>
    <rect x="2" y="6" width="20" height="12" rx="6" />
    <path d="M8 12H16" />
  </>,
);
symbol(
  "ProcessBlock",
  "처리 단계",
  flow,
  "process block step flowchart 순서도 작업",
  <>
    <rect x="3" y="5" width="18" height="14" />
    <path d="M7 10H17M7 14H14" />
  </>,
);
symbol(
  "DecisionBlock",
  "조건 분기",
  flow,
  "decision condition branch flowchart 판단 순서도",
  <>
    <path d="M12 2L22 12L12 22L2 12ZM12 6V12M12 16H12.01" />
  </>,
);
symbol(
  "InputOutput",
  "입력·출력",
  flow,
  "input output io data flowchart 순서도 입출력",
  <path d="M6 5H22L18 19H2ZM7 10H16M6 14H14" />,
);
symbol(
  "Subprocess",
  "하위 프로세스",
  flow,
  "subprocess predefined process function 서브루틴 함수",
  <path d="M2 5H22V19H2ZM6 5V19M18 5V19M9 12H15" />,
);
symbol(
  "DocumentFlow",
  "문서 산출물",
  flow,
  "document artifact report flowchart 문서 보고서 순서도",
  <path d="M4 3H20V18Q16 15 12 18T4 18ZM8 8H16M8 12H14" />,
);
symbol(
  "FlowDelay",
  "대기·지연",
  flow,
  "delay wait flowchart 순서도 대기 지연",
  <path d="M4 4H11a8 8 0 0 1 0 16H4ZM8 8V16M8 12H13" />,
);
symbol(
  "Swimlane",
  "스윔레인",
  flow,
  "swimlane responsibility bpmn 담당 부서 역할",
  <path d="M2 4H22V20H2ZM7 4V20M2 9H22M2 15H22M11 6.5H16M14 12H19M10 17.5H15" />,
);
symbol(
  "MessageQueue",
  "메시지 브로커",
  system,
  "message broker queue kafka rabbitmq pub sub 메시징 이벤트 버스",
  <>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 9V15M10 9V15M14 9V15M18 9V15M1 12H2M22 12H23" />
  </>,
);
symbol(
  "LoadBalancer",
  "로드 밸런서",
  net,
  "load balancer lb traffic reverse proxy nginx 부하 분산 프록시",
  <>
    <path d="M1 12H7M7 12L17 5M7 12H17M7 12L17 19M14 5H18V9M15 10L18 12L15 14M14 19H18V15" />
    <circle cx="20" cy="5" r="1" />
    <circle cx="20" cy="12" r="1" />
    <circle cx="20" cy="19" r="1" />
  </>,
);
symbol(
  "CacheStore",
  "캐시",
  data,
  "cache redis memcached memory 임시 저장 응답 속도",
  <>
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5V18C4 22 20 22 20 18V5M12 8L8 14H12L10 19L17 12H13L16 8" />
  </>,
);
symbol(
  "EventStream",
  "이벤트 스트림",
  data,
  "event stream kafka topic pubsub 이벤트 토픽 로그",
  <>
    <path d="M1 7H23M1 17H23M18 3L22 7L18 11" />
    <rect x="3" y="10" width="4" height="4" />
    <rect x="10" y="10" width="4" height="4" />
    <rect x="17" y="10" width="4" height="4" />
  </>,
);
symbol(
  "ObjectStorage",
  "오브젝트 저장소",
  system,
  "object storage bucket s3 blob 파일 버킷",
  <>
    <path d="M4 6L6 20H18L20 6M4 6Q12 1 20 6Q12 11 4 6ZM9 12H15V17H9Z" />
  </>,
);
symbol(
  "ApiGateway",
  "API 게이트웨이",
  net,
  "api gateway ingress routing rate limit 진입점 트래픽 제한",
  <>
    <path d="M1 7H6M1 12H6M1 17H6M6 3H12V21H6ZM12 12H18M18 12L22 6M18 12L22 18" />
    <circle cx="9" cy="12" r=".7" />
  </>,
);
symbol(
  "NeuralNetwork",
  "신경망",
  data,
  "neural network dense layer ml 딥러닝 학습",
  <>
    <path d="M5 6L11 4M5 6L11 12M5 6L11 20M5 18L11 4M5 18L11 12M5 18L11 20M13 4L19 12M13 12H19M13 20L19 12" />
    {[
      [3, 6],
      [3, 18],
      [12, 4],
      [12, 12],
      [12, 20],
      [21, 12],
    ].map(([cx, cy]) => (
      <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2" />
    ))}
  </>,
);
const basics = {
  Lightbulb,
  Rocket,
  BrainCircuit,
  Target,
  Heart,
  Star,
  Zap,
  Leaf,
  Globe,
  Users,
  Coffee,
  Flag,
  Mountain,
  Sun,
  Cpu,
  FlaskConical,
  Fingerprint,
  Music,
  HeartHandshake,
  BookOpen,
  Box,
  Network,
  Sparkles,
  MessageCircle,
  LockKeyhole,
  Waves,
  GitBranch,
  Triangle,
  Circle,
  Diamond,
};
const basicLabels = [
  "아이디어",
  "시작",
  "생각",
  "목표",
  "마음",
  "별",
  "에너지",
  "성장",
  "세상",
  "사람",
  "휴식",
  "도착",
  "도전",
  "태양",
  "기술",
  "실험",
  "정체성",
  "음악",
  "협력",
  "배움",
  "제품",
  "연결",
  "영감",
  "대화",
  "보안",
  "흐름",
  "분기",
  "삼각형",
  "원",
  "다이아몬드",
];
export const vectorAssets: VectorAsset[] = [
  ...technical,
  ...Object.entries(basics).map(([id, Icon], i) => ({
    id,
    Icon,
    label: basicLabels[i],
    category: "기본 아이콘",
    keywords: id,
    technical: false,
  })),
];
export const vectorCategories = [
  ...new Set(vectorAssets.map((asset) => asset.category)),
];
export const vectorById = new Map(
  vectorAssets.map((asset) => [asset.id, asset]),
);
export const iconMap = Object.fromEntries(
  vectorAssets.map((asset) => [asset.id, asset.Icon]),
);
export function searchVectors(query: string, category = "전체") {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return vectorAssets.filter(
    (asset) =>
      (category === "전체" || asset.category === category) &&
      words.every((word) =>
        `${asset.id} ${asset.label} ${asset.category} ${asset.keywords}`
          .toLowerCase()
          .includes(word),
      ),
  );
}
