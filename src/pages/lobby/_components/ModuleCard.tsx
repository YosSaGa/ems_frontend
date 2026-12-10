import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Spotlight } from "@/components/ui/spotlight.tsx";
import type { ModuleConfigEntry } from "../modules.config.ts";

const MotionLink = motion.create(Link);

const SPRING = { type: "spring", stiffness: 240, damping: 26, mass: 0.7 } as const;

interface ModuleCardProps extends ModuleConfigEntry {
  index?: number;
}

export function ModuleCard({
  icon: Icon,
  name,
  description,
  path,
  image,
  index = 0,
}: ModuleCardProps) {
  if (!path) return null;

  const isExternal = /^https?:\/\//i.test(path);
  const order = String(index + 1).padStart(2, "0");

  const motionProps = {
    initial: { opacity: 0, y: 20, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1 },
    whileHover: { y: -4 },
    whileTap: { scale: 0.99 },
    transition: { ...SPRING, delay: 0.14 + index * 0.07 },
  };

  const tileContent = (
    <>
      {image && <img className="lobby-tile-image" src={image} alt="" aria-hidden="true" />}
      <Spotlight
        size={300}
        className="from-[#2dd4bf]/20 via-[#0f766e]/12 to-transparent blur-3xl"
      />
      <div className="lobby-tile-head relative z-10">
        <span className="lobby-tile-icon">
          <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
        </span>
        <span className="lobby-tile-index tabular-nums" aria-hidden="true">
          {order}
        </span>
      </div>

      <span className="lobby-tile-ghost tabular-nums" aria-hidden="true">
        {order}
      </span>

      <div className="lobby-tile-body relative z-10">
        <h3>{name}</h3>
        <p>{description}</p>
      </div>

      <div className="lobby-tile-foot relative z-10">
        <span className="lobby-tile-kind">
          {isExternal ? "External · New tab" : "Internal"}
        </span>
        <span className="lobby-tile-pill">
          Open
          <span className="lobby-tile-pill-arrow" aria-hidden="true">
            {isExternal ? <ArrowUpRight size={15} /> : <ArrowRight size={15} />}
          </span>
        </span>
      </div>
    </>
  );

  if (isExternal) {
    return (
      <motion.a
        className="lobby-tile"
        href={path}
        target="_blank"
        rel="noopener noreferrer"
        {...motionProps}
      >
        {tileContent}
      </motion.a>
    );
  }

  return (
    <MotionLink className="lobby-tile" to={path} {...motionProps}>
      {tileContent}
    </MotionLink>
  );
}
