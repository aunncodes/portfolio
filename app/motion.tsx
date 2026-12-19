"use client";

import { useEffect, useRef } from "react";
import {
  animate,
  createScope,
  createTimeline,
  onScroll,
  scrambleText,
  spring,
  splitText,
  stagger,
  utils,
  type Scope,
} from "animejs";

/**
 * Wraps the page and runs all of its animations. The page itself stays a
 * server component; this only reads elements tagged with data-motion.
 */
export default function Motion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const scope = useRef<Scope | null>(null);

  useEffect(() => {
    const reveal = () =>
      document.documentElement.classList.remove("intro-pending");
    const listeners: Array<() => void> = [];

    scope.current = createScope({
      root,
      mediaQueries: { reduce: "(prefers-reduced-motion: reduce)" },
    }).add((self) => {
      if (self?.matches.reduce) {
        reveal();
        return;
      }

      const $ = (name: string) =>
        root.current?.querySelector<HTMLElement>(`[data-motion="${name}"]`);
      const $$ = (name: string) => [
        ...(root.current?.querySelectorAll<HTMLElement>(
          `[data-motion="${name}"]`,
        ) ?? []),
      ];

      // Intro: "Hey!" rises letter by letter, the "!" wobbles, then the
      // intro words and the avatar follow.
      const hey = $("hey");
      const intro = $("intro");
      const avatar = $("avatar");

      if (hey && intro && avatar) {
        const heySplit = splitText(hey, { chars: { wrap: "clip" } });
        const introSplit = splitText(intro, { words: true });
        const lastChar = heySplit.chars.at(-1);

        utils.set(heySplit.chars, { y: "110%" });
        utils.set(introSplit.words, { opacity: 0, y: 10 });
        utils.set(avatar, { opacity: 0, scale: 0.7, rotate: -10 });
        reveal();

        const timeline = createTimeline()
          .add(
            heySplit.chars,
            {
              y: "0%",
              ease: spring({ bounce: 0.35, duration: 700 }),
              delay: stagger(70),
            },
            0,
          )
          .add(
            introSplit.words,
            {
              opacity: 1,
              y: 0,
              duration: 500,
              ease: "out(3)",
              delay: stagger(14),
            },
            250,
          )
          .add(
            avatar,
            {
              opacity: 1,
              scale: 1,
              rotate: 0,
              ease: spring({ bounce: 0.45, duration: 800 }),
            },
            120,
          );

        if (lastChar) {
          timeline.add(
            lastChar,
            { rotate: [0, 16, -10, 0], duration: 700, ease: "inOut(2)" },
            420,
          );
        }
      } else {
        reveal();
      }

      // Handle: decodes in once on load.
      const handle = $("handle");

      if (handle) {
        animate(handle, {
          innerHTML: scrambleText({ chars: "a-z0-9", cursor: true }),
          delay: 150,
        });
      }

      // Activity card: the status dot pulses while the project is fresh,
      // and the real commit count ticks up when the card scrolls into view.
      const pulse = $("pulse");

      if (pulse) {
        animate(pulse, {
          scale: [1, 2.8],
          opacity: [0.7, 0],
          duration: 1600,
          loop: true,
          ease: "out(3)",
        });
      }

      const commits = $("commits");
      const total = Number(commits?.dataset.value ?? 0);

      if (commits && total > 0) {
        const counter = { value: 0 };
        commits.textContent = "0";

        animate(counter, {
          value: total,
          duration: Math.min(1600, 500 + total * 60),
          ease: "out(3)",
          onUpdate: () => {
            commits.textContent = String(Math.round(counter.value));
          },
          autoplay: onScroll({
            target: commits,
            enter: "92% top",
            repeat: false,
          }),
        });
      }

      // Project rows: the arrow nudges right on hover.
      for (const project of $$("project")) {
        const arrow = project.querySelector<HTMLElement>(
          '[data-motion="arrow"]',
        );

        if (!arrow) continue;

        const enter = () =>
          animate(arrow, {
            x: 6,
            ease: spring({ bounce: 0.4, duration: 400 }),
          });
        const leave = () =>
          animate(arrow, { x: 0, duration: 300, ease: "out(3)" });

        project.addEventListener("pointerenter", enter);
        project.addEventListener("pointerleave", leave);
        listeners.push(() => {
          project.removeEventListener("pointerenter", enter);
          project.removeEventListener("pointerleave", leave);
        });
      }
    });

    return () => {
      listeners.forEach((remove) => remove());
      scope.current?.revert();
    };
  }, []);

  return <div ref={root}>{children}</div>;
}
