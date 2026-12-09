import { Toaster as Sonner, type ToasterProps } from "sonner";

// Simplified from app/'s version: no next-themes dependency here (this app
// doesn't have a theme toggle yet) -- fixed to "light".
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
