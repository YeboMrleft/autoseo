interface IssueBadgeProps {
  severity: "CRITICAL" | "WARNING" | "INFO";
  message: string;
}

export function IssueBadge({ severity, message }: IssueBadgeProps) {
  const colors = {
    CRITICAL: "bg-red-500/20 border-red-500/50 text-red-300",
    WARNING: "bg-yellow-500/20 border-yellow-500/50 text-yellow-300",
    INFO: "bg-blue-500/20 border-blue-500/50 text-blue-300",
  };

  return (
    <div className={`border rounded px-3 py-1 text-sm ${colors[severity]}`}>
      {message}
    </div>
  );
}
