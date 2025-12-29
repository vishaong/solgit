import React from "react";

type Props = React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "outline" | "secondary";
};

export const Badge: React.FC<Props> = ({ className = "", variant = "outline", ...props }) => {
  const v =
    variant === "outline"
      ? "border border-slate-700 bg-slate-900/50 text-slate-300"
      : variant === "secondary"
        ? "bg-slate-800 text-slate-400 border border-slate-700/50"
        : "";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${v} ${className}`}
      {...props}
    />
  );
};
