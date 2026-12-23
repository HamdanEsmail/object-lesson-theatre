import { useAction } from 'convex/react';
import { useEffect, useRef, useState } from 'react';
import { api, device } from '../backend';
import { report, sentenceOf } from '../errors';

const LONGEST_MS = 15_000;

/** Records one spoken question and gives back its words. */
export function useMicrophone(heard: (text: string) => void) {
  const [state, setState] = useState<'off' | 'on' | 'thinking'>('off');
  const [problem, setProblem] = useState<string | null>(null);
  const listen = useAction(api.hearing.listen);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = async () => {
    setProblem(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setProblem('I may not use the microphone. You can type your question.');
    }
    try {
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      const timer = setTimeout(() => stop.current?.(), LONGEST_MS);
      recorder.ondataavailable = (e) => parts.push(e.data);
      recorder.onstop = () => {
        clearTimeout(timer);
        stop.current = null;
        stream.getTracks().forEach((t) => t.stop());
        void send(new Blob(parts, { type: recorder.mimeType }));
      };
      stop.current = () => recorder.state !== 'inactive' && recorder.stop();
      recorder.start();
      setState('on');
    } catch (error) {
      stream.getTracks().forEach((t) => t.stop());
      report(error);
      setProblem('This browser cannot record. Please type your question.');
    }
  };
  const send = async (audio: Blob) => {
    setState('thinking');
    try {
      const text = await listen({ device, audio: await audio.arrayBuffer(), type: audio.type });
      if (text.trim()) heard(text.trim());
      else setProblem('I heard nothing. Come closer and try again, or type.');
    } catch (error) {
      setProblem(sentenceOf(error, 'I could not hear that. Please type your question.'));
    }
    setState('off');
  };
  return { state, problem, can: !!globalThis.MediaRecorder && !!navigator.mediaDevices, toggle: () => (state === 'on' ? stop.current?.() : state === 'off' && void start()) };
}
