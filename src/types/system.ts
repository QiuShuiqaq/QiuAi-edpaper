export type SystemCapabilityStatus = "ready" | "degraded" | "unavailable";

export type SystemCapabilityReport = {
  status: SystemCapabilityStatus;
  summary: string;
  details?: string[];
};

export type SystemHealthReport = {
  status: SystemCapabilityStatus;
  generatedAt: string;
  runtime: SystemCapabilityReport;
  storage: SystemCapabilityReport;
  database: SystemCapabilityReport;
  parser: SystemCapabilityReport;
  provider: SystemCapabilityReport;
};
