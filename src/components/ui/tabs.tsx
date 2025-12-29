import React, { createContext, useContext, useMemo, useState } from "react";

type TabsCtx = {
  value: string;
  setValue: (v: string) => void;
};

const Ctx = createContext<TabsCtx | null>(null);

export const Tabs: React.FC<{ defaultValue: string; className?: string; children: React.ReactNode }> = ({
  defaultValue,
  className = "",
  children,
}) => {
  const [value, setValue] = useState(defaultValue);
  const ctx = useMemo(() => ({ value, setValue }), [value]);
  return (
    <Ctx.Provider value={ctx}>
      <div className={className}>{children}</div>
    </Ctx.Provider>
  );
};

export const TabsList: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = "", ...props }) => (
  <div className={`rounded-2xl p-1 ${className}`} {...props} />
);

export const TabsTrigger: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string; className?: string }
> = ({ value, className = "", children, ...props }) => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("TabsTrigger must be used within Tabs");
  const active = ctx.value === value;
  return (
    <button
      type="button"
      onClick={() => ctx.setValue(value)}
      className={`rounded-xl px-3 py-2 text-xs transition-colors ${
        active ? "bg-slate-950 text-slate-50" : "text-slate-300 hover:bg-slate-900/60"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const TabsContent: React.FC<{ value: string; className?: string; children: React.ReactNode }> = ({
  value,
  className = "",
  children,
}) => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("TabsContent must be used within Tabs");
  if (ctx.value !== value) return null;
  return <div className={className}>{children}</div>;
};
