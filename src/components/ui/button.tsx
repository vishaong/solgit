import React from "react";

type Variant = "default" | "outline" | "ghost" | "destructive";
type Size = "sm" | "md";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export const Button: React.FC<Props> = ({
  className = "",
  variant = "default",
  size = "md",
  ...props
}) => {
  const v =
    variant === "outline"
      ? "border border-slate-700 bg-transparent hover:bg-slate-800/40 text-slate-200"
      : variant === "ghost"
        ? "bg-transparent hover:bg-slate-800/40 text-slate-400 hover:text-slate-100"
        : variant === "destructive"
          ? "bg-rose-600 text-white hover:bg-rose-500 shadow-lg shadow-rose-900/20"
          : "bg-slate-100 text-slate-950 hover:bg-white";
  const s = size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm";
  return (
    <button
      className={`inline-flex items-center justify-center rounded-full transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none ${v} ${s} ${className}`}
      {...props}
    />
  );
};
