"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";

import { originalText } from "./passage-dom";

/** 两种读本共用朗读队列。只有实际在读的段落监听下一次朗读。 */
export function usePassageSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  function handleSpeak(event: MouseEvent<HTMLElement>) {
    if (cancel.current) return cancel.current();
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    const root = event.currentTarget.closest("[data-passage-root]");
    if (!root) return;
    const original = originalText(root);
    if (!original) return;
    const sentences = original.match(/[^。！？；]+[。！？；]*[”’』」]*/g) ?? [original];
    const translation = root.querySelectorAll(".translation-text .trans-sent");
    let active: Element | undefined;

    window.dispatchEvent(new Event("zhuangzi:speech-start"));
    const stop = () => {
      if (cancel.current !== stop) return;
      cancel.current = null;
      window.removeEventListener("zhuangzi:speech-start", stop);
      speechSynthesis.cancel();
      active?.classList.remove("sent-speaking-active");
      root.classList.remove("speech-active-passage");
      setSpeaking(false);
    };
    const play = (index: number) => {
      // 已取消的旧语音也可能异步触发 onend，不能接入新的队列。
      if (cancel.current !== stop) return;
      if (index >= sentences.length) return stop();
      if (translation.length) {
        active?.classList.remove("sent-speaking-active");
        active = translation[index] ?? translation[Math.floor(index * translation.length / sentences.length)];
        active?.classList.add("sent-speaking-active");
      }
      const utterance = new SpeechSynthesisUtterance(sentences[index]);
      utterance.lang = "zh-CN";
      utterance.rate = .7;
      utterance.onend = () => play(index + 1);
      utterance.onerror = stop;
      speechSynthesis.speak(utterance);
    };
    cancel.current = stop;
    window.addEventListener("zhuangzi:speech-start", stop);
    root.classList.add("speech-active-passage");
    setSpeaking(true);
    play(0);
  }

  return { speaking, handleSpeak };
}
