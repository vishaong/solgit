import React from "react";

type DivProps = React.HTMLAttributes<HTMLDivElement>;

export const Card: React.FC<DivProps> = ({ className = "", ...props }) => (
  <div className={`rounded-2xl border border-slate-800 bg-slate-950/40 ${className}`} {...props} />
);

export const CardHeader: React.FC<DivProps> = ({ className = "", ...props }) => (
  <div className={`p-4 pb-2 ${className}`} {...props} />
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({ className = "", ...props }) => (
  <h3 className={`font-semibold ${className}`} {...props} />
);

export const CardContent: React.FC<DivProps> = ({ className = "", ...props }) => (
  <div className={`p-4 pt-2 ${className}`} {...props} />
);
