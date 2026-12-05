import React, { useEffect, useRef, useState } from "react";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  direction?: "up" | "left" | "right" | "none";
}

/**
 * Reveals children once when scrolled into view using IntersectionObserver.
 */
export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
  direction = "up",
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hiddenTransform =
    direction === "up"
      ? "translate-y-7"
      : direction === "left"
      ? "-translate-x-7"
      : direction === "right"
      ? "translate-x-7"
      : "";

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
        visible ? "opacity-100 translate-y-0 translate-x-0" : `opacity-0 ${hiddenTransform}`
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface KineticHeadingProps {
  lines: string[];
  as?: "h1" | "h2" | "h3";
  className?: string;
  immediate?: boolean;
}

/**
 * Masked line-by-line kinetic typography reveal with full screen-reader label.
 */
export function KineticHeading({
  lines,
  as = "h2",
  className = "",
  immediate = false,
}: KineticHeadingProps) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const [active, setActive] = useState(immediate);

  useEffect(() => {
    if (immediate) {
      setActive(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [immediate]);

  const Tag = as;
  const fullLabel = lines.join(" ");

  return (
    <Tag
      ref={ref}
      aria-label={fullLabel}
      className={`${active ? "kinetic-active" : ""} ${className}`}
    >
      {lines.map((line, idx) => (
        <span key={idx} className="kinetic-line" aria-hidden="true">
          <span style={{ animationDelay: `${idx * 95}ms` }}>{line}</span>
        </span>
      ))}
    </Tag>
  );
}
